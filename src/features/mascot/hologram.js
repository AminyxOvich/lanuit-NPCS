// OWNER: Person 4 (mascot). Chrono as a 3D hologram: an original humanoid robot guide,
// projected from a base. Used in the museum hub (central plinth) and as the casino dealer.
//
//   const chrono = createHologram({ scale: 1, color: 0x4fe0ff, pose: 'idle' | 'dealer' });
//   scene.add(chrono.group);
//   each frame: chrono.update(dt, elapsedSeconds)
//   chrono.lookAt(worldVector3)   // turn the head toward something (e.g. the player's seat)
//   chrono.gesture('deal')        // right-arm dealing motion + a hologram card flying forward
//   chrono.dispose()
//
// Look: rounded helmet with a visor, two glowing eyes and round ear lenses, segmented neck,
// armoured chest with a core, ball shoulders with an amber light, jointed arms with fingers,
// and a light trail instead of legs (it hovers over a projector). Panel lines are edge lines.
// Every call builds its own geometry and materials (the museum and the casino use different
// renderers, and the casino frees its scene's materials when it closes).
// The model faces +Z and is about 1.75 units tall. Motion is off under prefers-reduced-motion.
import * as THREE from 'three';

const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const HEIGHT = 1.75;

const VERT = /* glsl */`
  varying vec3 vNormal; varying vec3 vView; varying vec3 vWorld;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vNormal = mat3(modelMatrix) * normal;
    vView = cameraPosition - world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }`;

// uMode: 0 = body shell, 1 = projector beam, 2 = edge lines
const FRAG = /* glsl */`
  uniform float uTime; uniform float uFlicker; uniform float uBaseY; uniform float uHeight;
  uniform vec3 uColor; uniform float uIntensity; uniform float uBase; uniform float uMode;
  varying vec3 vNormal; varying vec3 vView; varying vec3 vWorld;
  void main() {
    float h = (vWorld.y - uBaseY) / uHeight;
    float scan = 0.72 + 0.28 * smoothstep(0.25, 0.5, abs(fract(vWorld.y * 42.0 - uTime * 1.1) - 0.5));
    float pos = fract(uTime * 0.14) * 1.5 - 0.2;
    float sweep = 1.0 - smoothstep(0.0, 0.03, abs(h - pos));
    float fade = smoothstep(0.12, 0.4, h);
    if (uMode > 1.5) {
      float a = (0.5 * scan + sweep * 0.4) * uFlicker * fade;
      gl_FragColor = vec4(uColor * uIntensity * (1.25 + sweep), a);
      return;
    }
    vec3 n = normalize(vNormal); vec3 v = normalize(vView);
    float fres = pow(1.0 - abs(dot(n, v)), 2.0);
    if (uMode > 0.5) {
      float a = (0.05 + fres * 0.3) * (1.0 - smoothstep(0.0, 0.6, h)) * scan * uFlicker;
      gl_FragColor = vec4(uColor * uIntensity, a);
      return;
    }
    float a = ((uBase + fres * 0.85) * scan * uFlicker + sweep * 0.25) * fade;
    vec3 col = uColor * uIntensity * (0.45 + fres * 1.1) + vec3(0.6, 0.9, 1.0) * sweep * 0.6;
    gl_FragColor = vec4(col, a);
  }`;

