import { NAMES, DAYS, dayOf, dateOf, dueOn, paid, planFor, switchDay, monthly, summary, investTotals, valueOf } from './plan.js';
import { state, synced, listen, setMe, change, connect, createRoom, joinRoom, refreshPrices, savePhoto, loadPhoto, deletePhoto } from './store.js';
import { yearsIn, showMagazine } from './year.js';

const $ = s => document.querySelector(s);
const app = $('#app'), nav = $('#tabs'), dialog = $('#dialog'), tour = $('#tour');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const peso = n => (n < 0 ? '−' : '') + '₱' + Math.abs(n).toLocaleString('en-PH', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 });
const shortDate = d => d.toLocaleDateString('en-PH', { month: 'short', day: 'numeric' });
const longDate = iso => iso ? new Date(iso + 'T00:00').toLocaleDateString('en-PH', { month: 'long', day: 'numeric', year: 'numeric' }) : 'Pumili ng petsa';
const other = who => (who === 'alex' ? 'yanna' : 'alex');
const chibi = (who, pose, alt = '') => `<img class="chibi ${pose}" src="img/${who}-${pose}.png" alt="${alt}">`;
const stamp = who => `<img class="stamp" src="img/${who}-stamp.png" alt="">`;
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const isoToday = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const KINDS = { extra: 'Dagdag ipon', withdraw: 'Kinuha', transfer: 'Nailipat sa bangko' };
const DEFAULT_GOAL = 'Para sa future natin';

const TABS = {
  today: ['Today', 'M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z'],
  ipon: ['Ipon', 'M5 5h14v15H5zM5 10h14M9 3v4M15 3v4'],
  journal: ['Journal', 'M4 8h4l2-3h4l2 3h4v11H4zM12 16.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7'],
  invest: ['Invest', 'M4 19h16M6 15l4-5 4 3 5-7'],
  ideas: ['Ideas', 'M9 18h6M10 21h4M8 14a6 6 0 1 1 8 0c-.7.6-1 1.2-1 2H9c0-.8-.3-1.4-1-2z'],
};
let tab = 'today';

const IDEAS = [
  ['No-spend date', 'Magluto o maglakad na lang. Ilagay sa ipon ang dapat na gagastusin ninyo.'],
  ['Matching', 'Kapag may nagdagdag ng ipon, tatapatan ng isa. Kahit ₱50, doble agad.'],
  ['Windfall rule', 'Magkasundo sa hati ng bonus, 13th month o aguinaldo na diretso sa ipon.'],
  ['Cancel one thing', 'Mag-cancel ng isang subscription at ipunin ang buwanang bayad nito.'],
  ['24-hour rule', 'Maghintay ng isang araw bago bumili ng wala sa plano. Hindi natuloy? Ipunin ang presyo.'],
  ['Monthly money date', '15 minutong kuwentuhan: nasaan na tayo, at ano ang plano sa susunod na buwan?'],
];

// [tab, what to highlight, title, text]
const TOUR = [
  ['today', null, 'Welcome sa Yalex!', 'Dito natin iipunin ang para sa future natin. Ituturo ko sa iyo, saglit lang.'],
  ['today', '.scene', 'Ang ipon ngayon', 'Makikita mo rito kung sino ang mag-iipon at magkano. Kapag naitabi mo na ang pera, i-tap ang "Naitabi ko na!"'],
  ['today', '.walk', 'Sabay tayong lumalakad', 'Habang lumalaki ang ipon, lumalapit sina Capybara at Snorlax sa goal natin.'],
  ['today', '#app [data-kind=extra]', 'May sobra ka?', 'Idagdag dito ang kahit anong halaga, kahit hindi mo araw.'],
  ['ipon', '.plans', 'Pumili ng plano', 'Plan A: salitan tayo. Plan B: pareho araw-araw. Pag-usapan muna natin bago palitan.'],
  ['ipon', '.bank', 'Ilipat sa bangko', 'Tuwing sahod, ilipat ang naitabi mo sa savings account, tapos i-tap ang button dito. Listahan lang ito, hindi nito ginagalaw ang pera.'],
  ['ipon', '.legend', 'Ang 365 araw', 'Nasa ibaba ang buong taon. Nakalimot? I-tap ang araw mo para habulin. Walang penalty.'],
  ['journal', '#app [data-act=journal]', 'Journal natin', 'Pagkatapos ng date, mag-upload ng photos at magsulat ng maikling kuwento. Gagawin itong presentation sa dulo ng taon.'],
  ['invest', '#app [data-act=invest]', 'Investments natin', 'Ilista rito ang GCash shares at iba pa. Kukunin ng app ang presyo ng stock.'],
  ['ideas', '.pets', 'Mga ideas', 'Anim na paraan para makaipon pa tayong dalawa.'],
  ['today', '.me', 'Ang code natin', 'I-tap ang mukha mo para makita ang code o ulitin ang guide na ito. Tara, simulan na natin!'],
];
let step = 0;

