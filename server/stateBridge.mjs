// OWNER: Person 4 (MCP) + Person 5. The bridge between the browser game and the MCP server.
//   POST /api/state  <- the game posts its snapshot (gameStore.js does this automatically)
//   GET  /api/state  -> latest snapshot (?session=<id> for a specific one)
// In-memory only (no database, by design). Used by vite.config.js (dev) and server/index.mjs (prod).

//   POST /api/commands  <- an AI tool asks the game to DO something: { action, args, session? }
//   GET  /api/commands?session=<id>  -> the game takes its pending commands (the queue is emptied)
// Commands are validated here (whitelist + argument checks) and again in the game, which also
// refuses anything that would skip progression (e.g. jumping to a locked era).

const sessions = new Map(); // sessionId -> snapshot
const queues = new Map();   // sessionId -> [command]
let latest = null;
const MAX_BODY = 32_000;
const MAX_QUEUE = 10;
const ID = /^[a-z0-9-]{1,40}$/i;

/** Allowed actions and how to validate their arguments. Returns a cleaned args object or throws. */
export const COMMANDS = Object.freeze({
  go_to_era: (a) => { if (!ID.test(a?.eraId || '')) throw new Error('eraId is required, e.g. "2016-2025"'); return { eraId: a.eraId }; },
  go_to_hub: () => ({}),
  open_exhibit: (a) => { if (!ID.test(a?.exhibitId || '')) throw new Error('exhibitId is required, e.g. "higgs"'); return { exhibitId: a.exhibitId }; },
  mascot_say: (a) => {
    const text = String(a?.text || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 200);
    if (!text) throw new Error('text is required (max 200 characters)');
    return { text };
  },
});

function send(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}

async function readJson(req) {
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > MAX_BODY) { const e = new Error('Too large'); e.status = 413; throw e; }
  }
  return JSON.parse(raw);
}

/** Queue a command for a session (default: the latest connected player). Used by HTTP and by the MCP server. */
export function queueCommand({ action, args = {}, session } = {}) {
  const check = COMMANDS[action];
  if (!check) throw new Error(`Unknown action "${action}". Allowed: ${Object.keys(COMMANDS).join(', ')}`);
  const target = session || latest;
  if (!target || !sessions.has(target)) throw new Error('No player connected yet. Open the game in a browser.');
  const cmd = { id: Math.random().toString(36).slice(2, 10), action, args: check(args), at: new Date().toISOString() };
  const q = queues.get(target) || [];
  q.push(cmd);
  queues.set(target, q.slice(-MAX_QUEUE));
  return { queued: true, id: cmd.id, session: target, action, args: cmd.args };
}

async function handleCommands(req, res, url) {
  if (req.method === 'GET') {
    const id = url.searchParams.get('session') || '';
    const q = queues.get(id) || [];
    queues.delete(id);
    send(res, 200, { commands: q });
    return true;
  }
  if (req.method === 'POST') {
    try { send(res, 200, queueCommand(await readJson(req))); }
    catch (err) { send(res, err.status || 400, { error: String(err.message || err) }); }
    return true;
  }
  send(res, 405, { error: 'Method not allowed' });
  return true;
}

/** Connect-style middleware. Returns true if it handled the request. */
export async function handleStateRequest(req, res) {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/api/commands') return handleCommands(req, res, url);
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
