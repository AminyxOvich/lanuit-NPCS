// OWNER: Person 4 (MCP) + Person 5. The bridge between the browser game and the MCP server.
//   POST /api/state  <- the game posts its snapshot (gameStore.js does this automatically)
//   GET  /api/state  -> latest snapshot (?session=<id> for a specific one)
// In-memory only (no database, by design). Used by vite.config.js (dev) and server/index.mjs (prod).

const sessions = new Map(); // sessionId -> snapshot
let latest = null;
const MAX_BODY = 32_000;

function send(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}

/** Connect-style middleware. Returns true if it handled the request. */
export async function handleStateRequest(req, res) {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname !== '/api/state') return false;

  if (req.method === 'GET') {
    const id = url.searchParams.get('session');
    const snap = id ? sessions.get(id) : (latest && sessions.get(latest));
    send(res, snap ? 200 : 404, snap || { error: 'No player connected yet. Open the game in a browser.' });
    return true;
  }
  if (req.method === 'POST') {
    let raw = '';
    for await (const chunk of req) {
      raw += chunk;
      if (raw.length > MAX_BODY) { send(res, 413, { error: 'Too large' }); return true; }
    }
    try {
      const snap = JSON.parse(raw);
      if (!snap || typeof snap.sessionId !== 'string') throw new Error('missing sessionId');
      snap.updatedAt = new Date().toISOString();
      sessions.set(snap.sessionId, snap);
      latest = snap.sessionId;
      send(res, 200, { saved: true });
    } catch (err) { send(res, 400, { error: String(err.message || err) }); }
    return true;
  }
  send(res, 405, { error: 'Method not allowed' });
  return true;
}

/** Vite plugin: mounts the bridge on the dev server so `npm run dev` is all you need. */
export function stateBridgePlugin() {
  const mw = (req, res, next) => handleStateRequest(req, res).then((done) => done || next()).catch(next);
  return {
    name: 'museum-state-bridge',
    configureServer(server) { server.middlewares.use(mw); },
    configurePreviewServer(server) { server.middlewares.use(mw); },
  };
}