function showStep(n) {
  step = n;
  const [stepTab, , title, text] = TOUR[n], last = n === TOUR.length - 1;
  actions.tab({ tab: stepTab });
  tour.innerHTML = `<div class="hole"></div><div class="bubble">${chibi(state.me, 'pet-cozy')}
    <h2 id="tour-title">${title}</h2><p aria-live="polite">${text}</p>
    <div class="pair">${n ? '<button class="secondary" data-act="tourBack">Bumalik</button>' : '<button class="secondary" data-act="tourEnd">Laktawan</button>'}
      <button class="primary" data-act="tourNext" autofocus>${last ? 'Simulan na!' : 'Next'}</button></div>
    <small>${n + 1} / ${TOUR.length}</small></div>`;
  $(TOUR[n][1])?.scrollIntoView({ block: 'center' });
  placeTour();
  tour.querySelector('.primary').focus();
}

function placeTour() {
  if (!tour.open || !tour.firstChild) return;
  const target = TOUR[step][1] && $(TOUR[step][1]), hole = tour.querySelector('.hole'), bubble = tour.querySelector('.bubble');
  if (!target) { hole.style.cssText = 'top:50%;left:50%;width:0;height:0'; bubble.style.top = `${(innerHeight - bubble.offsetHeight) / 2}px`; return; }
  const r = target.getBoundingClientRect(), pad = 8;
  hole.style.cssText = `top:${r.top - pad}px;left:${r.left - pad}px;width:${r.width + pad * 2}px;height:${r.height + pad * 2}px`;
  const below = r.bottom + pad + 12, fits = below + bubble.offsetHeight < innerHeight - 12;
  bubble.style.top = `${fits ? below : Math.max(12, r.top - pad - 12 - bubble.offsetHeight)}px`;
}

function startTour() { tour.showModal(); showStep(0); }

