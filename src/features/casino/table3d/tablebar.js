// The game's options as buttons in the 3D scene, at the near edge of the table you sit at
// (instead of a row of keys in the bottom bar). Built from the same controls() list the key bar
// used, so every game gets it for free: click a button, or press the key printed on it.
import * as THREE from 'three';

const BW = 0.112, BH = 0.044, GAP = 0.01, PER_ROW = 7;
const CW = 384, CH = 150;
// a slider control ({ slider: { min, max, value } }) is one wide bar on its own row: click or drag along it
const SLOTS = 4, SW = BW * SLOTS + GAP * (SLOTS - 1), SCW = CW * SLOTS;

function drawSlider(canvas, c, era) {
  const g = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  g.clearRect(0, 0, W, H);
  const { min, max, value } = c.slider;
  const k = max > min ? (value - min) / (max - min) : 1;
  g.beginPath(); g.roundRect ? g.roundRect(6, 6, W - 12, H - 12, 34) : g.rect(6, 6, W - 12, H - 12);
  g.fillStyle = 'rgba(14,16,24,.92)'; g.fill();
  g.lineWidth = 6; g.strokeStyle = era.accent; g.stroke();
  // the track, its filled part and the knob
  const x0 = 60, x1 = W - 60, y = 104;
  g.lineCap = 'round';
  g.lineWidth = 18; g.strokeStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke();
  g.strokeStyle = era.accent; g.beginPath(); g.moveTo(x0, y); g.lineTo(x0 + (x1 - x0) * k, y); g.stroke();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(x0 + (x1 - x0) * k, y, 26, 0, Math.PI * 2); g.fill();
  g.font = '700 40px system-ui, sans-serif'; g.textBaseline = 'middle';
  g.fillStyle = 'rgba(255,255,255,.6)'; g.textAlign = 'left'; g.fillText(String(min), x0 - 10, 44);
  g.textAlign = 'right'; g.fillText(`${max} (all in)`, x1 + 10, 44);
  g.textAlign = 'center'; g.fillStyle = '#fff'; g.font = '800 50px system-ui, sans-serif'; g.fillText(c.label, W / 2, 44);
}

function draw(canvas, c, era) {
  const g = canvas.getContext('2d');
  g.clearRect(0, 0, CW, CH);
  const on = c.on !== false;
  const r = 34;
  g.beginPath(); g.roundRect ? g.roundRect(6, 6, CW - 12, CH - 12, r) : g.rect(6, 6, CW - 12, CH - 12);
  g.fillStyle = c.active ? era.accent : on ? 'rgba(14,16,24,.92)' : 'rgba(14,16,24,.55)';
  g.fill();
  g.lineWidth = 6; g.strokeStyle = on ? era.accent : 'rgba(255,255,255,.18)'; g.stroke();
  // key caps on the left, label on the right
  const caps = (c.caps || []).slice(0, 3);
  let x = 22;
  g.font = '800 46px system-ui, sans-serif'; g.textBaseline = 'middle';
  for (const k of caps) {
    const w = Math.max(56, g.measureText(k).width + 26);
    g.beginPath(); g.roundRect ? g.roundRect(x, 34, w, 82, 14) : g.rect(x, 34, w, 82);
    g.fillStyle = on ? '#f4f4f4' : 'rgba(255,255,255,.35)'; g.fill();
    g.fillStyle = '#111'; g.textAlign = 'center'; g.fillText(k, x + w / 2, 78);
    x += w + 8;
  }
  g.textAlign = 'left';
  g.fillStyle = c.active ? '#111' : on ? '#fff' : 'rgba(255,255,255,.45)';
  let size = 50; g.font = `700 ${size}px system-ui, sans-serif`;
  const room = CW - x - 22;
  while (size > 26 && g.measureText(c.label).width > room) { size -= 2; g.font = `700 ${size}px system-ui, sans-serif`; }
  g.fillText(c.label, x + 10, 78, room);
}

