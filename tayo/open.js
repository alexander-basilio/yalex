// The page content is encrypted. The key lives only in the private link, after the #, which browsers never send to a server.
const page = document.querySelector('#page');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const say = text => { page.innerHTML = `<p class="wait" role="alert">${text}</p>`; };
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
}

function start() {
  const seen = new IntersectionObserver(entries => entries.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); }
  }), { threshold: .15 });
  page.querySelectorAll('.photo').forEach(c => seen.observe(c));
  if (!calm) page.querySelectorAll('canvas').forEach(fireworks);

  page.addEventListener('click', async e => {
    const b = e.target.closest('button');
    if (b?.dataset.go) page.querySelector(b.dataset.go).scrollIntoView({ behavior: calm ? 'auto' : 'smooth' });
    if (b?.dataset.copy) {
      try { await navigator.clipboard.writeText(page.querySelector(b.dataset.copy).textContent); b.textContent = 'Nakopya na!'; }
      catch { b.textContent = 'Pindutin nang matagal ang code'; }
    }
  });
}

function fireworks(canvas) {
  const c = canvas.getContext('2d'), colors = ['#ffd98a', '#ff9e80', '#a8d8c0', '#9ec5ff', '#ffc2d4'];
  let sparks = [], w, h, frame = 0, visible = false;
  const fit = () => {
    const d = Math.min(2, devicePixelRatio);
    w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = w * d; canvas.height = h * d; c.scale(d, d);
  };
  const burst = () => {
    const x = w * (.15 + Math.random() * .7), y = h * (.12 + Math.random() * .3), color = colors[Math.floor(Math.random() * colors.length)];
    for (let i = 0; i < 44; i++) {
      const a = i / 44 * Math.PI * 2, v = 1.1 + Math.random() * 1.3;
      sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, color });
    }
  };
  const tick = () => {
    if (!visible) return;
    c.clearRect(0, 0, w, h);
    if (frame++ % 75 === 0) burst();
    for (const s of sparks) {
      s.x += s.vx; s.y += s.vy; s.vx *= .985; s.vy = s.vy * .985 + .014; s.life -= .011;
      c.globalAlpha = Math.max(0, s.life); c.fillStyle = s.color;
      c.beginPath(); c.arc(s.x, s.y, 1.8, 0, 7); c.fill();
    }
    sparks = sparks.filter(s => s.life > 0);
    requestAnimationFrame(tick);
  };
  fit(); addEventListener('resize', fit);
  new IntersectionObserver(([e]) => {
    const was = visible; visible = e.isIntersecting;
    if (visible && !was) requestAnimationFrame(tick);
  }).observe(canvas);
}

open();
