// Turns a year of journal entries into a magazine. Used by the app (preview) and by the private yearly site.
import { NAMES } from './plan.js';
import { DB_URL } from './config.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const picture = name => new URL(`img/${name}.png`, import.meta.url).href;
const day = iso => new Date(iso + 'T00:00').toLocaleDateString('en-PH', { month: 'long', day: 'numeric' });
const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const FAVORITES = { Samgyup: /samg/i, Steak: /steak/i, Sine: /\b(sine|movie|cinema)/i, Kape: /\b(kape|coffee|caf[eé])/i, Cards: /\bcards?\b/i, Akibaby: /akibaby/i };

export const yearsIn = journal => [...new Set(Object.values(journal || {}).map(e => e.date.slice(0, 4)))].sort().reverse();

// The automatic summary: counted from the entries, never invented.
export function summarize(journal, year) {
  const entries = Object.entries(journal || {}).filter(([, e]) => e.date.startsWith(year))
    .sort((a, b) => a[1].date.localeCompare(b[1].date) || a[0].localeCompare(b[0]))
    .map(([, e]) => ({ ...e, photos: Object.values(e.photos || {}) }));
  const months = [];
  for (const e of entries) {
    const number = +e.date.slice(5, 7);
    if (months.at(-1)?.number !== number) months.push({ number, name: new Date(2000, number - 1, 1).toLocaleDateString('en-PH', { month: 'long' }), entries: [] });
    months.at(-1).entries.push(e);
  }
  const most = Math.max(0, ...months.map(m => m.entries.length));
  return {
    entries, months, photos: entries.reduce((n, e) => n + e.photos.length, 0),
    busiest: months.length > 1 && most > 1 ? months.find(m => m.entries.length === most) : null,
    favorites: Object.entries(FAVORITES).map(([name, word]) => [name, entries.filter(e => word.test(`${e.title} ${e.note}`)).length]).filter(([, n]) => n),
  };
}

const img = (id, title, i) => `<img data-photo="${esc(id)}" alt="${esc(title)}, photo ${i + 1}">`;

function story(e, i) {
  const shots = e.photos.map((p, n) => img(p, e.title, n));
  const words = `<div class="words"><p class="when">${day(e.date)}</p><h3>${esc(e.title)}</h3>${e.note ? `<p class="note">${esc(e.note)}</p>` : ''}<p class="by">Kuwento ni ${NAMES[e.who]}</p></div>`;
  const look = shots.length === 0 ? 'text' : shots.length === 1 ? ['poster', 'inset'][i % 2] : shots.length === 2 ? 'duo' : 'spread';
  return `<article class="story ${look}${i % 2 ? ' flip' : ''}">${shots.length ? `<div class="shots">${shots.join('')}</div>` : ''}${words}</article>`;
}

export function magazine(journal, year) {
  const s = summarize(journal, year), first = s.entries[0], last = s.entries.at(-1);
  let n = 0;
  return `<div class="mag">
    <section class="mag-cover"><p class="by">Ang taon nina Alex at Yanna</p><h1>${esc(year)}</h1>
      <div class="mag-pair"><img src="${picture('alex-happy')}" alt=""><img src="${picture('yanna-happy')}" alt=""></div>
      <p class="lead">${count(s.entries.length, 'memory', 'memories')}, ${count(s.photos, 'photo', 'photos')}, ${s.months.length} buwan.</p>
      ${first && first !== last ? `<p>Nagsimula sa “${esc(first.title)}” noong ${day(first.date)}, at umabot sa “${esc(last.title)}” noong ${day(last.date)}.</p>` : ''}</section>
    ${s.months.map(m => `<section class="month-${m.number}"><header><p>${count(m.entries.length, 'memory', 'memories')}</p><h2>${m.name}</h2></header>
      ${m.entries.map(e => story(e, n++)).join('')}</section>`).join('')}
    <section class="mag-end"><h2>Ang ${esc(year)} sa bilang</h2><dl>
      <div><dt>${s.entries.length === 1 ? 'memory' : 'memories'}</dt><dd>${s.entries.length}</dd></div><div><dt>${s.photos === 1 ? 'photo' : 'photos'}</dt><dd>${s.photos}</dd></div>
      ${s.favorites.map(([name, times]) => `<div><dt>${name}</dt><dd>${times}×</dd></div>`).join('')}</dl>
      ${s.busiest ? `<p>Pinakamarami tayong kuwento noong ${s.busiest.name}.</p>` : ''}
      <p class="lead">Salamat sa isang taon na magkasama tayo. Sa susunod ulit.</p></section></div>`;
}

// Fills a container with the magazine; photos load as they come into view.
export function showMagazine(container, journal, year, loadPhoto) {
  container.innerHTML = magazine(journal, year);
  const watcher = new IntersectionObserver(seen => seen.forEach(async ({ isIntersecting, target }) => {
    if (!isIntersecting) return;
    watcher.unobserve(target);
    try { target.src = await loadPhoto(target.dataset.photo); }
    catch { target.classList.add('missing'); target.alt = 'Hindi ma-load ang photo.'; }
  }), { root: container.closest('dialog'), rootMargin: '900px' });
  container.querySelectorAll('[data-photo]').forEach(i => watcher.observe(i));
}

const read = async path => {
  const r = await fetch(`${DB_URL}/rooms/${path}.json`, { signal: AbortSignal.timeout(60000) });
  if (!r.ok) throw new Error(`Database error ${r.status}`);
  return r.json();
};

// For the yearly site: adds a button for every published year. Opening one replaces the page.
export async function addPublishedYears(code, place, page) {
  const published = await read(`${code}/published`);
  const years = Object.keys(published || {}).filter(k => published[k] === true).map(k => k.slice(1)).sort().reverse();
  for (const year of years) {
    const b = document.createElement('button');
    b.textContent = `Buksan ang ${year} natin`;
    b.addEventListener('click', async () => {
      b.disabled = true;
      try {
        const journal = await read(`${code}/journal`);
        document.title = `${year} natin`;
        showMagazine(page, journal, year, async id => {
          const data = await read(`${code}-journal/${encodeURIComponent(id)}`);
          if (!data?.startsWith('data:image/jpeg;base64,')) throw new Error('No such photo');
          return data;
        });
        const back = document.createElement('button');
        back.className = 'mag-back'; back.textContent = '← Bumalik sa 2026';
        back.addEventListener('click', () => location.reload());
        page.querySelector('.mag-end').append(back);
        scrollTo(0, 0);
      } catch { b.disabled = false; b.textContent = 'Hindi ma-load. Subukan ulit.'; }
    });
    place.append(b);
  }
}
