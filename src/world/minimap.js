// OWNER: Person 2 (world). Note for Person 5: this adds two small self-contained DOM widgets
// (minimap + music toggle, and the room-change veil). Move them into src/ui/ if you prefer.
//
//   Minimap: top-right floor plan of the room you're in, your position and facing.
//            Press M (or tap it) to enlarge / shrink.
//   Veil:    short "Entering …" fade used when changing rooms.

const CSS = `
.m46-map{position:fixed;top:62px;right:14px;z-index:6;width:170px;background:#120f0bcc;border:1px solid #c9a14a88;border-radius:12px;padding:8px 8px 6px;font:12px Georgia,serif;color:#e9dfcc;backdrop-filter:blur(3px);user-select:none;cursor:pointer;transition:width .25s}
.m46-map.big{width:min(360px,80vw)}
.m46-map canvas{width:100%;display:block;border-radius:6px}
.m46-map .m46-row{display:flex;justify-content:space-between;align-items:center;margin-bottom:5px;gap:6px}
.m46-map .m46-title{letter-spacing:.08em;text-transform:uppercase;font-size:10px;color:#c9a14a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.m46-map button{background:none;border:1px solid #c9a14a66;color:#e9dfcc;border-radius:999px;font:12px Georgia,serif;padding:1px 8px;cursor:pointer}
.m46-veil{position:fixed;inset:0;z-index:9;display:grid;place-items:center;background:radial-gradient(#1c160f,#060504);color:#efe5d0;opacity:0;pointer-events:none;transition:opacity .28s ease;font-family:Georgia,serif;text-align:center}
.m46-veil.on{opacity:1}
.m46-veil .m46-k{letter-spacing:.3em;font-size:12px;color:#c9a14a;text-transform:uppercase}
.m46-veil .m46-t{font-size:clamp(26px,5vw,44px);margin:10px 0 18px}
.m46-veil .m46-bar{width:200px;height:2px;background:#ffffff22;margin:auto;overflow:hidden;border-radius:2px}
.m46-veil .m46-bar i{display:block;height:100%;width:40%;background:#c9a14a;animation:m46slide 1s ease-in-out infinite}
@keyframes m46slide{0%{transform:translateX(-100%)}100%{transform:translateX(250%)}}
@media (max-width:640px){.m46-map{top:56px;width:120px;padding:6px}}
`;

function injectCss() {
  if (document.getElementById('m46-css')) return;
  const s = document.createElement('style'); s.id = 'm46-css'; s.textContent = CSS; document.head.appendChild(s);
}

export function createVeil() {
  injectCss();
  const el = document.createElement('div');
  el.className = 'm46-veil';
  el.innerHTML = '<div><div class="m46-k"></div><div class="m46-t"></div><div class="m46-bar"><i></i></div></div>';
  document.body.appendChild(el);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  return {
    async show(kicker, title) {
      el.querySelector('.m46-k').textContent = kicker;
      el.querySelector('.m46-t').textContent = title;
      el.classList.add('on');
      await wait(300);
    },
    async hide(delay = 150) { await wait(delay); el.classList.remove('on'); },
    /** Instant black then fade out (used after a teleport we didn't trigger). */
    flash(kicker, title) {
      el.style.transition = 'none'; this.show(kicker, title);
      requestAnimationFrame(() => { el.style.transition = ''; setTimeout(() => el.classList.remove('on'), 250); });
    },
  };
}

/**
 * plan(): returns { title, bounds:[x0,z0,x1,z1], shapes:[{kind,x,z,w,d,r,color,label}] } for the current room.
 * getPose(): returns { x, z, dirX, dirZ } or null.
 */