function todayView(day, s) {
  const { me, room } = state, them = other(me);
  const n = Math.min(DAYS, Math.max(1, day));
  const dues = dueOn(room, n), mine = dues[me], theirs = dues[them];
  const myPaid = paid(room, n, me), theirPaid = paid(room, n, them);
  const started = day >= 1, over = day > DAYS;
  const cast = Object.keys(dues);
  let title, body;
  if (over) {
    title = 'Tapos na ang 2027!'; body = `<p>Nakaipon tayo ng</p><p class="amount">${peso(s.total)}</p>`;
  } else if (!started) {
    title = 'Magsisimula tayo sa Enero 1!';
    body = `<p>Unang araw: ${cast.map(w => `${NAMES[w]} <b>${peso(dues[w])}</b>`).join(', ')}</p>`;
  } else if (mine == null) {
    title = theirPaid != null ? `Nakapag-ipon na si ${NAMES[them]}!` : `Si ${NAMES[them]} muna ngayon`;
    body = `<p class="amount">${peso(theirPaid ?? theirs)}</p><p>Pahinga ka muna today.</p>`;
  } else if (myPaid != null) {
    title = `Ang galing mo, ${NAMES[me]}!`;
    body = `<p class="amount">${peso(myPaid)}</p><p>Naitabi mo na para sa Day ${n}. <button class="link" data-act="untick" data-day="${n}">I-undo</button></p>`;
  } else {
    title = `${NAMES[me]}, ikaw ngayon!`;
    body = `<p class="amount">${peso(mine)}</p><button class="primary" id="tick" data-act="tick" data-day="${n}">Naitabi ko na!</button>`;
  }
  if (started && !over && mine != null && theirs != null)
    body += `<p class="quiet">${NAMES[them]}: ${peso(theirPaid ?? theirs)} ${theirPaid != null ? '✓ tapos na' : 'hindi pa'}</p>`;
  const next = day >= 1 && day < DAYS ? Object.entries(dueOn(room, day + 1)).map(([w, a]) => `${NAMES[w]} ${peso(a)}`).join(', ') : '';
  const missed = s[me].missed;
  const percent = Math.min(100, Math.max(0, s.total / s.target * 100));
  return `
    <section class="scene card">
      <p class="chip">${over ? 'Day 365' : started ? `${shortDate(dateOf(n))} · Day ${n}` : 'Malapit na'}</p>
      <h2>${title}</h2>
      <div class="cast">${over ? chibi('alex', 'cheer', 'Alex') + chibi('yanna', 'cheer', 'Yanna')
        : !started ? chibi('alex', 'suit', 'Alex') + chibi('yanna', 'suit', 'Yanna')
        : cast.map(w => chibi(w, paid(room, n, w) != null ? 'cheer' : 'front', NAMES[w]) + (cast.length === 1 ? chibi(w, 'pet') : '')).join('')}</div>
      ${body}
    </section>
    ${next ? `<p class="next">Bukas: <b>${next}</b></p>` : ''}
    ${missed.length ? `<button class="notice" data-act="tab" data-tab="ipon">May ${missed.length} araw kang hahabulin. Okay lang, tara!</button>` : ''}
    <section class="card">
      <button class="goal" data-act="goal"><span>${esc(room.goal || DEFAULT_GOAL)}</span><small>Palitan</small></button>
      <p class="total">${peso(s.total)} <small>ng ${peso(s.target)}</small></p>
      <div class="walk" style="--p:${percent}"><span class="walkers">${chibi('yanna', 'pet-side')}${chibi('alex', 'pet-side')}</span>
        <div class="bar" role="progressbar" aria-label="Kabuuang ipon" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(percent)}"><i></i></div></div>
      <button class="secondary" data-act="money" data-kind="extra">+ Dagdag ipon</button>
    </section>`;
}

function iponView(day, s) {
  const { me, room } = state;
  const plan = planFor(room, switchDay(room, day));
  const months = monthly(room), nowMonth = dateOf(Math.min(DAYS, Math.max(1, day))).getMonth();
  const option = (id, name, text) => `<button data-act="plan" data-plan="${id}" aria-pressed="${plan === id}"><b>${name}</b><span>${text}</span></button>`;
  const missed = s[me].missed;
  const entries = Object.entries(room.money || {}).sort((a, b) => b[1].date.localeCompare(a[1].date) || b[0].localeCompare(a[0]));
  return `
    <h1>Ipon natin</h1>
    <section class="card">
      <h2>Ang plano</h2>
      <div class="plans">
        ${option('A', 'Plan A: Salitan', 'Isa bawat araw. Hanggang ₱2,936 kada buwan ang bawat isa.')}
        ${option('B', 'Plan B: Salubong', 'Pareho araw-araw. Hanggang ₱10,850 kada buwan ang bawat isa.')}
      </div>
    </section>
    <section class="card bank">
      <h2>Ililipat pa sa bangko</h2>
      ${['alex', 'yanna'].map(w => `<div class="row"><span class="who ${w}">${NAMES[w]}</span>
        <b>${s[w].toMove < 0 ? `${peso(-s[w].toMove)} sobra` : peso(s[w].toMove)}</b></div>`).join('')}
      ${s[me].toMove > 0 ? `<button class="primary" data-act="transfer">Nailipat ko na ang ${peso(s[me].toMove)}</button>` : ''}
      <div class="row line"><span>Dapat nasa bangko</span><b>${peso(s.inBank)}</b></div>
    </section>
    ${missed.length ? `<section class="card"><h2>Hahabulin mo</h2><p class="quiet">Walang penalty. I-tap kapag naitabi mo na.</p>
      <div class="chips">${missed.map(d => `<button data-act="tick" data-day="${d}">${shortDate(dateOf(d))} · ${peso(dueOn(room, d)[me])}</button>`).join('')}</div></section>` : ''}
    <section class="card">
      <h2>365 araw</h2>
      <p class="legend"><span class="who alex">Alex</span><span class="who yanna">Yanna</span><span>${stamp('alex')}${stamp('yanna')} naitabi na</span></p>
      ${months.map((m, i) => monthView(i, m, day, i === nowMonth)).join('')}
    </section>
    <section class="card">
      <h2>Dagdag at kinuha</h2>
      <div class="pair"><button class="secondary" data-act="money" data-kind="extra">+ Dagdag</button>
        <button class="secondary" data-act="money" data-kind="withdraw">− Kumuha</button></div>
      ${entries.length ? `<ul class="list">${entries.map(([id, m]) => `<li><div><b>${KINDS[m.kind]}</b>
        <small>${NAMES[m.who]} · ${shortDate(new Date(m.date + 'T00:00'))}${m.note ? ' · ' + esc(m.note) : ''}</small></div>
        <b>${m.kind === 'withdraw' ? '−' : ''}${peso(m.amount)}</b>
        <button class="x" data-act="remove" data-path="money/${esc(id)}" aria-label="Burahin">×</button></li>`).join('')}</ul>` : '<p class="quiet">Wala pa.</p>'}
    </section>`;
}