export function createTableBar(scene) {
  const group = new THREE.Group(); group.name = 'table-bar'; group.visible = false;
  scene.add(group);
  const geo = new THREE.PlaneGeometry(BW, BH), wideGeo = new THREE.PlaneGeometry(SW, BH);
  let buttons = []; // { id, mesh, canvas, tex, sig, control }
  let layoutSig = '';
  let era = { accent: '#ffd166' };

  function make(wide = false) {
    const canvas = document.createElement('canvas'); canvas.width = wide ? SCW : CW; canvas.height = CH;
    const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const mesh = new THREE.Mesh(wide ? wideGeo : geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, color: 0xd8d8d8 }));
    mesh.renderOrder = 12; group.add(mesh);
    return { mesh, canvas, tex, sig: '', wide };
  }
  const drop = (b) => { group.remove(b.mesh); b.tex.dispose(); b.mesh.material.dispose(); };

  return {
    group,
    setEra(e) { era = e; buttons.forEach((b) => (b.sig = '')); },
    /** Rebuild / redraw from a game's controls() (cheap when nothing changed). */
    set(controls) {
      const list = (controls || []).filter((c) => !c.hidden);
      const lsig = list.map((c) => c.id + (c.slider ? '~' : '')).join('|');
      if (lsig !== layoutSig) {
        layoutSig = lsig;
        buttons.forEach(drop);
        buttons = list.map((c) => make(!!c.slider));
        // sliders get a row each (on top), the buttons pack below them, PER_ROW to a row
        const plain = list.filter((c) => !c.slider), sliders = list.filter((c) => c.slider);
        const bRows = Math.ceil(plain.length / PER_ROW), rows = bRows + sliders.length || 1;
        list.forEach((c, i) => {
          if (c.slider) { buttons[i].mesh.position.set(0, (rows - 1 - sliders.indexOf(c)) * (BH + GAP), 0); return; }
          const j = plain.indexOf(c);
          const row = sliders.length + Math.floor(j / PER_ROW), inRow = Math.min(PER_ROW, plain.length - Math.floor(j / PER_ROW) * PER_ROW), col = j % PER_ROW;
          buttons[i].mesh.position.set((col - (inRow - 1) / 2) * (BW + GAP), (rows - 1 - row) * (BH + GAP), 0); // rows stack upward from the table edge
        });
      }
      list.forEach((c, i) => {
        const b = buttons[i];
        b.id = c.id; b.control = c;
        const sig = `${c.label}|${c.on}|${c.active}|${(c.caps || []).join()}|${era.accent}|${c.slider ? `${c.slider.min},${c.slider.max},${c.slider.value}` : ''}`;
        if (sig !== b.sig) { b.sig = sig; (c.slider ? drawSlider : draw)(b.canvas, c, era); b.tex.needsUpdate = true; }
      });
      group.visible = list.length > 0;
    },
    /** Put the bar just above the near edge of the table, facing you (call with the seat's view). */
    place(eye, look) {
      const f = look.clone().sub(eye).normalize();
      const right = new THREE.Vector3().crossVectors(f, new THREE.Vector3(0, 1, 0)).normalize();
      const up = new THREE.Vector3().crossVectors(right, f).normalize();
      group.scale.setScalar(1);
      group.position.copy(eye).addScaledVector(f, 0.62).addScaledVector(up, -0.225);
      group.lookAt(eye.clone().addScaledVector(up, -0.05));
    },
    /** Lay the bar on the table top at point, tilted up toward your eyes (seated at a card table). */
    placeAt(point, eye) {
      const toEye = eye.clone().sub(point).normalize();
      const n = toEye.lerp(new THREE.Vector3(0, 1, 0), 0.3).normalize();
      group.scale.setScalar(1.3);
      group.position.copy(point);
      group.lookAt(point.clone().add(n));
    },
    /** The button under the ray, or null. On a slider, frac is where along the track (0..1). */
    hit(ray) {
      if (!group.visible) return null;
      const h = ray.intersectObjects(buttons.map((b) => b.mesh), false)[0];
      const b = h ? buttons.find((x) => x.mesh === h.object) : null;
      if (b) b.frac = b.wide && h.uv ? Math.max(0, Math.min(1, (h.uv.x * SCW - 60) / (SCW - 120))) : null;
      return b;
    },
    /** Where along slider b the ray crosses (keeps working when the drag slides off the bar). */
    slideFrac(ray, b) {
      const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 0, 1).applyQuaternion(b.mesh.getWorldQuaternion(new THREE.Quaternion())), b.mesh.getWorldPosition(new THREE.Vector3()));
      const p = ray.ray.intersectPlane(plane, new THREE.Vector3());
      if (!p) return null;
      const l = b.mesh.worldToLocal(p);
      return Math.max(0, Math.min(1, ((l.x / SW + 0.5) * SCW - 60) / (SCW - 120)));
    },
    hide() { group.visible = false; layoutSig = ''; },
    dispose() { buttons.forEach((b) => { b.tex.dispose(); b.mesh.material.dispose(); }); geo.dispose(); wideGeo.dispose(); scene.remove(group); },
  };
}
