// OWNER: Person 4 (MCP) + Person 5. The bridge between the browser game and the MCP server.
//   POST /api/state     <- the game posts its snapshot (gameStore.js does this automatically)
//   GET  /api/state     -> latest snapshot (?session=<id> for a specific one)
//   POST /api/commands  <- an AI tool asks the game to DO something (two accepted shapes, see below)
//   GET  /api/commands  -> the game takes its pending commands (?session=<id>&types=a,b)
//   POST /mcp           -> online HTTP MCP JSON-RPC 2.0 transport
//   GET  /mcp           -> MCP server discovery & tool metadata
// In-memory only (no database, by design). Used by vite.config.js (dev) and server/index.mjs (prod).
//
// ONE command queue per session. POST accepts either shape:
//   { action, args, session }          (Person 5 / HTTP)
//   { sessionId, type, payload }       (Person 4 / MCP core)
// Each stored command carries both names: { id, action, type, args, payload, at }.
// Readers ask only for their own types, so they never steal each other's commands:
//   main.js  -> types=go_to_era,teleport_to_era,go_to_hub,open_exhibit
//   mascot   -> types=mascot_say,highlight_exhibit
// Commands are validated here (whitelist + argument checks) and again in the game, which also
// refuses anything that would skip progression (e.g. jumping to a locked era).
import { createMcpServer, MCP_TOOLS, sanitizeText } from './mcp/core.mjs';

const sessions = new Map(); // sessionId -> snapshot
const queues = new Map();   // sessionId -> [command]
let latest = null;
const MAX_BODY = 32_000;
const MAX_QUEUE = 20;
const ID = /^[a-z0-9-]{1,40}$/i;
const MOODS = ['neutral', 'happy', 'alert', 'sad'];
const clip = (v, n) => sanitizeText(v, n);

const eraArgs = (a) => { if (!ID.test(a?.eraId || '')) throw new Error('eraId is required, e.g. "2016-2025"'); return { eraId: a.eraId }; };

/** Allowed actions and how to validate their arguments. Returns a cleaned args object or throws. */
export const COMMANDS = Object.freeze({
  go_to_era: eraArgs,
  teleport_to_era: eraArgs, // Person 4's name for go_to_era
  go_to_hub: () => ({}),
  open_exhibit: (a) => { if (!ID.test(a?.exhibitId || '')) throw new Error('exhibitId is required, e.g. "higgs"'); return { exhibitId: a.exhibitId }; },
  mascot_say: (a) => {
    const text = clip(a?.text, 260);
    if (!text) throw new Error('text is required (max 260 characters)');
    return { text, mood: MOODS.includes(a?.mood) ? a.mood : 'neutral' };
  },
  highlight_exhibit: (a) => {
    if (!ID.test(a?.exhibitId || '')) throw new Error('exhibitId is required, e.g. "higgs"');
    const exhibitTitle = clip(a?.exhibitTitle, 120);
    if (!exhibitTitle) throw new Error('exhibitTitle is required');
    return { exhibitId: a.exhibitId, exhibitTitle, eraId: ID.test(a?.eraId || '') ? a.eraId : undefined, eraLabel: clip(a?.eraLabel, 40) || undefined };
  },
});

function send(res, status, body, extraHeaders = {}) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...extraHeaders,
  });
  res.end(JSON.stringify(body));
}

async function readJsonBody(req) {
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > MAX_BODY) { const err = new Error('Too large'); err.status = 413; throw err; }
  }
  return JSON.parse(raw || '{}');
}

function getLatestOrSession(id) {
  return id ? sessions.get(id) || null : (latest && sessions.get(latest)) || null;
}

/** Queue a command for a session (default: the latest connected player). Throws on invalid input. */
export function queueCommand({ action, args = {}, session } = {}) {
  const check = COMMANDS[action];
  if (!check) throw new Error(`Unknown action "${action}". Allowed: ${Object.keys(COMMANDS).join(', ')}`);
  const target = session || latest;
  if (!target || !sessions.has(target)) throw new Error('No player connected yet. Open the game in a browser.');
  const clean = check(args && typeof args === 'object' ? args : {});
  const cmd = { id: Math.random().toString(36).slice(2, 10), action, type: action, args: clean, payload: clean, at: new Date().toISOString() };
  const q = queues.get(target) || [];
  q.push(cmd);
  queues.set(target, q.slice(-MAX_QUEUE));
  return { queued: true, id: cmd.id, session: target, action, args: clean };
}