function monthView(i, sums, today, open) {
  const { me, room } = state;
  const first = dayOf(new Date(2027, i, 1)), last = dayOf(new Date(2027, i + 1, 0));
  let cells = `<span style="grid-column:span ${dateOf(first).getDay() || 7}" ${dateOf(first).getDay() ? '' : 'hidden'}></span>`;
  for (let d = first; d <= last; d++) {
    const dues = dueOn(room, d), who = dues[me] != null ? me : other(me), done = paid(room, d, who);
    const label = `${shortDate(dateOf(d))}, ${NAMES[who]}, ${peso(done ?? dues[who])}${done != null ? ', naitabi na' : ''}`;
    cells += `<button class="day ${who}${done != null ? ' done' : ''}${d === today ? ' now' : ''}" aria-label="${label}"
      ${who !== me || d > today ? 'disabled' : `data-act="${done != null ? 'untick' : 'tick'}" data-day="${d}"`}>
      <small>${done != null ? stamp(who) : d - first + 1}</small>${done ?? dues[who]}</button>`;
  }
  return `<details id="m${i}" ${open ? 'open' : ''}><summary><b>${dateOf(first).toLocaleDateString('en-PH', { month: 'long' })}</b>
    <small>Alex ${peso(sums.alex)} · Yanna ${peso(sums.yanna)}</small></summary><div class="days">${cells}</div></details>`;
}

function investView() {
  const { room, prices } = state;
  const items = Object.entries(room.invest || {}), t = investTotals(room, prices), gain = t.value - t.invested;
  return `
    <h1>Investments</h1>
    <section class="card">
      <p class="quiet">Kasalukuyang halaga</p>
      <p class="total">${peso(t.value)}</p>
      <div class="row"><span>Ipinuhunan natin</span><b>${peso(t.invested)}</b></div>
      <div class="row"><span>${gain < 0 ? 'Lugi sa ngayon' : 'Kita sa ngayon'}</span><b class="${gain < 0 ? 'down' : 'up'}">${peso(gain)}</b></div>
      <p class="quiet">Hiwalay ito sa ipon challenge.</p>
    </section>
    <section class="card">
      ${items.length ? `<ul class="list">${items.map(([id, i]) => {
        const v = valueOf(i, prices), p = prices[i.code];
        return `<li><div><b>${esc(i.name)}</b><small>${i.who === 'both' ? 'Tayong dalawa' : NAMES[i.who]} · puhunan ${peso(i.amount)}</small>
          ${i.code ? `<small>${v == null ? `${esc(i.code)}: walang nakuhang presyo` : `${i.shares.toLocaleString('en-PH')} shares × ${peso(p.price)} (${shortDate(new Date(p.date + 'T00:00'))})`}</small>` : ''}</div>
          <b>${peso(v ?? i.amount)}</b>
          <button class="x" data-act="remove" data-path="invest/${esc(id)}" aria-label="Burahin ang ${esc(i.name)}">×</button></li>`;
      }).join('')}</ul>` : `<div class="empty">${chibi('yanna', 'pet-cozy')}<p>Wala pang nakalista. Simulan sa GCash shares ninyo.</p></div>`}
      <button class="primary" data-act="invest">+ Magdagdag ng investment</button>
    </section>
    <p class="quiet foot">Presyo mula sa pampublikong PSE feed, hindi live. Hindi kasama ang fees at tax. Hindi nakakonekta sa GCash.</p>`;
}