export function createHologram({ scale = 1, color = 0x4fe0ff, intensity = 1.6, withBase = true, pose = 'idle' } = {}) {
  const group = new THREE.Group();
  group.name = 'chrono-hologram';
  const body = new THREE.Group(); // everything that hovers
  group.add(body);

  // ---------- materials (shared uniforms: one update per frame) ----------
  const U = { uTime: { value: 0 }, uFlicker: { value: 1 }, uBaseY: { value: 0 }, uHeight: { value: HEIGHT * scale } };
  const holo = (c, k, base, mode) => new THREE.ShaderMaterial({
    uniforms: { ...U, uColor: { value: new THREE.Color(c) }, uIntensity: { value: k }, uBase: { value: base }, uMode: { value: mode } },
    vertexShader: VERT, fragmentShader: FRAG,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const glow = (c, opacity = 0.95) => new THREE.MeshBasicMaterial({
    color: c, toneMapped: false, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  });
  const shell = holo(color, intensity, 0.1, 0);
  const dense = holo(0x2f8cff, intensity * 0.9, 0.32, 0);   // visor, back unit
  const lines = holo(color, intensity, 0, 2);
  const eyeM = glow(0xe6f8ff), irisM = glow(0x58c8ff, 0.8), amberM = glow(0xffa040), seamM = glow(color, 0.35);

  const add = (parent, geo, mat, { p, r, s, edges = true } = {}) => {
    const m = new THREE.Mesh(geo, mat);
    if (p) m.position.set(...p);
    if (r) m.rotation.set(...r);
    if (s !== undefined) (typeof s === 'number' ? m.scale.setScalar(s) : m.scale.set(...s));
    if (edges) m.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 28), lines));
    parent.add(m);
    return m;
  };
  const ring = (parent, R, tube, mat, opts) => add(parent, new THREE.TorusGeometry(R, tube, 8, 48), mat, { edges: false, ...opts });

  // ---------- head ----------
  const head = new THREE.Group(); head.position.y = 1.3; body.add(head);
  const skull = new THREE.Group(); skull.position.y = 0.12; head.add(skull);
  const SK = new THREE.Vector3(1, 1.05, 1.1);
  const helmet = new THREE.Group(); helmet.scale.copy(SK); skull.add(helmet);
  add(helmet, new THREE.SphereGeometry(0.17, 40, 28), shell);
  // visor: a front cap of a slightly larger sphere
  add(helmet, new THREE.SphereGeometry(0.176, 40, 16, Math.PI / 2 - 0.9, 1.8, 1.0, 0.85), dense);
  // crest along the top, and panel seams
  add(helmet, new THREE.TorusGeometry(0.172, 0.012, 8, 40, 2.2), shell, { r: [0, Math.PI / 2, Math.PI / 2 - 1.1] });
  ring(helmet, 0.171, 0.003, seamM, { p: [0, -0.035, 0], r: [Math.PI / 2, 0, 0] });
  [-1, 1].forEach((s) => ring(helmet, 0.15, 0.003, seamM, { p: [0.08 * s, 0, 0], r: [0, Math.PI / 2, 0] }));
  // eyes on the visor surface
  const VR = 0.176, Z = new THREE.Vector3(0, 0, 1);
  const eyes = [-1, 1].map((s) => {
    const a = 0.32 * s, th = 1.38;
    const u = new THREE.Vector3(Math.sin(a) * Math.sin(th), Math.cos(th), Math.cos(a) * Math.sin(th));
    const n = new THREE.Vector3(u.x / SK.x, u.y / SK.y, u.z / SK.z).normalize();
    const e = new THREE.Group();
    e.position.copy(u.multiplyScalar(VR).multiply(SK)).addScaledVector(n, 0.003);
    e.quaternion.setFromUnitVectors(Z, n);
    add(e, new THREE.CircleGeometry(0.024, 24), eyeM, { edges: false });
    add(e, new THREE.RingGeometry(0.029, 0.037, 32), irisM, { edges: false });
    skull.add(e);
    return e;
  });
  // ear lenses
  [-1, 1].forEach((s) => {
    add(skull, new THREE.CylinderGeometry(0.075, 0.08, 0.05, 32), shell, { p: [0.172 * s, -0.005, -0.01], r: [0, 0, Math.PI / 2] });
    ring(skull, 0.064, 0.007, shell, { p: [0.198 * s, -0.005, -0.01], r: [0, Math.PI / 2, 0] });
    ring(skull, 0.042, 0.004, irisM, { p: [0.199 * s, -0.005, -0.01], r: [0, Math.PI / 2, 0] });
    add(skull, new THREE.CircleGeometry(0.022, 20), eyeM, { p: [0.2 * s, -0.005, -0.01], r: [0, (Math.PI / 2) * s, 0], edges: false });
  });
  // antenna
  add(skull, new THREE.CylinderGeometry(0.006, 0.008, 0.12, 8), shell, { p: [-0.06, 0.2, -0.08], r: [-0.35, 0, 0.25] });
  const tip = add(skull, new THREE.SphereGeometry(0.018, 12, 8), amberM, { p: [-0.075, 0.26, -0.1], edges: false });

  // ---------- neck + torso ----------
  [[0.05, 1.205], [0.042, 1.235], [0.047, 1.265], [0.04, 1.295]].forEach(([r, y]) =>
    add(body, new THREE.CylinderGeometry(r, r, 0.026, 20), shell, { p: [0, y, 0] }));
  const torsoPts = [[0.11, 0.7], [0.13, 0.74], [0.15, 0.8], [0.18, 0.9], [0.205, 1.0], [0.215, 1.08], [0.2, 1.15], [0.16, 1.2], [0.08, 1.225], [0, 1.23]]
    .map(([x, y]) => new THREE.Vector2(x, y));
  add(body, new THREE.LatheGeometry(torsoPts, 40), shell, { s: [1, 1, 0.72] });
  // chest armour plate (front) + core
  const platePts = torsoPts.slice(2, 7).map((v) => new THREE.Vector2(v.x * 1.04, v.y));
  add(body, new THREE.LatheGeometry(platePts, 24, -1.0, 2.0), shell, { s: [1, 1, 0.72] });
  ring(body, 0.09, 0.006, shell, { p: [0, 1.2, 0], r: [Math.PI / 2, 0, 0], s: [1, 0.72, 1] });
  const core = new THREE.Group(); core.position.set(0, 0.98, 0.162); body.add(core);
  add(core, new THREE.CircleGeometry(0.026, 24), eyeM, { edges: false });
  ring(core, 0.045, 0.006, irisM);
  ring(core, 0.062, 0.003, seamM);
  // back unit
  add(body, new THREE.BoxGeometry(0.17, 0.22, 0.05), shell, { p: [0, 1.0, -0.17] });
  // abdomen segments, pelvis, light trail
  [[0.105, 0.69], [0.095, 0.655], [0.085, 0.62]].forEach(([r, y]) =>
    add(body, new THREE.CylinderGeometry(r, r * 0.95, 0.028, 24), shell, { p: [0, y, 0], s: [1, 1, 0.75] }));
  add(body, new THREE.SphereGeometry(0.1, 24, 12), shell, { p: [0, 0.56, 0], s: [1, 0.55, 0.75] });
  add(body, new THREE.ConeGeometry(0.09, 0.42, 24, 1, true), shell, { p: [0, 0.33, 0], r: [Math.PI, 0, 0], edges: false });

  // ---------- arms ----------
  const arm = (side) => {
    const pivot = new THREE.Group(); pivot.position.set(0.245 * side, 1.12, 0); body.add(pivot);
    add(pivot, new THREE.SphereGeometry(0.085, 28, 20), shell);
    add(pivot, new THREE.SphereGeometry(0.1, 28, 10, 0, Math.PI * 2, 0, 0.9), shell, { p: [0, 0.005, 0], r: [0, 0, -0.5 * side] });
    ring(pivot, 0.04, 0.006, amberM, { p: [0.084 * side, -0.01, 0], r: [0, Math.PI / 2, 0] });
    add(pivot, new THREE.CircleGeometry(0.02, 20), amberM, { p: [0.086 * side, -0.01, 0], r: [0, (Math.PI / 2) * side, 0], edges: false });
    add(pivot, new THREE.CylinderGeometry(0.058, 0.05, 0.2, 24), shell, { p: [0, -0.16, 0] });
    ring(pivot, 0.058, 0.008, shell, { p: [0, -0.07, 0], r: [Math.PI / 2, 0, 0] });
    ring(pivot, 0.053, 0.007, shell, { p: [0, -0.25, 0], r: [Math.PI / 2, 0, 0] });
    const elbow = new THREE.Group(); elbow.position.y = -0.3; pivot.add(elbow);
    add(elbow, new THREE.SphereGeometry(0.054, 20, 14), shell);
    [-1, 1].forEach((k) => ring(elbow, 0.042, 0.006, irisM, { p: [0.036 * k, 0, 0], r: [0, Math.PI / 2, 0] }));
    add(elbow, new THREE.CylinderGeometry(0.062, 0.044, 0.2, 24), shell, { p: [0, -0.13, 0] });
    ring(elbow, 0.047, 0.007, shell, { p: [0, -0.235, 0], r: [Math.PI / 2, 0, 0] });
    // hand: palm faces the body, four two-segment fingers + thumb
    const hand = new THREE.Group(); hand.position.y = -0.255; elbow.add(hand);
    add(hand, new THREE.BoxGeometry(0.028, 0.075, 0.066), shell, { p: [0, -0.035, 0] });
    const fingers = [-0.024, -0.008, 0.008, 0.024].map((z) => {
      const f = new THREE.Group(); f.position.set(0, -0.072, z); hand.add(f);
      add(f, new THREE.CapsuleGeometry(0.0095, 0.026, 4, 8), shell, { p: [0, -0.018, 0], edges: false });
      const k = new THREE.Group(); k.position.y = -0.038; f.add(k);
      add(k, new THREE.CapsuleGeometry(0.0085, 0.02, 4, 8), shell, { p: [0, -0.015, 0], edges: false });
      return { f, k };
    });
    const thumb = new THREE.Group(); thumb.position.set(-0.012 * side, -0.03, 0.034); thumb.rotation.set(0.6, 0, -0.5 * side); hand.add(thumb);
    add(thumb, new THREE.CapsuleGeometry(0.01, 0.03, 4, 8), shell, { p: [0, -0.02, 0], edges: false });
    const curl = (c) => fingers.forEach(({ f, k }, i) => { f.rotation.z = -side * c * (0.9 + i * 0.05); k.rotation.z = -side * c * 1.2; });
    return { side, pivot, elbow, hand, curl };
  };
  const armL = arm(-1), armR = arm(1);
  const POSE = pose === 'dealer'
    ? { sx: -0.35, sz: 0.1, el: -1.35, wr: 0.15, curl: 0.35 }   // hands forward over the felt
    : { sx: -0.12, sz: 0.12, el: -0.35, wr: 0, curl: 0.5 };      // relaxed
  const setArm = (a, sx, el, wr, curl) => {
    a.pivot.rotation.set(sx, 0, POSE.sz * a.side);
    a.elbow.rotation.x = el; a.hand.rotation.x = wr; a.curl(curl);
  };

  // ---------- projector base, beam, particles ----------
  let beam = null, spinner = null, particles = null;
  const P = 40;
  if (withBase) {
    const metal = new THREE.MeshStandardMaterial({ color: 0x1a2230, metalness: 0.7, roughness: 0.35 });
    add(group, new THREE.CylinderGeometry(0.3, 0.34, 0.06, 48), metal, { p: [0, 0.03, 0], edges: false });
    ring(group, 0.29, 0.008, eyeM, { p: [0, 0.062, 0], r: [Math.PI / 2, 0, 0] });
    add(group, new THREE.CircleGeometry(0.16, 40), glow(color, 0.45), { p: [0, 0.063, 0], r: [-Math.PI / 2, 0, 0], edges: false });
    spinner = new THREE.Group(); spinner.position.y = 0.066; group.add(spinner);
    for (let i = 0; i < 3; i++) {
      add(spinner, new THREE.TorusGeometry(0.22, 0.006, 6, 24, 1.5), i ? irisM : amberM, { r: [Math.PI / 2, 0, (i * Math.PI * 2) / 3], edges: false });
    }
    beam = add(group, new THREE.CylinderGeometry(0.14, 0.3, 1.1, 40, 1, true), holo(color, intensity, 0, 1), { p: [0, 0.6, 0], edges: false });
    const pos = new Float32Array(P * 3);
    for (let i = 0; i < P; i++) { pos[i * 3 + 1] = Math.random() * 1.1; }
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    particles = new THREE.Points(pg, new THREE.PointsMaterial({ color, size: 0.02, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    particles.userData.seed = Array.from({ length: P }, () => [Math.random() * Math.PI * 2, Math.random(), 0.15 + Math.random() * 0.25]);
    group.add(particles);
  }

  // hologram card thrown by the dealing gesture
  const card = add(group, new THREE.PlaneGeometry(0.07, 0.1), glow(0xbff0ff, 0), { edges: false });
  card.add(new THREE.LineSegments(new THREE.EdgesGeometry(card.geometry), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })));
  card.visible = false;

  const light = new THREE.PointLight(color, 1.2, 3); light.position.set(0, 1.0, 0.3); group.add(light);
  group.scale.setScalar(scale);

  // ---------- animation ----------
  const still = reducedMotion();
  const lookTarget = new THREE.Vector3(), tmp = new THREE.Vector3(), tmpS = new THREE.Vector3();
  const cardFrom = new THREE.Vector3(), cardTo = new THREE.Vector3();
  let hasLook = false, gestureT = -1, cardT = -1, glitchT = 0;
  const GESTURE = 0.6, CARD = 0.55;
  setArm(armL, POSE.sx, POSE.el, POSE.wr, POSE.curl);
  setArm(armR, POSE.sx, POSE.el, POSE.wr, POSE.curl);

  const launchCard = () => {
    armR.hand.getWorldPosition(tmp); group.worldToLocal(cardFrom.copy(tmp));
    cardTo.set(cardFrom.x * 0.3, Math.max(0.8, cardFrom.y - 0.05), cardFrom.z + 0.55);
    card.position.copy(cardFrom); card.visible = true; cardT = 0;
  };

  return {
    group,
    lookAt(v) { lookTarget.copy(v); hasLook = true; },
    gesture(name = 'deal') { if (name === 'deal' && gestureT < 0) gestureT = 0; },
    update(dt, t) {
      U.uTime.value = t;
      group.getWorldPosition(tmp); group.getWorldScale(tmpS);
      U.uBaseY.value = tmp.y; U.uHeight.value = HEIGHT * tmpS.y;

      // hover + breathing
      body.position.y = still ? 0.05 : 0.05 + Math.sin(t * 1.6) * 0.025;
      core.scale.setScalar(1 + Math.sin(t * 3) * 0.06);
      tip.scale.setScalar(0.85 + Math.sin(t * 4) * 0.15);
      const blink = (t % 4.3) < 0.12 ? 0.1 : 1;
      eyes.forEach((e) => (e.scale.y = blink));

      // head follows its target, otherwise a gentle idle look-around
      if (hasLook) {
        group.worldToLocal(tmp.copy(lookTarget));
        const yaw = Math.atan2(tmp.x, tmp.z), pitch = -Math.atan2(tmp.y - 1.45, Math.hypot(tmp.x, tmp.z));
        const k = Math.min(1, dt * 4);
        head.rotation.y += (THREE.MathUtils.clamp(yaw, -0.8, 0.8) - head.rotation.y) * k;
        head.rotation.x += (THREE.MathUtils.clamp(pitch, -0.35, 0.35) - head.rotation.x) * k;
      } else if (!still) head.rotation.y = Math.sin(t * 0.4) * 0.35;

      // arms: idle sway, or the dealing swing of the right arm
      const sway = still ? 0 : Math.sin(t * 1.2) * 0.04;
      setArm(armL, POSE.sx + sway, POSE.el, POSE.wr, POSE.curl);
      if (gestureT >= 0) {
        gestureT += dt;
        const s = Math.sin(Math.min(1, gestureT / GESTURE) * Math.PI);
        setArm(armR, POSE.sx - 0.55 * s, POSE.el + 0.75 * s, POSE.wr - 0.5 * s, POSE.curl * (1 - s));
        if (cardT < 0 && gestureT > GESTURE * 0.45) launchCard();
        if (gestureT > GESTURE) gestureT = -1;
      } else setArm(armR, POSE.sx - sway, POSE.el, POSE.wr, POSE.curl);

      // the thrown card glides to the felt and fades
      if (cardT >= 0) {
        cardT += dt;
        const k = Math.min(1, cardT / CARD);
        card.position.lerpVectors(cardFrom, cardTo, k); card.position.y += Math.sin(k * Math.PI) * 0.08;
        card.rotation.set(-Math.PI / 2 + (1 - k) * 0.6, k * 2.5, 0);
        const o = k < 0.7 ? 0.9 : 0.9 * (1 - (k - 0.7) / 0.3);
        card.material.opacity = o; card.children[0].material.opacity = o;
        if (k >= 1) { card.visible = false; cardT = -1; }
      }

      // projector: spinning ring + rising particles
      if (spinner && !still) spinner.rotation.y = t * 0.8;
      if (particles && !still) {
        const a = particles.geometry.attributes.position;
        particles.userData.seed.forEach(([ang, , sp], i) => {
          let y = a.getY(i) + dt * sp;
          if (y > 1.1) y = 0.07;
          const r = 0.28 * (1 - y / 1.1) + 0.04;
          a.setXYZ(i, Math.cos(ang + t * 0.3) * r, y, Math.sin(ang + t * 0.3) * r);
        });
        a.needsUpdate = true;
      }

      // rare, subtle glitch (no strobing; off with reduced motion)
      let flicker = 1;
      if (!still) {
        glitchT -= dt;
        if (glitchT < -6 - Math.random() * 6) glitchT = 0.18;
        flicker = glitchT > 0 ? 0.7 : 0.94 + Math.sin(t * 2.1) * 0.06;
        body.position.x = glitchT > 0 ? Math.sin(t * 60) * 0.012 : 0;
      }
      U.uFlicker.value = flicker;
      light.intensity = 1.2 * flicker;
      if (beam) beam.rotation.y = t * 0.3;
    },
    dispose() {
      group.removeFromParent();
      const mats = new Set();
      group.traverse((o) => {
        o.geometry?.dispose();
        [].concat(o.material || []).forEach((m) => mats.add(m));
      });
      mats.forEach((m) => m.dispose());
    },
  };
}