export function createMinimap({ plan, getPose, ambience, narrator }) {
  injectCss();
  const el = document.createElement('div');
  el.className = 'm46-map';
  el.innerHTML = '<div class="m46-row"><span class="m46-title"></span><span><button type="button" class="m46-voice" title="Guide voice on/off">🎙</button> <button type="button" class="m46-next" title="Try another guide voice">»</button> <button type="button" class="m46-music" title="Music on/off">♪</button></span></div><canvas width="340" height="340"></canvas>';
  document.body.appendChild(el);
  const canvas = el.querySelector('canvas'), g = canvas.getContext('2d');
  const btn = el.querySelector('.m46-music'), vbtn = el.querySelector('.m46-voice'), titleEl = el.querySelector('.m46-title');
  const syncVoice = () => { vbtn.textContent = narrator?.enabled === false ? '🎙 off' : '🎙 on'; };
  syncVoice();
  vbtn.addEventListener('click', (e) => { e.stopPropagation(); narrator?.toggle(); syncVoice(); });
  el.querySelector('.m46-next').addEventListener('click', (e) => { e.stopPropagation(); const n = narrator?.nextVoice(); syncVoice(); if (n) vbtn.title = `Guide voice: ${n}`; });
  const syncBtn = () => { btn.textContent = ambience?.muted ? '♪ off' : '♪ on'; };
  syncBtn();
  btn.addEventListener('click', (e) => { e.stopPropagation(); ambience?.toggleMute(); syncBtn(); });
  el.addEventListener('click', () => el.classList.toggle('big'));
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'KeyM' || e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    el.classList.toggle('big');
  });

  function draw() {
    const p = plan();
    if (!p) return;
    titleEl.textContent = p.title;
    const [x0, z0, x1, z1] = p.bounds, W = canvas.width, pad = 14;
    const s = (W - pad * 2) / Math.max(x1 - x0, z1 - z0);
    const ox = pad + ((W - pad * 2) - (x1 - x0) * s) / 2, oz = pad + ((W - pad * 2) - (z1 - z0) * s) / 2;
    const X = (x) => ox + (x - x0) * s, Z = (z) => oz + (z - z0) * s;
    g.clearRect(0, 0, W, W);
    g.fillStyle = '#e9dfcc14'; g.strokeStyle = '#c9a14a'; g.lineWidth = 2;
    g.fillRect(X(x0), Z(z0), (x1 - x0) * s, (z1 - z0) * s); g.strokeRect(X(x0), Z(z0), (x1 - x0) * s, (z1 - z0) * s);
    g.font = '13px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const sh of p.shapes) {
      g.fillStyle = sh.color || '#c9a14a'; g.strokeStyle = sh.color || '#c9a14a';
      if (sh.kind === 'circle') { g.beginPath(); g.arc(X(sh.x), Z(sh.z), sh.r * s, 0, Math.PI * 2); g.lineWidth = 1.5; g.stroke(); }
      else if (sh.kind === 'dot') { g.beginPath(); g.arc(X(sh.x), Z(sh.z), sh.r || 4, 0, Math.PI * 2); g.fill(); }
      else g.fillRect(X(sh.x - sh.w / 2), Z(sh.z - sh.d / 2), sh.w * s, sh.d * s);
      if (sh.label) { g.fillStyle = '#efe5d0'; g.fillText(sh.label, X(sh.x + (sh.lx || 0)), Z(sh.z + (sh.lz || 0))); }
    }
    const pose = getPose();
    if (pose && pose.x >= x0 - 1 && pose.x <= x1 + 1 && pose.z >= z0 - 1 && pose.z <= z1 + 1) {
      const px = X(pose.x), pz = Z(pose.z), a = Math.atan2(pose.dirZ, pose.dirX);
      g.fillStyle = '#ff5a4a'; g.beginPath();
      g.moveTo(px + Math.cos(a) * 11, pz + Math.sin(a) * 11);
      g.lineTo(px + Math.cos(a + 2.5) * 7, pz + Math.sin(a + 2.5) * 7);
      g.lineTo(px + Math.cos(a - 2.5) * 7, pz + Math.sin(a - 2.5) * 7);
      g.closePath(); g.fill();
    }
  }
  const timer = setInterval(draw, 120);
  return { draw, destroy() { clearInterval(timer); el.remove(); } };
}
