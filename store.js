import { DB_URL } from './config.js';
import { applyOp } from './plan.js';

const load = (key, fallback) => JSON.parse(localStorage.getItem(key)) ?? fallback;
const save = (key, value) => localStorage.setItem(key, JSON.stringify(value));

export const synced = !!DB_URL;
export const state = {
  room: load('room', {}),
  code: load('code', null),
  me: load('me', null),
  prices: load('prices', {}),
  status: '',
};
let outbox = load('outbox', []); // changes not yet confirmed by the online database
let onChange = () => {};
let stream, flushing = false, fetchId = 0;

export const listen = fn => { onChange = fn; };
// Journal photos ("photo:<id>") live beside the room, not in it, so they are not downloaded again on every sync.
const url = (path = '', code = state.code) => {
  const base = `${DB_URL.replace(/\/$/, '')}/rooms/${code}`;
  return path.startsWith('photo:') ? `${base}-journal/${encodeURIComponent(path.slice(6))}.json` : `${base}${path && '/' + path}.json`;
};

async function request(u, options, wait = 15000) {
  const r = await fetch(u, { ...options, signal: AbortSignal.timeout(wait) });
  if (!r.ok) throw new Error(`Database error ${r.status}`);
  return r.json();
}

export function setMe(who) { state.me = who; save('me', who); onChange(); }

export function change(path, value) {
  state.room = applyOp(state.room, [path, value]);
  save('room', state.room);
  if (synced) { outbox.push([path, value]); save('outbox', outbox); flush(); }
  onChange();
}

async function flush() {
  if (flushing || !state.code) return;
  flushing = true;
  try {
    while (outbox.length) {
      const [path, value] = outbox[0];
      await request(url(path), { method: 'PUT', body: JSON.stringify(value) });
      outbox.shift();
      save('outbox', outbox);
    }
    state.status = '';
  } catch {
    state.status = 'Hindi pa na-sync. Naka-save muna sa phone na ito.';
  }
  flushing = false;
  onChange();
}

async function refresh() {
  const id = ++fetchId;
  try {
    const room = await request(url());
    if (id !== fetchId || !room) return;
    state.room = outbox.reduce(applyOp, room); // keep our unsent changes on top
    save('room', state.room);
    onChange();
  } catch {
    state.status = 'Offline. Ipinapakita ang huling na-save.';
    onChange();
  }
}

export function connect() {
  if (!synced || !state.code) return;
  flush();
  if (stream && stream.readyState !== EventSource.CLOSED) { refresh(); return; }
  stream = new EventSource(url());
  const changed = () => { if (!outbox.length) state.status = ''; refresh(); };
  stream.addEventListener('put', changed); // also fires once on connect
  stream.addEventListener('patch', changed);
}

function useCode(code, room) {
  state.code = code; save('code', code);
  state.room = room; save('room', room);
  outbox = []; save('outbox', outbox);
  connect();
  onChange();
}

export async function createRoom() {
  const letters = 'abcdefghijkmnpqrstuvwxyz23456789'; // 32 characters, no l, o, 0 or 1
  const code = [...crypto.getRandomValues(new Uint8Array(24))].map(b => letters[b % 32]).join('');
  const room = { ...state.room, created: new Date().toISOString() };
  await request(url('', code), { method: 'PUT', body: JSON.stringify(room) });
  useCode(code, room);
}

export async function joinRoom(typed) {
  const code = typed.toLowerCase().replace(/[^a-z0-9]/g, '');
  const room = code.length === 24 && await request(url('', code));
  if (!room) return false;
  useCode(code, room);
  return true;
}

export const savePhoto = (id, dataUrl) => request(url(`photo:${id}`), { method: 'PUT', body: JSON.stringify(dataUrl) }, 60000);

export async function deletePhoto(id) {
  change(`photo:${id}`, null); // goes through the outbox, so it is still deleted online if we are offline now
  photos.delete(id);
  await (await caches.open('photos')).delete(url(`photo:${id}`));
}

const photos = new Map(); // id -> promise of a picture address
export function loadPhoto(id) {
  if (!photos.has(id)) photos.set(id, fetchPhoto(id).catch(e => { photos.delete(id); throw e; }));
  return photos.get(id);
}
async function fetchPhoto(id) {
  const u = url(`photo:${id}`), cache = await caches.open('photos'), kept = await cache.match(u);
  const data = kept ? await kept.json() : await request(u, {}, 60000);
  if (!data?.startsWith('data:image/jpeg;base64,')) throw new Error('No such photo');
  if (!kept) await cache.put(u, new Response(JSON.stringify(data)));
  return URL.createObjectURL(await (await fetch(data)).blob());
}

// shortcut: free community price feed (end-of-day, no guarantee), swap the URL here if it ever shuts down
export async function refreshPrices() {
  const codes = [...new Set(Object.values(state.room.invest || {}).map(i => i.code).filter(Boolean))];
  await Promise.allSettled(codes.map(async code => {
    const { stocks, as_of } = await request(`https://phisix-api3.appspot.com/stocks/${encodeURIComponent(code)}.json`);
    const price = stocks?.[0]?.price?.amount;
    if (price > 0) state.prices[code] = { price, date: as_of.slice(0, 10) };
  }));
  save('prices', state.prices);
  onChange();
}
