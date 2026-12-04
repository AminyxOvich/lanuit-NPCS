# Asset & code credits

Add a row for **every** external model, texture, sound, font or code snippet **when you add it**, not at the end.

| Asset / code | Used in | Author | Source URL | Licence |
|---|---|---|---|---|
| three.js | whole app | three.js authors | https://github.com/mrdoob/three.js | MIT |
| Vite | build | Vite contributors | https://github.com/vitejs/vite | MIT |
| Casino 3D room, cards, reels, wheels | `src/features/casino/` | drawn in code (this project) | n/a | project |
| Casino sound effects | `src/features/casino/audio.js` | synthesized with Web Audio (this project) | n/a | project |
| Casino slot symbols | `src/features/casino/games/slotMath.js` | Unicode emoji, rendered by the player's system font | n/a | n/a |
| Playing cards: "GAME READY PLAYING CARD ASSET PACK" (4 decks, cut into sprite sheets `public/assets/casino/cards/*.webp`: simple = 2006-2015, anime = 2016-2025, cyberpunk = 2026-2035, fantasy = 2036-2046) | `src/features/casino/` (card games + cards on the 3D tables) | Oxygen3D | https://sketchfab.com/3d-models/game-ready-playing-card-asset-pack-892c388e0e3e494c959205ebb12e8d2d | CC-BY 4.0 |
| "Poker Table" model (`public/assets/models/casino_poker_table.glb`) | casino 3D room | Pieter Ferreira (Badboy17Aiden) | https://sketchfab.com/3d-models/poker-table-a48473a5ae7c437496a7aa388f8c458b | CC-BY 4.0 |
| Casino history facts (written in our own words) | `src/features/casino/facts.js` | CasinoWow | https://www.casinowow.com/history-of-casino-games-2020 | cited source |
| Era 3 wing (2026–2035): hall with the ECHO hologram and delivery drones, Quantum, Compute & Energy, Biotech & Health and Nanotech rooms; all props, panels and textures | `src/world/era3.js`, `src/world/era3Labs.js`, `src/world/era3Props.js` | drawn in code (this project) | n/a | project |
| Era 3 wall-panel facts (written in our own words, each panel names its source) | `src/world/era3.js` | IEA, Nobel Prize outreach, Google, IBM, Penn Medicine, Ghana News Agency, NeurIPS, arXiv, Google DeepMind, OpenAI | https://www.iea.org/reports/energy-and-ai · https://www.nobelprize.org/ · https://blog.google/technology/research/google-willow-quantum-chip/ · https://newsroom.ibm.com/2025-06-10-IBM-Sets-the-Course-to-Build-Worlds-First-Large-Scale,-Fault-Tolerant-Quantum-Computer-at-New-IBM-Quantum-Data-Center · https://penntoday.upenn.edu/news/penn-medicine-worlds-first-patient-treated-personalized-crispr-gene-editing-therapy-childrens-hospital | cited sources |
| Fancy Picture Frame 01 (model, 1k, packed to GLB) | world: gold frames (hub signs, exhibit plaques) | Poly Haven | https://polyhaven.com/a/fancy_picture_frame_01 | CC0 |
| Chandelier 01 (model, 1k, packed to GLB) | world: hub rotunda + classical galleries | Poly Haven | https://polyhaven.com/a/Chandelier_01 | CC0 |
| Marble Bust 01 (model, 1k, packed to GLB) | world: hub pedestals | Poly Haven | https://polyhaven.com/a/marble_bust_01 | CC0 |
| Antique Ceramic Vase 01 (model, 1k, packed to GLB) | world: hub pedestals | Poly Haven | https://polyhaven.com/a/antique_ceramic_vase_01 | CC0 |
| Marble 01 (texture 1k: diff/nor_gl/rough) | world: columns, trims, pedestals | Poly Haven | https://polyhaven.com/a/marble_01 | CC0 |
| Marble Tiles (texture 1k: diff/nor_gl/rough) | world: hub + era 2 floors | Poly Haven | https://polyhaven.com/a/marble_tiles | CC0 |
| White Plaster 02 (texture 1k: diff/nor_gl/rough) | world: walls, dome, ceilings | Poly Haven | https://polyhaven.com/a/white_plaster_02 | CC0 |
| Herringbone Parquet (texture 1k: diff/nor_gl/rough) | world: era 1 floor | Poly Haven | https://polyhaven.com/a/herringbone_parquet | CC0 |
| Terrazzo Tiles (texture 1k: diff/nor_gl/rough) | world: SCENARIO era floors | Poly Haven | https://polyhaven.com/a/terrazzo_tiles | CC0 |
| Concrete Wall 008 (texture 1k: diff/nor_gl/rough) | world: SCENARIO era walls | Poly Haven | https://polyhaven.com/a/concrete_wall_008 | CC0 |
| Music: Satie, Gymnopédie No. 1, performed by Robin Alciatore (Musopen), MP3 transcode (`public/assets/audio/world/hub-gymnopedie1-alciatore.mp3`) | world: rotunda music | Robin Alciatore / Musopen | https://commons.wikimedia.org/wiki/File:Erik_Satie_-_gymnopedies_-_la_1_ere._lent_et_douloureux.ogg | Public domain |
| Music: Bach, Air, performed by the U.S. Air Force Band, Air Force Strings (`era1-bach-air-usaf-strings.mp3`) | world: era 1 music | United States Air Force Band | https://commons.wikimedia.org/wiki/File:Air_-_Air_Force_Strings_-_United_States_Air_Force_Band.mp3 | Public domain (US government work) |
| Music: Debussy, Clair de lune (Suite bergamasque), performed by Laurens Goedhart (2011), MP3 transcode (`era2-debussy-clair-de-lune.mp3`) | world: era 2 music | Laurens Goedhart | https://commons.wikimedia.org/wiki/File:Clair_de_lune_(Claude_Debussy)_Suite_bergamasque.ogg | Public domain (as tagged on Commons) |
| Music: Kevin MacLeod, "Infinite Perspective", MP3 re-encoded at 128 kbps (`era3-infinite-perspective-macleod.mp3`). Credit: "Infinite Perspective" Kevin MacLeod (incompetech.com), licensed under Creative Commons: By Attribution 4.0, http://creativecommons.org/licenses/by/4.0/ | world: era 3 music | Kevin MacLeod | https://incompetech.filmmusic.io/song/3915-infinite-perspective/ | CC BY 4.0 |
| Music: Kevin MacLeod, "Dreams Become Real", MP3 re-encoded at 112 kbps (`era4-dreams-become-real-macleod.mp3`). Credit: "Dreams Become Real" Kevin MacLeod (incompetech.com), licensed under Creative Commons: By Attribution 4.0, http://creativecommons.org/licenses/by/4.0/ | world: era 4 music (The Crossing) | Kevin MacLeod | https://incompetech.filmmusic.io/song/3678-dreams-become-real/ | CC BY 4.0 |
| Era 4 wing "The Crossing" (`src/world/era4.js`, `src/world/era4Pieces.js`): tokamak, digital-twin trial ring, lunar habitat, planets, memory core, film-reel wall, twin gates and all screens are drawn in code (no image or model files) | world: era 4 | Museum 2046 team | n/a | original |
| Photo: Comet 67P on 6 August 2014, NavCam (`public/assets/models/textures/comet/navcam-2014-08-06.jpg`, 1024 px) | world: era-1 Comet Room photo wall | ESA/Rosetta/NAVCAM | https://commons.wikimedia.org/wiki/File:Comet_67P_on_6_August_2014_NavCam.jpg | CC BY-SA 3.0 IGO |
| Photo: Comet 67P on 19 September 2014, NavCam mosaic (`public/assets/models/textures/comet/navcam-2014-09-19.jpg`, 1024 px) | world: era-1 Comet Room photo wall | ESA/Rosetta/NAVCAM | https://commons.wikimedia.org/wiki/File:Comet_67P_on_19_September_2014_NavCam_mosaic.jpg | CC BY-SA 3.0 IGO |
| Photo: Agilkia landing site, 6 November 2014, NavCam mosaic (`public/assets/models/textures/comet/navcam-agilkia-2014-11-06.jpg`, 1024 px) | world: era-1 Comet Room photo wall | ESA/Rosetta/NAVCAM | https://commons.wikimedia.org/wiki/File:ESA_Rosetta_NAVCAM_Agilkia_landing_site_on_comet_67P_20141106_mosaic.jpg | CC BY-SA 3.0 IGO |
| Photo: Comet 67P on 5 June 2015, NavCam (`public/assets/models/textures/comet/navcam-2015-06-05.jpg`, 1024 px) | world: era-1 Comet Room photo wall | ESA/Rosetta/NAVCAM | https://commons.wikimedia.org/wiki/File:Comet_67P_on_5_June_2015_%E2%80%93_NavCam.jpg | CC BY-SA 3.0 IGO |
| Rosetta spacecraft model (`public/assets/models/nasa_rosetta.glb`) | world: era-1 hall + Comet Room | NASA 3D Resources | https://github.com/nasa/NASA-3D-Resources/tree/master/3D%20Models/Rosetta | NASA: "free and without copyright" |
| Dawn spacecraft model (`nasa_dawn.glb`) | world: Comet Room | NASA 3D Resources | https://github.com/nasa/NASA-3D-Resources/tree/master/3D%20Models/Dawn | NASA: "free and without copyright" |
| Kepler space telescope model (`nasa_kepler.glb`, Kepler (A)) | world: Comet Room | NASA 3D Resources | https://github.com/nasa/NASA-3D-Resources/tree/master/3D%20Models/Kepler%20(A) | NASA: "free and without copyright" |
| Dark Rock (texture 1k: diff/nor_gl/rough) | world: comet nucleus | Poly Haven | https://polyhaven.com/a/dark_rock | CC0 |
| Draco decoder (`public/assets/models/draco/`, copied from three.js) | GLB decompression | Google Draco / three.js authors | https://github.com/google/draco | Apache-2.0 |
| Dawn / Kepler fact lines (our own words) | world: Comet Room | NASA | https://nssdc.gsfc.nasa.gov/nmc/spacecraft/display.action?id=2007-043A · https://www.jpl.nasa.gov/missions/kepler/ | cited source |
| Quantum Room fact lines (our own words) | world: era-2 Quantum Room | Nobel Prize outreach; Ren et al. 2017 | https://www.nobelprize.org/prizes/physics/2022/press-release/ · https://arxiv.org/abs/1707.00934 | cited source |
| Photo: Atlas detector CERN feb2007.jpg (`public/assets/models/textures/cern/atlas-2007.jpg`) | world: era-1 Particle Room | Sindre Skrede | https://commons.wikimedia.org/wiki/File:Atlas_detector_CERN_feb2007.jpg | Public domain |
| Photo: CERN LHC ATLAS Detector.jpg (`public/assets/models/textures/cern/atlas-cavern.jpg`) | world: era-1 Particle Room | SimonWaldherr | https://commons.wikimedia.org/wiki/File:CERN_LHC_ATLAS_Detector.jpg | CC BY-SA 4.0 |
| Photo: CERN LHC CMS 02.jpg (`public/assets/models/textures/cern/cms.jpg`) | world: era-1 Particle Room | SimonWaldherr | https://commons.wikimedia.org/wiki/File:CERN_LHC_CMS_02.jpg | CC BY-SA 4.0 |
| Photo: LHC, dipole.jpg (`public/assets/models/textures/cern/lhc-dipole.jpg`) | world: era-1 Particle Room | Christophe Delaere | https://commons.wikimedia.org/wiki/File:LHC,_dipole.jpg | CC BY 2.0 |
| Photo: CMS-PHO-EVENTS-2012-007-1.png (`public/assets/models/textures/cern/cms-higgs-event.png`) | world: era-1 Particle Room | CMS Collaboration; Mc Cauley, Thomas; Taylor, Lucas | https://commons.wikimedia.org/wiki/File:CMS-PHO-EVENTS-2012-007-1.png | CC BY 4.0 |
| Photo: Candidate Higgs Events in ATLAS and CMS.png (`public/assets/models/textures/cern/higgs-candidates.png`) | world: era-1 Particle Room | CERN for the ATLAS and CMS Collaborations | https://commons.wikimedia.org/wiki/File:Candidate_Higgs_Events_in_ATLAS_and_CMS.png | CC BY-SA 3.0 |
| Photo: LIGO Hanford aerial 05.jpg (`public/assets/models/textures/ligo/hanford.jpg`) | world: era-1 Listening Room | LIGO Laboratory | https://commons.wikimedia.org/wiki/File:LIGO_Hanford_aerial_05.jpg | Public domain |
| Photo: Aerial View Of LIGO Livingston 599x400.jpg (`public/assets/models/textures/ligo/livingston.jpg`) | world: era-1 Listening Room | Caltech/MIT/LIGO Laboratory | https://commons.wikimedia.org/wiki/File:Aerial_View_Of_LIGO_Livingston_599x400.jpg | Public domain |
| Photo: LLO Control Room.jpg (`public/assets/models/textures/ligo/llo-control.jpg`) | world: era-1 Listening Room | Amber Stuver | https://commons.wikimedia.org/wiki/File:LLO_Control_Room.jpg | CC BY-SA 4.0 |
| Photo: GW150914 Strain-diagrams whitebg.png (`public/assets/models/textures/ligo/gw150914.png`) | world: era-1 Listening Room | Caltech/MIT/LIGO Lab | https://commons.wikimedia.org/wiki/File:GW150914_Strain-diagrams_whitebg.png | CC0 |
| Photo: Simplified diagram of an Advanced LIGO detector.png (`public/assets/models/textures/ligo/aligo-diagram.png`) | world: era-1 Listening Room | Abbott, B. P. et al. | https://commons.wikimedia.org/wiki/File:Simplified_diagram_of_an_Advanced_LIGO_detector.png | CC BY 3.0 |
| Particle Room fact lines (our own words) | world: era-1 Particle Room | ATLAS / CERN / Nobel Prize outreach | https://atlas.cern/updates/news/happy-birthday-atlas · https://home.cern/atlas-completes-worlds-largest-jigsaw-puzzle/ · https://www.nobelprize.org/prizes/physics/2013/press-release/ | cited source |
| Listening Room fact lines (our own words) | world: era-1 Listening Room | LIGO / LIGO-Virgo paper / Nobel Prize outreach | https://www.ligo.caltech.edu/page/what-is-ligo · https://arxiv.org/abs/1602.03837 · https://www.ligo.caltech.edu/news/ligo20160211 · https://www.nobelprize.org/prizes/physics/2017/press-release/ | cited source |
| GW150914 chirp sonification (generated live with WebAudio from the published 35→250 Hz sweep) | world: era-1 Listening Room | this project | https://arxiv.org/abs/1602.03837 | project |
| Guide narration audio (`public/assets/audio/narration/*.mp3`), generated with Kokoro-82M, voice `bm_george`, from our own script (`src/world/narration.js`) | world: museum guide voice | hexgrad (Kokoro model and voices) | https://huggingface.co/hexgrad/Kokoro-82M | Apache-2.0 |
| kokoro-onnx (offline generation tool only, not shipped) | tools/narration/generate.py | thewh1teagle | https://github.com/thewh1teagle/kokoro-onnx | MIT |
| Comet Room fact texts (Rosetta / Philae / 67P), written in our own words | world: era-1 Comet Room panels | ESA | https://www.esa.int/Science_Exploration/Space_Science/Rosetta/Frequently_asked_questions · https://www.esa.int/Science_Exploration/Space_Science/Rosetta/Philae_s_extraordinary_comet_landing_relived · https://sci.esa.int/web/rosetta/-/47366-fact-sheet · https://sci.esa.int/web/rosetta/-/14615-comet-67p | cited source |

Current 3D props are procedural (generated in code). Exhibit facts link to their source institutions in `src/data/eras.json`.

Planned sources (check each licence before use):
- HTML5 Slot Machine: MIT. Keep its LICENSE notice in `src/features/casino/`.
- First Person Starter Kit / Bridge Horror House: MIT.
- Kenney: CC0. Quaternius: per-pack licence (QAL or CC0).
- The Grand Gallery: **no licence found**, so reference only; don't copy its code or assets.
| Milky Way night-sky photo (`public/assets/textures/era2/milky-way.webp`) | world: era 2016-2025 curved hall ceiling | unknown (supplied by the integration lead) | to confirm | **to confirm before release** |