function journalView() {
  const entries = Object.entries(state.room.journal || {}).sort((a, b) => b[1].date.localeCompare(a[1].date) || b[0].localeCompare(a[0]));
  let month = '';
  const shows = yearsIn(state.room.journal).map(year => {
    const live = state.room.published?.['y' + year] === true;
    return `<section class="card issue"><h2>Ang ${esc(year)} magazine natin</h2>
      <p>${live ? 'Naka-publish na sa private website natin. Kasama agad ang mga bagong memory.' : 'Ginagawang presentation ang lahat ng memory ninyo. Kayo lang ang makakakita ng preview.'}</p>
      <div class="pair"><button class="secondary" data-act="preview" data-year="${esc(year)}">${live ? 'Buksan' : 'Preview'}</button>
      <button class="${live ? 'secondary' : 'primary'}" data-act="publish" data-year="${esc(year)}" data-live="${live ? 1 : ''}">${live ? 'Itago muna' : 'I-publish'}</button></div></section>`;
  }).join('');
  return `
    <h1>Journal natin</h1>
    <button class="primary" data-act="journal">+ Magdagdag ng memory</button>
    ${entries.length ? '' : `<section class="card empty first"><div class="cast pets">${chibi('yanna', 'pet-cozy')}${chibi('alex', 'pet-cozy')}</div>
      <h2>Dito magsisimula ang 2027 natin</h2><p>Kahit isang photo at isang pangungusap kada date, sapat na.</p></section>`}
    ${entries.map(([id, e]) => {
      const d = new Date(e.date + 'T00:00'), m = d.toLocaleDateString('en-PH', { month: 'long', year: 'numeric' });
      const heading = m === month ? '' : `<h2 class="month">${m}</h2>`; month = m;
      const ids = Object.values(e.photos || {});
      return `${heading}<article class="memory">
        <div class="photos" ${ids.length > 1 ? 'tabindex="0" role="group" aria-label="Mga photo, i-swipe"' : ''}>${ids.map((p, i) => `<img data-photo="${esc(p)}" alt="${esc(e.title)}, photo ${i + 1}">`).join('')}</div>
        <div class="about"><h3>${esc(e.title)}</h3><small>${shortDate(d)} · kuwento ni ${NAMES[e.who]}${ids.length > 1 ? ` · ${ids.length} photos, i-swipe` : ''}</small>
          ${e.note ? `<p>${esc(e.note)}</p>` : ''}
          <div class="tools"><button class="link" data-act="journal" data-id="${esc(id)}">I-edit</button><button class="link" data-act="forget" data-id="${esc(id)}">Burahin</button></div></div></article>`;
    }).join('')}${shows}`;
}

// Photos load only when they are about to be seen.
const photoWatcher = new IntersectionObserver(seen => seen.forEach(async ({ isIntersecting, target }) => {
  if (!isIntersecting) return;
  photoWatcher.unobserve(target);
  try { target.src = await loadPhoto(target.dataset.photo); }
  catch { target.classList.add('missing'); target.alt = 'Hindi ma-load ang photo. Buksan ulit kapag may internet.'; }
}), { rootMargin: '400px' });

// Shrinks a photo on the phone. Redrawing it also drops hidden details such as the location.
async function shrink(file) {
  const img = new Image();
  img.src = URL.createObjectURL(file);
  try {
    await img.decode();
    const k = Math.min(1, 1200 / Math.max(img.naturalWidth, img.naturalHeight)), canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * k); canvas.height = Math.round(img.naturalHeight * k);
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', .8);
  } finally { URL.revokeObjectURL(img.src); }
}

const ideasView = () => `
  <h1>Ideas para sa dalawa</h1>
  <div class="cast pets">${chibi('yanna', 'pet-cozy')}${chibi('alex', 'pet-cozy')}</div>
  <p class="quiet">Pumili ng isa ngayong linggo. Ilagay ang natipid sa Dagdag ipon.</p>
  ${IDEAS.map(([t, d]) => `<section class="card idea"><h2>${t}</h2><p>${d}</p></section>`).join('')}
  <button class="secondary" data-act="money" data-kind="extra">+ Dagdag ipon</button>`;

