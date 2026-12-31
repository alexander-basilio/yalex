// The page content is encrypted. The key lives only in the private link, after the #, which browsers never send to a server.
import { addPublishedYears } from '../year.js';

const page = document.querySelector('#page');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const say = text => { page.innerHTML = `<p class="wait" role="alert">${text}</p>`; };
// New Year look until January 7, 2027, then the daytime look. Add ?later to the address to preview it early.
const later = new Date() >= new Date(2027, 0, 8) || new URLSearchParams(location.search).has('later');
document.documentElement.classList.toggle('later', later);
if (later) document.querySelector('[name=theme-color]').content = '#d3e7f0';
addEventListener('hashchange', () => location.reload());

async function open() {
  if (!location.hash) return say('Private ito. Buksan gamit ang buong link o QR code.');
  let sealed;
  try {
    const r = await fetch('2026.bin', { cache: 'no-cache' });
    if (!r.ok) throw 0;
    sealed = new Uint8Array(await r.arrayBuffer());
  } catch { return say('Hindi ma-load. I-check ang internet, tapos i-refresh.'); }
  let plain;
  try {
    const raw = Uint8Array.from(atob(location.hash.slice(1).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
    const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
    plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: sealed.slice(0, 12) }, key, sealed.slice(12));
  } catch { return say('Kulang o mali ang link. Kopyahin ulit nang buo.'); }

  // Layout: 4-byte header length, header JSON, then the photos back to back.
  const size = new DataView(plain).getUint32(0);
  const { title, html, photos } = JSON.parse(new TextDecoder().decode(new Uint8Array(plain, 4, size)));
  document.title = title;
  page.innerHTML = html;
  let at = 4 + size;
  for (const [id, length] of photos) {
    page.querySelector(`[data-photo="${id}"]`).src = URL.createObjectURL(new Blob([new Uint8Array(plain, at, length)], { type: 'image/jpeg' }));
    at += length;
  }
  start();
  // Years published from the Yalex journal appear here by themselves.
  addPublishedYears(page.querySelector('#code').textContent, page.querySelector('.cover'), page).catch(() => {});
}

function start() {
  const seen = new IntersectionObserver(entries => entries.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); }
  }), { threshold: .15 });
  page.querySelectorAll('.photo').forEach(c => seen.observe(c));
  if (!later) page.querySelectorAll('canvas').forEach(paintSky);

  page.addEventListener('click', async e => {
    const b = e.target.closest('button');
    if (b?.dataset.go) page.querySelector(b.dataset.go).scrollIntoView({ behavior: calm ? 'auto' : 'smooth' });
    if (b?.dataset.copy) {
      try { await navigator.clipboard.writeText(page.querySelector(b.dataset.copy).textContent); b.textContent = 'Nakopya na!'; }
      catch { b.textContent = 'Pindutin nang matagal ang code'; }
    }
  });
}

// One lantern picture, drawn once and reused: a paper shade that narrows at the bottom, lit from inside.
const lanternArt = (() => {
  const art = document.createElement('canvas'), c = art.getContext('2d');
  art.width = art.height = 240;
  const glow = c.createRadialGradient(120, 125, 20, 120, 125, 118);
  glow.addColorStop(0, '#ffb95a88'); glow.addColorStop(1, '#ffb95a00');
  c.fillStyle = glow; c.fillRect(0, 0, 240, 240);
  const paper = c.createLinearGradient(0, 65, 0, 175);
  paper.addColorStop(0, '#d9603a'); paper.addColorStop(.55, '#ff9d4a'); paper.addColorStop(1, '#ffe9a6');
  c.fillStyle = paper;
  c.beginPath(); c.moveTo(82, 82); c.quadraticCurveTo(120, 48, 158, 82); c.lineTo(147, 172); c.quadraticCurveTo(120, 182, 93, 172); c.closePath(); c.fill();
  c.strokeStyle = '#a8432655'; c.lineWidth = 3;
  for (const x of [-13, 13]) { c.beginPath(); c.moveTo(120 + x, 68); c.lineTo(120 + x * .8, 176); c.stroke(); }
  return art;
})();

function paintSky(canvas) {
  const c = canvas.getContext('2d'), has = canvas.dataset.sky, any = list => list[Math.floor(Math.random() * list.length)];
  const colors = ['#ffd98a', '#ff9e80', '#a8d8c0', '#9ec5ff', '#ffc2d4'];
  let sparks = [], w, h, frame = 0, visible = false;
  const fit = () => {
    // Long sections are capped so a phone never has to hold a huge picture.
    const d = Math.min(2, devicePixelRatio, 3000 / canvas.clientHeight);
    w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = w * d; canvas.height = h * d; c.setTransform(d, 0, 0, d, 0, 0);
  };
  fit(); addEventListener('resize', fit);
  const many = Math.ceil(h / 900);
  const lanterns = has.includes('lanterns') ? Array.from({ length: 9 * many }, () => ({ x: Math.random(), y: Math.random(), size: 46 + Math.random() * 70, sway: Math.random() * 7 })) : [];
  const dots = has.includes('confetti') ? Array.from({ length: 26 }, () => ({ x: Math.random(), y: Math.random(), r: 2 + Math.random() * 4, color: any(colors), sway: Math.random() * 7 })) : [];
  const burst = (x = w * (.15 + Math.random() * .7), y = h * (.12 + Math.random() * .25)) => {
    const color = any(colors);
    for (let i = 0; i < 54; i++) {
      const a = i / 54 * Math.PI * 2, v = .8 + Math.random() * 1.8;
      sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, color });
    }
  };
  const draw = () => {
    c.clearRect(0, 0, w, h);
    for (const l of lanterns) {
      l.y -= l.size / 90 * .55 / h; l.sway += .008;
      if (l.y * h < -l.size) { l.y = 1 + l.size / h; l.x = Math.random(); }
      c.globalAlpha = has.includes('fireworks') && l.y > .55 ? .35 : .95; // dimmer behind the title
      c.drawImage(lanternArt, l.x * w + Math.sin(l.sway) * 12 - l.size / 2, l.y * h - l.size / 2, l.size, l.size);
    }
    for (const s of dots) {
      s.y += .5 / h; s.sway += .02; if (s.y > 1) s.y = 0;
      c.globalAlpha = .75; c.fillStyle = s.color;
      c.beginPath(); c.arc(s.x * w + Math.sin(s.sway) * 8, s.y * h, s.r, 0, 7); c.fill();
    }
    for (const s of sparks) {
      s.x += s.vx; s.y += s.vy; s.vx *= .985; s.vy = s.vy * .985 + .014; s.life -= .011;
      c.globalAlpha = Math.max(0, s.life); c.fillStyle = s.color;
      c.beginPath(); c.arc(s.x, s.y, 1.9, 0, 7); c.fill();
    }
    sparks = sparks.filter(s => s.life > 0);
  };
  if (calm) return draw(); // reduced motion: a still sky
  const tick = () => {
    if (!visible) return;
    if (has.includes('fireworks') && frame++ % 70 === 0) burst();
    draw();
    requestAnimationFrame(tick);
  };
  new IntersectionObserver(([e]) => {
    const was = visible; visible = e.isIntersecting;
    if (visible && !was) requestAnimationFrame(tick);
  }).observe(canvas);
  if (has.includes('fireworks')) canvas.parentElement.addEventListener('click', e => {
    if (e.target.closest('button')) return;
    const box = canvas.getBoundingClientRect();
    burst(e.clientX - box.left, e.clientY - box.top); // tap the sky for your own firework
  });
}

open();
