// OWNER: Person 4 (mascot). Chrono as a 3D hologram: an original hovering robot guide.
// Used in the museum hub (on the central plinth) and as the casino dealer.
//
//   const chrono = createHologram({ scale: 1, color: 0x4fe0ff });
//   scene.add(chrono.group);
//   each frame: chrono.update(dt, elapsedSeconds)
//   chrono.lookAt(worldVector3)   // turn the head toward something (e.g. the player's seat)
//   chrono.gesture('deal')        // right-arm dealing motion
//   chrono.dispose()
//
// Every call builds its own geometry and materials: the museum and the casino use
// different renderers, and the casino frees all materials of its scene when it closes.
// The model faces +Z. Flicker is slow and subtle, and off under prefers-reduced-motion.
import * as THREE from 'three';

const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

function holoMaterial(color, intensity) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(color) },
      uIntensity: { value: intensity },
      uFlicker: { value: 1 },
    },
    vertexShader: /* glsl */`
      varying vec3 vNormal; varying vec3 vView; varying vec3 vWorld;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        vNormal = normalize(mat3(modelMatrix) * normal);
        vView = normalize(cameraPosition - world.xyz);
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: /* glsl */`
      uniform float uTime; uniform vec3 uColor; uniform float uIntensity; uniform float uFlicker;
      varying vec3 vNormal; varying vec3 vView; varying vec3 vWorld;
      void main() {
        float fres = pow(1.0 - abs(dot(normalize(vNormal), normalize(vView))), 2.2);
        float scan = 0.65 + 0.35 * smoothstep(0.35, 0.5, abs(fract(vWorld.y * 28.0 - uTime * 0.9) - 0.5));
        float band = smoothstep(0.0, 0.04, abs(fract(vWorld.y * 0.6 - uTime * 0.25) - 0.5)) * 0.25 + 0.75;
        float a = (0.18 + fres * 0.95) * scan * band * uFlicker;
        gl_FragColor = vec4(uColor * uIntensity * (0.6 + fres), a);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

export function createHologram({ scale = 1, color = 0x4fe0ff, intensity = 1.6, withBase = true } = {}) {
  const group = new THREE.Group();
  group.name = 'chrono-hologram';
  const body = new THREE.Group();           // everything that hovers
  group.add(body);
  const mat = holoMaterial(color, intensity);
  const geos = [], mats = [mat];
  const mesh = (geo, m = mat) => { geos.push(geo); const o = new THREE.Mesh(geo, m); body.add(o); return o; };
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xe8ffff, toneMapped: false, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
  mats.push(glowMat);

  // --- head: rounded capsule head with a visor and two glowing eyes ---
  const head = new THREE.Group(); head.position.y = 1.32; body.add(head);
  const headMesh = mesh(new THREE.SphereGeometry(0.2, 24, 16)); headMesh.scale.set(1.15, 0.95, 1); body.remove(headMesh); head.add(headMesh);
  const visor = mesh(new THREE.TorusGeometry(0.17, 0.025, 8, 32, Math.PI)); body.remove(visor); head.add(visor);
  visor.position.set(0, 0.01, 0.09); visor.rotation.set(0, 0, Math.PI); visor.scale.set(1.15, 0.5, 1);
  const eyes = [-0.075, 0.075].map((x) => {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 8), glowMat); geos.push(e.geometry);
    e.position.set(x, 0.01, 0.19); e.scale.set(1, 0.6, 0.4); head.add(e); return e;
  });
  const antenna = mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.14, 6)); body.remove(antenna); head.add(antenna); antenna.position.y = 0.24;
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), glowMat); geos.push(tip.geometry); tip.position.y = 0.33; head.add(tip);

  // --- torso: tapered body ending in a light trail (no legs: it hovers) ---
  mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.08, 10)).position.y = 1.12;                    // neck
  const torso = mesh(new THREE.CylinderGeometry(0.2, 0.13, 0.46, 20)); torso.position.y = 0.86;
  const chest = mesh(new THREE.TorusGeometry(0.07, 0.012, 8, 24)); chest.position.set(0, 0.92, 0.17);
  const trail = mesh(new THREE.ConeGeometry(0.13, 0.5, 20, 1, true)); trail.position.y = 0.39; trail.rotation.x = Math.PI;

  // --- arms: shoulder pivots so we can gesture ---
  const arm = (side) => {
    const pivot = new THREE.Group(); pivot.position.set(0.25 * side, 1.04, 0); body.add(pivot);
    const shoulder = mesh(new THREE.SphereGeometry(0.06, 12, 8)); body.remove(shoulder); pivot.add(shoulder);
    const upper = mesh(new THREE.CapsuleGeometry(0.04, 0.22, 4, 10)); body.remove(upper); pivot.add(upper); upper.position.y = -0.17;
    const elbow = new THREE.Group(); elbow.position.y = -0.31; pivot.add(elbow);
    const fore = mesh(new THREE.CapsuleGeometry(0.035, 0.2, 4, 10)); body.remove(fore); elbow.add(fore); fore.position.y = -0.13;
    const hand = mesh(new THREE.SphereGeometry(0.05, 10, 8)); body.remove(hand); elbow.add(hand); hand.position.y = -0.28;
    pivot.rotation.z = 0.12 * side; elbow.rotation.x = -0.5;
    return { pivot, elbow };
  };
  const armL = arm(-1), armR = arm(1);

  // --- projector base: a disc + a soft light cone ---
  let cone = null;
  if (withBase) {
    const baseGeo = new THREE.CylinderGeometry(0.32, 0.36, 0.05, 32); geos.push(baseGeo);
    const baseMat = new THREE.MeshStandardMaterial({ color: 0x1a2230, metalness: 0.6, roughness: 0.4 }); mats.push(baseMat);
    const base = new THREE.Mesh(baseGeo, baseMat); base.position.y = 0.025; group.add(base);
    const ringGeo = new THREE.TorusGeometry(0.3, 0.012, 8, 48); geos.push(ringGeo);
    const ring = new THREE.Mesh(ringGeo, glowMat); ring.rotation.x = Math.PI / 2; ring.position.y = 0.055; group.add(ring);
    const coneGeo = new THREE.CylinderGeometry(0.16, 0.3, 1.0, 32, 1, true); geos.push(coneGeo);
    const coneMat = holoMaterial(color, 0.35); mats.push(coneMat);
    cone = new THREE.Mesh(coneGeo, coneMat); cone.position.y = 0.55; group.add(cone);
  }

  const light = new THREE.PointLight(color, 1.2, 3); light.position.y = 1.0; group.add(light);
  group.scale.setScalar(scale);

  // --- animation state ---
  const still = reducedMotion();
  const lookTarget = new THREE.Vector3();
  let hasLook = false, gestureT = -1, glitchT = 0;
  const tmp = new THREE.Vector3();

  return {
    group,
    lookAt(v) { lookTarget.copy(v); hasLook = true; },
    gesture(name = 'deal') { if (name === 'deal') gestureT = 0; },
    update(dt, t) {
      for (const m of mats) if (m.uniforms) m.uniforms.uTime.value = t;
      // hover + breathing
      body.position.y = still ? 0.05 : 0.05 + Math.sin(t * 1.6) * 0.03;
      chest.scale.setScalar(1 + Math.sin(t * 3) * 0.08);
      tip.scale.setScalar(0.85 + Math.sin(t * 4) * 0.15);
      // blink every few seconds
      const blink = (t % 4.3) < 0.12 ? 0.1 : 1;
      eyes.forEach((e) => (e.scale.y = 0.6 * blink));
      // head follows its target, otherwise a gentle idle look-around
      if (hasLook) {
        group.worldToLocal(tmp.copy(lookTarget));
        const yaw = Math.atan2(tmp.x, tmp.z), pitch = -Math.atan2(tmp.y - 1.4, Math.hypot(tmp.x, tmp.z));
        head.rotation.y += (THREE.MathUtils.clamp(yaw, -0.8, 0.8) - head.rotation.y) * Math.min(1, dt * 4);
        head.rotation.x += (THREE.MathUtils.clamp(pitch, -0.4, 0.4) - head.rotation.x) * Math.min(1, dt * 4);
      } else if (!still) head.rotation.y = Math.sin(t * 0.4) * 0.35;
      // idle arms, or a dealing swing of the right arm
      armL.pivot.rotation.x = still ? 0 : Math.sin(t * 1.2) * 0.05;
      if (gestureT >= 0) {
        gestureT += dt;
        const k = Math.sin(Math.min(1, gestureT / 0.45) * Math.PI);
        armR.pivot.rotation.x = -1.1 * k; armR.elbow.rotation.x = -0.5 + 0.4 * k;
        if (gestureT > 0.45) gestureT = -1;
      } else { armR.pivot.rotation.x = still ? 0 : Math.sin(t * 1.2 + 1) * 0.05; armR.elbow.rotation.x = -0.5; }
      // rare, subtle hologram glitch (no strobing; off with reduced motion)
      let flicker = 1;
      if (!still) {
        glitchT -= dt;
        if (glitchT < -6 - Math.random() * 6) glitchT = 0.18;
        flicker = glitchT > 0 ? 0.7 : 0.93 + Math.sin(t * 2.1) * 0.07;
        body.position.x = glitchT > 0 ? Math.sin(t * 60) * 0.015 : 0;
      }
      for (const m of mats) if (m.uniforms) m.uniforms.uFlicker.value = flicker;
      light.intensity = 1.2 * flicker;
      if (cone) cone.rotation.y = t * 0.3;
    },
    dispose() {
      group.removeFromParent();
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}