/** Accept both POST shapes (see header). */
function normalize(body = {}) {
  return { action: body.action ?? body.type, args: body.args ?? body.payload ?? {}, session: body.session ?? body.sessionId };
}

/** Never throws: what Person 4's MCP core expects ({ queued, id } | { queued: false, error }). */
function enqueueCommand(sessionId, { type, payload = {} } = {}) {
  try { return queueCommand({ action: type, args: payload, session: sessionId }); }
  catch (err) { return { queued: false, error: String(err.message || err) }; }
}

/** Take (and remove) the session's commands, optionally only some types. Others stay queued. */
function takeCommands(sessionId, types) {
  const q = queues.get(sessionId) || [];
  if (!types?.size) { queues.delete(sessionId); return q; }
  const taken = q.filter((c) => types.has(c.action));
  queues.set(sessionId, q.filter((c) => !types.has(c.action)));
  return taken;
}

const localMcp = createMcpServer({
  getState: async () => getLatestOrSession(null),
  enqueueCommand: async (sessionId, command) => enqueueCommand(sessionId, command),
});

const MCP_CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Accept',
};

/** Connect-style middleware. Returns true if it handled the request. */
export async function handleStateRequest(req, res) {
  const url = new URL(req.url, 'http://localhost');

  if (url.pathname === '/api/state') {
    if (req.method === 'GET') {
      const snap = getLatestOrSession(url.searchParams.get('session'));
      send(res, snap ? 200 : 404, snap || { error: 'No player connected yet. Open the game in a browser.' });
      return true;
    }
    if (req.method === 'POST') {
      try {
        const snap = await readJsonBody(req);
        if (!snap || typeof snap.sessionId !== 'string') throw new Error('missing sessionId');
        const cleanId = sanitizeText(snap.sessionId, 32);
        if (!cleanId) throw new Error('invalid sessionId');
        snap.sessionId = cleanId;
        snap.updatedAt = new Date().toISOString();
        sessions.set(cleanId, snap);
        latest = cleanId;
        send(res, 200, { saved: true, pendingCommands: queues.get(cleanId)?.length || 0 });
      } catch (err) {
        send(res, err.status || 400, { error: String(err.message || err) });
      }
      return true;
    }
    send(res, 405, { error: 'Method not allowed' });
    return true;
  }

  if (url.pathname === '/api/commands') {
    if (req.method === 'GET') {
      const id = url.searchParams.get('session') || latest || '';
      const typesRaw = url.searchParams.get('types');
      const types = typesRaw ? new Set(typesRaw.split(',').map((s) => s.trim()).filter(Boolean)) : null;
      send(res, 200, { commands: takeCommands(id, types) });
      return true;
    }
    if (req.method === 'POST') {
      try { send(res, 200, queueCommand(normalize(await readJsonBody(req)))); }
      catch (err) { send(res, err.status || 400, { queued: false, error: String(err.message || err) }); }
      return true;
    }
    send(res, 405, { error: 'Method not allowed' });
    return true;
  }

  if (url.pathname === '/mcp') {
    if (req.method === 'OPTIONS') { res.writeHead(204, MCP_CORS); res.end(); return true; }
    if (req.method === 'GET') {
      send(res, 200, {
        name: 'museum-2046',
        version: '0.2.0',
        transport: 'http-jsonrpc',
        tools: MCP_TOOLS.map((t) => ({ name: t.name, description: t.description })),
      }, MCP_CORS);
      return true;
    }
    if (req.method === 'POST') {
      try {
        const msg = await readJsonBody(req);
        const rpcRes = await localMcp.handleJsonRpc(msg);
        if (!rpcRes) { res.writeHead(202, MCP_CORS); res.end(); return true; }
        send(res, 200, rpcRes, MCP_CORS);
      } catch (err) {
        send(res, err.status || 400, { jsonrpc: '2.0', id: null, error: { code: -32700, message: String(err.message || err) } }, MCP_CORS);
      }
      return true;
    }
    send(res, 405, { error: 'Method not allowed' }, MCP_CORS);
    return true;
  }

  return false;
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
