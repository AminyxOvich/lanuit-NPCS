// OWNER: Person 4 (MCP) + Person 5. The bridge between the browser game and the MCP server.
//   POST /api/state     <- the game posts its snapshot (gameStore.js does this automatically)
//   GET  /api/state     -> latest snapshot (?session=<id> for a specific one)
//   POST /api/commands  <- MCP enqueues an action command for the active visitor
//   GET  /api/commands  -> browser polls pending commands (?session=<id>&types=...)
//   POST /mcp           -> online HTTP MCP JSON-RPC 2.0 transport
//   GET  /mcp           -> MCP server discovery & tool metadata
// In-memory only (no database, by design). Used by vite.config.js (dev) and server/index.mjs (prod).
import { randomUUID } from 'node:crypto';
import { createMcpServer, MCP_TOOLS, sanitizeText } from './mcp/core.mjs';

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
    if (raw.length > MAX_BODY) {
      const err = new Error('Too large');
      err.status = 413;
      throw err;
    }
  }
  return JSON.parse(raw || '{}');
}

function getLatestOrSession(id) {
  return id ? sessions.get(id) || null : (latest && sessions.get(latest)) || null;
}

function enqueueCommand(sessionId, { type, payload = {} }) {
  const targetSession = sessionId || latest;
  if (!targetSession || !sessions.has(targetSession)) {
    return { queued: false, error: 'No active player session' };
  }
  if (!ALLOWED_COMMANDS.has(type)) {
    throw new Error(`Unsupported command type "${type}"`);
  }
  const queue = commandQueues.get(targetSession) || [];
  const cmd = {
    id: randomUUID().slice(0, 8),
    type,
    payload: payload && typeof payload === 'object' ? payload : {},
    createdAt: new Date().toISOString(),
  };
  queue.push(cmd);
  while (queue.length > MAX_QUEUE) queue.shift();
  commandQueues.set(targetSession, queue);
  return { queued: true, id: cmd.id };
}

function popCommands(sessionId, typesFilter) {
  const targetSession = sessionId || latest;
  if (!targetSession) return [];
  const queue = commandQueues.get(targetSession);
  if (!queue?.length) return [];
  if (!typesFilter?.size) {
    commandQueues.set(targetSession, []);
    return queue;
  }
  const matched = [];
  const remaining = [];
  for (const cmd of queue) {
    if (typesFilter.has(cmd.type)) matched.push(cmd);
    else remaining.push(cmd);
  }
  commandQueues.set(targetSession, remaining);
  return matched;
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
        const pendingCount = commandQueues.get(cleanId)?.length || 0;
        send(res, 200, { saved: true, pendingCommands: pendingCount });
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
      const typesRaw = url.searchParams.get('types');
      const types = typesRaw ? new Set(typesRaw.split(',').map((s) => s.trim()).filter(Boolean)) : null;
      const commands = popCommands(url.searchParams.get('session'), types);
      send(res, 200, { commands });
      return true;
    }
    if (req.method === 'POST') {
      try {
        const body = await readJsonBody(req);
        const result = enqueueCommand(body.sessionId, { type: body.type, payload: body.payload });
        send(res, result.queued ? 200 : 404, result);
      } catch (err) {
        send(res, err.status || 400, { error: String(err.message || err) });
      }
      return true;
    }
    send(res, 405, { error: 'Method not allowed' });
    return true;
  }

  if (url.pathname === '/mcp') {
    if (req.method === 'OPTIONS') {
      res.writeHead(204, MCP_CORS);
      res.end();
      return true;
    }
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
        if (!rpcRes) {
          res.writeHead(202, MCP_CORS);
          res.end();
          return true;
        }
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