const setupView = () => `
  <section class="welcome"><div class="cast">${chibi('alex', 'happy')}${chibi('yanna', 'happy')}</div>
    <h1>Yalex</h1><p>Konti ngayon, atin bukas.</p>
    <button class="primary" data-act="create">Gumawa ng code natin</button>
    <form data-form="join"><label>May code na?<input name="code" autocomplete="off" autocapitalize="none" spellcheck="false" required></label>
      <button class="secondary">Pumasok</button></form>
    <p class="error" role="alert"></p></section>`;

const whoView = () => `
  <section class="welcome"><h1>Sino ka?</h1><p>Isang beses lang ito sa phone mo.</p>
    <div class="choose">${Object.entries(NAMES).map(([w, n]) => `<button data-act="me" data-who="${w}">${chibi(w, 'suit')}<b>${n}</b></button>`).join('')}</div></section>`;

function render() {
  const ready = state.me && (!synced || state.code);
  nav.hidden = !ready;
  if (!ready) {
    const view = synced && !state.code ? 'setup' : 'who';
    if (app.dataset.view !== view) app.innerHTML = view === 'setup' ? setupView() : whoView();
    app.dataset.view = view;
    return;
  }
  const day = dayOf(new Date()), s = summary(state.room, day);
  const same = app.dataset.view === tab;
  const opened = same && Object.fromEntries([...app.querySelectorAll('details')].map(d => [d.id, d.open]));
  const focused = document.activeElement?.id;
  app.dataset.view = tab;
  app.classList.toggle('enter', !same); // animate on arrival, not on every sync
  app.innerHTML = `<header><div><strong>Yalex</strong><small>Konti ngayon, atin bukas.</small></div>
      <button class="me" data-act="settings" aria-label="Settings"><img src="img/${state.me}-suit.png" alt=""></button></header>
    ${!synced ? '<p class="status">Sa phone na ito lang muna naka-save.</p>' : state.status ? `<p class="status" role="status">${state.status}</p>` : ''}
    ${{ today: todayView, ipon: iponView, journal: journalView, invest: investView, ideas: ideasView }[tab](day, s)}`;
  if (opened) for (const [id, open] of Object.entries(opened)) $('#' + id).open = open;
  if (focused) document.getElementById(focused)?.focus();
  photoWatcher.disconnect();
  app.querySelectorAll('[data-photo]').forEach(i => photoWatcher.observe(i));
  nav.innerHTML = Object.entries(TABS).map(([id, [name, path]]) =>
    `<button id="tab-${id}" data-act="tab" data-tab="${id}" ${id === tab ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>${name}</button>`).join('');
}

function ask(title, form, fields, button = 'I-save') {
  dialog.innerHTML = `<form data-form="${form}"><h2>${title}</h2>${fields}
    <div class="pair"><button type="button" class="secondary" data-act="close">Huwag muna</button><button class="primary">${button}</button></div></form>`;
  dialog.showModal();
}
const amountField = label => `<label>${label}<input name="amount" type="number" inputmode="decimal" min="0.01" max="99999999" step="0.01" required></label>`;

