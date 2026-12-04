// Four era skins for the casino. Each one restyles the 3D room (lights, materials,
// props) and the 2D game UI (CSS variables set on the overlay root).

export const ERAS = {
  1: {
    id: 1,
    deck: 'simple', // card sprite sheet in public/assets/casino/cards/ (Oxygen3D, CC-BY 4.0)
    years: '2006–2015',
    name: 'Velvet Vegas',
    tagline: 'Mechanical reels, green felt and the first mobile slots.',
    room: {
      background: 0x1a0608,
      fog: 0x1a0608,
      floorA: '#5a0d16', floorB: '#3a0810', floorPattern: 'carpet',
      wall: 0x3b0b12, trim: 0xd4a640, felt: 0x0d5c2e,
      ambient: 0xffd9a0, ambientIntensity: 0.55,
      key: 0xffc875, keyIntensity: 60,
      accent: 0xffb347, neon: '#ffcc55',
      cabinet: 0x8c1d26, screenGlow: 0xffe2a0,
      props: 'chandeliers',
    },
    ui: {
      '--c-bg': '#1b0709', '--c-panel': '#2b0d10', '--c-panel-2': '#3d1418',
      '--c-text': '#fbecd2', '--c-muted': '#c9a98a', '--c-accent': '#e7b74c',
      '--c-accent-2': '#c0392b', '--c-felt': '#0d5c2e', '--c-good': '#8fd16a', '--c-bad': '#ff6b5b',
      '--radius': '6px', '--font-display': '"Georgia", "Times New Roman", serif',
      '--font-body': '"Trebuchet MS", system-ui, sans-serif',
      '--glow': '0 0 0 2px #e7b74c, 0 8px 30px rgba(0,0,0,.6)',
      '--card-back': 'repeating-linear-gradient(45deg,#8c1d26 0 6px,#6a121a 6px 12px)',
    },
  },
  2: {
    id: 2,
    deck: 'anime', // card sprite sheet in public/assets/casino/cards/ (Oxygen3D, CC-BY 4.0)
    years: '2016–2025',
    name: 'Neon Mobile',
    tagline: 'Swipe-to-spin, live dealers on your phone, Megaways madness.',
    room: {
      background: 0x0d0620,
      fog: 0x0d0620,
      floorA: '#1b0f3b', floorB: '#120a2a', floorPattern: 'grid',
      wall: 0x170c34, trim: 0xff3fa4, felt: 0x3a1c7a,
      ambient: 0xb59cff, ambientIntensity: 0.45,
      key: 0xff5ec4, keyIntensity: 55,
      accent: 0x37e2ff, neon: '#ff4fc3',
      cabinet: 0x22104a, screenGlow: 0x8fe9ff,
      props: 'neonTubes',
    },
    ui: {
      '--c-bg': '#0e0722', '--c-panel': '#1a0f3d', '--c-panel-2': '#25165a',
      '--c-text': '#f4efff', '--c-muted': '#a99bd6', '--c-accent': '#ff4fc3',
      '--c-accent-2': '#37e2ff', '--c-felt': '#3a1c7a', '--c-good': '#41f0a0', '--c-bad': '#ff5c7a',
      '--radius': '18px', '--font-display': '"Arial Rounded MT Bold", "Nunito", system-ui, sans-serif',
      '--font-body': 'system-ui, -apple-system, "Segoe UI", sans-serif',
      '--glow': '0 0 24px rgba(255,79,195,.55), 0 0 2px #ff4fc3',
      '--card-back': 'linear-gradient(135deg,#ff4fc3,#7b5cff 60%,#37e2ff)',
    },
  },
  3: {
    id: 3,
    deck: 'cyberpunk', // card sprite sheet in public/assets/casino/cards/ (Oxygen3D, CC-BY 4.0)
    years: '2026–2035',
    name: 'Holo Lounge',
    tagline: 'Mixed-reality tables, holographic chips and AI dealers.',
    room: {
      background: 0x01121a,
      fog: 0x01121a,
      floorA: '#02242f', floorB: '#011820', floorPattern: 'hex',
      wall: 0x022331, trim: 0x3df5ff, felt: 0x05384a,
      ambient: 0x9ff6ff, ambientIntensity: 0.4,
      key: 0x3df5ff, keyIntensity: 50,
      accent: 0x3df5ff, neon: '#3df5ff',
      cabinet: 0x0a3442, screenGlow: 0x9ff6ff,
      props: 'holoRings',
    },
    ui: {
      '--c-bg': 'rgba(1,18,26,.92)', '--c-panel': 'rgba(4,40,54,.75)', '--c-panel-2': 'rgba(8,64,84,.75)',
      '--c-text': '#dffcff', '--c-muted': '#7fc6d2', '--c-accent': '#3df5ff',
      '--c-accent-2': '#ffd166', '--c-felt': '#05384a', '--c-good': '#7dffb2', '--c-bad': '#ff7b9c',
      '--radius': '2px', '--font-display': '"Orbitron", "Eurostile", "Bank Gothic", "Segoe UI", sans-serif',
      '--font-body': '"Segoe UI", system-ui, sans-serif',
      '--glow': '0 0 0 1px #3df5ff, 0 0 30px rgba(61,245,255,.35)',
      '--card-back': 'repeating-linear-gradient(0deg,rgba(61,245,255,.25) 0 2px,transparent 2px 6px),#032a36',
    },
  },
  4: {
    id: 4,
    deck: 'fantasy', // card sprite sheet in public/assets/casino/cards/ (Oxygen3D, CC-BY 4.0)
    years: '2036–2046',
    name: 'Quantum Garden',
    tagline: 'Bioluminescent tables where every spin is a quantum coin-flip. (Scenario)',
    room: {
      background: 0x050a06,
      fog: 0x050a06,
      floorA: '#0b1a10', floorB: '#06100a', floorPattern: 'organic',
      wall: 0x0a160d, trim: 0x9dff6a, felt: 0x13301c,
      ambient: 0xc4ffd0, ambientIntensity: 0.35,
      key: 0xb06cff, keyIntensity: 55,
      accent: 0x9dff6a, neon: '#b06cff',
      cabinet: 0x14281a, screenGlow: 0xd7b5ff,
      props: 'spores',
    },
    ui: {
      '--c-bg': 'rgba(5,10,6,.94)', '--c-panel': 'rgba(16,34,20,.85)', '--c-panel-2': 'rgba(34,20,52,.85)',
      '--c-text': '#eaffef', '--c-muted': '#93b89c', '--c-accent': '#9dff6a',
      '--c-accent-2': '#b06cff', '--c-felt': '#13301c', '--c-good': '#9dff6a', '--c-bad': '#ff7ad9',
      '--radius': '28px 6px 28px 6px', '--font-display': '"Futura", "Century Gothic", "Segoe UI", sans-serif',
      '--font-body': '"Segoe UI", system-ui, sans-serif',
      '--glow': '0 0 30px rgba(157,255,106,.35), 0 0 60px rgba(176,108,255,.25)',
      '--card-back': 'radial-gradient(circle at 30% 30%,#b06cff,#13301c 60%),#050a06',
    },
  },
};

export const ERA_IDS = [1, 2, 3, 4];
export const getEra = (id) => ERAS[id] || ERAS[1];
