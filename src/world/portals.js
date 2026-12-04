// OWNER: Person 2 (world).
// "See-through" portals: an open door shows the room on the other side, live, and you walk through.
// How: a second camera, offset by the portal mapping, renders the destination into a texture
// (clipped at the destination doorway plane). The doorway surface samples that texture in screen
// space, so it lines up perfectly with what you would see. Falls back to an animated shimmer.
import * as THREE from 'three';

const VERT = /* glsl */`
varying vec2 vUv;
#include <common>
#include <logdepthbuf_pars_vertex>
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  #include <logdepthbuf_vertex>
}`;

const FRAG = /* glsl */`
uniform sampler2D tView;
uniform float uHasView, uTime, uOpen;
uniform vec2 uRes;
uniform vec3 uColor;
varying vec2 vUv;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; }
  return v;
}
// thin bright filaments where the noise crosses a level set (electric arcs)
float arcs(vec2 p, float t) {
  float n = fbm(p + vec2(0.0, t * 0.35)) + 0.35 * fbm(p * 2.3 - vec2(t * 0.6, 0.0));
  return pow(1.0 - abs(sin(n * 9.0 + t * 0.8)), 22.0);
}

void main() {
  vec2 uv = vUv;
  float t = uTime;
  vec2 p = uv * vec2(3.0, 5.5);
  // swirling liquid-light distortion
  float w1 = fbm(p + vec2(t * 0.25, -t * 0.4));
  float w2 = fbm(p * 1.7 - vec2(t * 0.3, t * 0.15));
  vec2 warp = (vec2(w1, w2) - 0.5) * 0.06;

  vec2 suv = gl_FragCoord.xy / uRes + warp * (0.6 + 0.4 * (1.0 - uOpen));
  vec3 view = texture2D(tView, suv).rgb;
  // chromatic split at the edges of the warp
  view.r = texture2D(tView, suv + warp * 0.35).r;
  view.b = texture2D(tView, suv - warp * 0.35).b;

  float edge = min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y));
  float rim = smoothstep(0.16, 0.0, edge);
  float a = arcs(p + warp * 20.0, t) + 0.8 * arcs(p * 1.6 + 3.1, t * 1.3);
  float crackle = arcs(uv * vec2(14.0, 22.0), t * 2.2) * rim;
  float flicker = 0.85 + 0.15 * sin(t * 13.0 + w1 * 6.0);

  vec3 energy = uColor * (0.2 + 0.6 * w1) + uColor * a * 2.0 + vec3(1.0) * a * 0.5;
  energy += uColor * rim * 1.8 * flicker + vec3(1.0) * crackle * 1.4;

  // see-through: destination tinted by the field; fallback is pure energy
  float clarity = uHasView * (0.65 + 0.25 * uOpen) * (1.0 - rim * 0.8);
  vec3 col = mix(energy * 0.9, view * mix(vec3(1.0), uColor * 1.4, 0.35) + energy * 0.35, clarity);
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** Doorway surface. `userData.portal` is filled by the caller; uniforms are driven by the museum. */
export function portalSurface(w, h, color) {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      tView: { value: null }, uHasView: { value: 0 }, uTime: { value: 0 }, uOpen: { value: 0 },
      uRes: { value: new THREE.Vector2(1, 1) }, uColor: { value: new THREE.Color(color) },
    },
    vertexShader: VERT, fragmentShader: FRAG,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.visible = false;
  return m;
}

/** Renders the far side of a portal into a texture. */
export function createPortalRenderer({ scale = 0.6 } = {}) {
  let rt = null;
  const vcam = new THREE.PerspectiveCamera();
  const size = new THREE.Vector2();
  const savedFog = new THREE.Color(), savedBg = new THREE.Color();
  return {
    get texture() { return rt?.texture || null; },
    size,
    /**
     * offset: Vector3 added to the main camera position; plane: THREE.Plane (keep side);
     * atmos: { fog:[color,near,far], bg }; hide: objects to hide during the pass.
     */
    render(renderer, scene, mainCam, { offset, plane, atmos, hide = [], show = [] }) {
      renderer.getDrawingBufferSize(size);
      const w = Math.max(2, Math.floor(size.x * scale)), h = Math.max(2, Math.floor(size.y * scale));
      if (!rt) rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 });
      else if (rt.width !== w || rt.height !== h) rt.setSize(w, h);
      vcam.copy(mainCam, false);
      vcam.position.add(offset);
      vcam.updateMatrixWorld(true);

      const prevTarget = renderer.getRenderTarget(), prevPlanes = renderer.clippingPlanes;
      const fog = scene.fog, bgIsColor = scene.background?.isColor;
      const fogNear = fog?.near, fogFar = fog?.far;
      if (fog) savedFog.copy(fog.color);
      if (bgIsColor) savedBg.copy(scene.background);
      const wasVisible = hide.map((o) => o.visible), wasShown = show.map((o) => o.visible);
      try {
        if (atmos && fog) { fog.color.set(atmos.fog[0]); fog.near = atmos.fog[1]; fog.far = atmos.fog[2]; }
        if (atmos && bgIsColor) scene.background.set(atmos.bg);
        show.forEach((o) => { o.visible = true; });
        hide.forEach((o) => { o.visible = false; });
        renderer.clippingPlanes = [plane];
        renderer.setRenderTarget(rt);
        renderer.clear();
        renderer.render(scene, vcam);
      } finally {
        renderer.setRenderTarget(prevTarget);
        renderer.clippingPlanes = prevPlanes;
        hide.forEach((o, i) => { o.visible = wasVisible[i]; });
        show.forEach((o, i) => { o.visible = wasShown[i]; });
        if (fog) { fog.color.copy(savedFog); fog.near = fogNear; fog.far = fogFar; }
        if (bgIsColor) scene.background.copy(savedBg);
      }
      return rt.texture;
    },
    isMainCamera(cam) { return cam !== vcam; },
  };
}