const actions = {
  tab(d) { tab = d.tab; render(); scrollTo(0, 0); if (tab === 'invest') refreshPrices(); },
  me(d) { setMe(d.who); },
  tick(d) {
    const amount = dueOn(state.room, +d.day)[state.me];
    if (amount != null) change(`ticks/${d.day}-${state.me}`, amount);
  },
  untick(d) { if (confirm(`Alisin ang tick sa ${shortDate(dateOf(+d.day))}?`)) change(`ticks/${d.day}-${state.me}`, null); },
  plan(d) {
    const day = switchDay(state.room, dayOf(new Date()));
    if (day > DAYS || planFor(state.room, day) === d.plan) return;
    if (confirm(`Lumipat sa Plan ${d.plan} simula ${shortDate(dateOf(day))}? Mananatili ang lahat ng naipon na, at magbabago rin ito sa phone ng isa.`)) change(`plans/d${day}`, d.plan);
  },
  transfer() {
    const amount = summary(state.room, dayOf(new Date()))[state.me].toMove;
    if (amount > 0 && confirm(`Nailipat mo na ba ang ${peso(amount)} sa savings account? Itatala lang ito dito.`))
      change(`money/${newId()}`, { kind: 'transfer', who: state.me, amount, date: isoToday() });
  },
  remove(d) { if (confirm('Burahin ang entry na ito? Hindi na ito maibabalik.')) change(d.path, null); },
  money(d) {
    ask(d.kind === 'extra' ? 'Dagdag ipon' : 'Kumuha sa ipon', 'money',
      `<input type="hidden" name="kind" value="${d.kind}">${d.kind === 'withdraw' ? '<p>Napag-usapan na ba ninyong dalawa?</p>' : ''}
      ${amountField('Magkano?')}<label>Para saan? (optional)<input name="note" maxlength="80"></label>`);
  },
  goal() { ask('Para saan tayo nag-iipon?', 'goal', `<label>Goal natin<input name="goal" maxlength="60" required value="${esc(state.room.goal || DEFAULT_GOAL)}"></label>`); },
  invest() {
    ask('Bagong investment', 'invest', `<label>Pangalan<input name="name" maxlength="40" required placeholder="GCash shares"></label>
      ${amountField('Magkano ang ipinuhunan?')}
      <fieldset><legend>Kung stock sa PSE (optional)</legend><div class="pair">
        <label>Stock code<input name="code" maxlength="10" pattern="[A-Za-z0-9]+" autocapitalize="characters" autocomplete="off" placeholder="GCASH"></label>
        <label>Ilang shares<input name="shares" type="number" inputmode="decimal" min="0.0001" step="any"></label></div></fieldset>
      <label>Kanino?<select name="who"><option value="both">Tayong dalawa</option><option value="alex">Alex</option><option value="yanna">Yanna</option></select></label>`);
  },
  journal(d) {
    const e = state.room.journal?.[d.id];
    ask(e ? 'I-edit ang memory' : 'Bagong memory', 'journal', `<input type="hidden" name="id" value="${esc(e ? d.id : '')}">
      ${e ? '' : '<label>Photos (hanggang 6)<input name="photos" type="file" accept="image/*" multiple required></label>'}
      <label>Saan o ano ito?<input name="title" maxlength="60" required placeholder="Samgyup sa Tagaytay" value="${esc(e?.title)}"></label>
      <label>Kailan?<span class="datebox"><span>${longDate(e?.date || isoToday())}</span><input name="date" type="date" required value="${esc(e?.date || isoToday())}"></span></label>
      <label>Kuwento (optional)<textarea name="note" maxlength="600" rows="4" placeholder="Ano ang nakakatawa, masarap, o hindi mo makakalimutan?">${esc(e?.note)}</textarea></label>
      <p class="error" role="alert"></p>`);
  },
  forget(d) {
    const e = state.room.journal?.[d.id];
    if (!e || !confirm(`Burahin ang "${e.title}" at ang mga photo nito? Hindi na ito maibabalik.`)) return;
    change(`journal/${d.id}`, null);
    Object.values(e.photos || {}).forEach(deletePhoto);
  },
  preview(d) {
    const show = $('#show');
    show.innerHTML = '<button class="shut" data-act="shut" aria-label="Isara">×</button><div></div>';
    show.showModal();
    showMagazine(show.lastElementChild, state.room.journal, d.year, loadPhoto);
    show.scrollTop = 0;
  },
  shut() { $('#show').close(); $('#show').innerHTML = ''; },
  publish(d) {
    if (d.live) { if (confirm(`Itago muna ang ${d.year} sa website? Hindi mabubura ang journal.`)) change(`published/y${d.year}`, null); return; }
    if (confirm(`I-publish ang ${d.year}? Makikita ito ng sinumang may private link o QR code ninyo.`)) change(`published/y${d.year}`, true);
  },
  settings() {
    dialog.innerHTML = `<form><h2>Settings</h2>
      ${state.code ? `<p>Code natin. Ibigay lang sa isa't isa, at itago ang kopya.</p><output class="code">${state.code}</output><button type="button" class="secondary" data-act="copy">Kopyahin</button>` : ''}
      <button type="button" class="secondary" data-act="guide">Ulitin ang guide</button>
      <button type="button" class="secondary" data-act="swap">Ako si ${NAMES[other(state.me)]}</button>
      <button type="button" class="primary" data-act="close">Isara</button></form>`;
    dialog.showModal();
  },
  async copy(_, button) { await navigator.clipboard.writeText(state.code); button.textContent = 'Nakopya na!'; },
  swap() { dialog.close(); setMe(other(state.me)); },
  close() { dialog.close(); },
  guide() { dialog.close(); startTour(); },
  tourNext() { step < TOUR.length - 1 ? showStep(step + 1) : actions.tourEnd(); },
  tourBack() { showStep(step - 1); },
  tourEnd() { tour.close(); },
  async create(_, button) {
    button.disabled = true;
    try { await createRoom(); } catch { button.disabled = false; $('.error').textContent = 'Hindi makakonekta. Subukan ulit.'; }
  },
};

const forms = {
  money(f) { change(`money/${newId()}`, { kind: f.kind, who: state.me, amount: +f.amount, note: f.note.trim(), date: isoToday() }); },
  goal(f) { change('goal', f.goal.trim() || DEFAULT_GOAL); },
  invest(f) {
    const code = f.code.trim().toUpperCase();
    change(`invest/${newId()}`, { name: f.name.trim(), who: f.who, amount: +f.amount, ...(code && { code, shares: +f.shares }) });
    refreshPrices();
  },
  async journal(f, form) {
    const old = state.room.journal?.[f.id], entry = { title: f.title.trim(), date: f.date, note: f.note.trim() };
    if (old) { dialog.close(); return change(`journal/${f.id}`, { ...old, ...entry }); }
    const files = [...form.elements.photos.files], error = form.querySelector('.error'), buttons = form.querySelectorAll('button'), save = buttons[1];
    if (files.length > 6) { error.textContent = 'Hanggang 6 na photos lang kada memory.'; return; }
    buttons.forEach(b => { b.disabled = true; }); error.textContent = '';
    const ids = [];
    try {
      for (const file of files) {
        save.textContent = `Ina-upload ${ids.length + 1}/${files.length}…`;
        const small = await shrink(file).catch(() => { throw new Error(`Hindi mabasa ang ${file.name}. Pumili ng ibang photo.`); });
        const id = newId();
        await savePhoto(id, small).catch(() => { throw new Error('Hindi na-upload. I-check ang internet, tapos subukan ulit. Nandito pa ang sinulat mo.'); });
        ids.push(id);
      }
      change(`journal/${newId()}`, { ...entry, who: state.me, photos: ids });
      dialog.close();
    } catch (e) {
      ids.forEach(deletePhoto); // do not leave half an album online
      buttons.forEach(b => { b.disabled = false; }); save.textContent = 'I-save'; error.textContent = e.message;
    }
  },
  async join(f) {
    if (state.room.ticks && !confirm('Papalitan ng shared data ang naka-save sa phone na ito. Ituloy?')) return;
    try { if (!await joinRoom(f.code)) $('.error').textContent = 'Walang nakitang ganyang code. Paki-check ulit.'; }
    catch { $('.error').textContent = 'Hindi makakonekta. Subukan ulit.'; }
  },
};

document.addEventListener('click', e => {
  if (e.target.type === 'date') try { e.target.showPicker(); } catch {} // computers only open the calendar from its small icon
  const b = e.target.closest('[data-act]');
  if (b) actions[b.dataset.act](b.dataset, b);
});
document.addEventListener('input', e => {
  if (e.target.type === 'date') e.target.previousElementSibling.textContent = longDate(e.target.value);
  // A stock needs both its code and its share count to be priced.
  const { code, shares } = e.target.form?.elements ?? {};
  if (code && shares) { shares.required = !!code.value; code.required = !!shares.value; }
});
document.addEventListener('submit', e => {
  e.preventDefault();
  const run = forms[e.target.dataset.form];
  const data = Object.fromEntries(new FormData(e.target));
  if (dialog.open && e.target.dataset.form !== 'journal') dialog.close(); // the journal closes itself after uploading
  run?.(data, e.target);
});
document.addEventListener('visibilitychange', () => { if (!document.hidden) { update(); connect(); } });
addEventListener('online', connect);

tour.addEventListener('close', () => { localStorage.setItem('toured', '1'); actions.tab({ tab: 'today' }); });
addEventListener('resize', placeTour);

function update() {
  render();
  if (tour.open) placeTour();
  else if (!nav.hidden && !dialog.open && !localStorage.getItem('toured')) startTour(); // first time on this phone
}
listen(update);
update();
connect();
