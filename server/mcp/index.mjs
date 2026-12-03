#!/usr/bin/env node
// OWNER: Person 4 (feat/ai-mcp-matrix). Challenge "IA qu'à demander (MCP)".
// A stdio MCP server (JSON-RPC 2.0, no dependencies) that lets an AI assistant use the museum.
//
// Tools:
//   get_player_location()               where the player is (era, room, nearby exhibits, progress)
//   search_museum_information(query)    search exhibits (with sources)
//   answer_museum_question(question)    relevant exhibits + sources so the AI can answer (no invented facts)
//   suggest_next_discovery()            what to do next, based on live state
//
// Live state comes from the game's state bridge: GET {MUSEUM_URL}/api/state
// Run:  npm run mcp        (game must be running: npm run dev)
// Test: npx @modelcontextprotocol/inspector node server/mcp/index.mjs
import { createInterface } from 'node:readline';
import { readFile } from 'node:fs/promises';

const BASE = process.env.MUSEUM_URL || 'http://127.0.0.1:5173';
const load = async (f) => JSON.parse(await readFile(new URL(`../../src/data/${f}`, import.meta.url), 'utf8'));
const [eras, anomalies] = await Promise.all([load('eras.json'), load('anomalies.json')]);
const allExhibits = eras.flatMap((era) => era.exhibits.map((x) => ({ ...x, eraId: era.id, eraLabel: era.label, verified: !!x.historical })));

const tools = [
  { name: 'get_player_location', description: "Get the visitor's current location in Museum 2046 (era, room, nearby exhibits) and their progress.", inputSchema: { type: 'object', properties: {}, additionalProperties: false } },
  { name: 'search_museum_information', description: 'Search museum exhibits by keyword (person, invention, year, era, topic). Returns sourced entries; future-era entries are marked as scenarios.', inputSchema: { type: 'object', properties: { query: { type: 'string' } }, required: ['query'], additionalProperties: false } },
  { name: 'answer_museum_question', description: "Return the museum content most relevant to a visitor's question, with sources, so the assistant can answer from the museum's records only.", inputSchema: { type: 'object', properties: { question: { type: 'string' } }, required: ['question'], additionalProperties: false } },
  { name: 'suggest_next_discovery', description: 'Suggest what the visitor should explore or do next, based on their live progress.', inputSchema: { type: 'object', properties: {}, additionalProperties: false } },
];

async function getState() {
  try { const r = await fetch(`${BASE}/api/state`); if (r.ok) return await r.json(); } catch {}
  return null;
}

const terms = (s) => (String(s).toLowerCase().match(/[a-z0-9à-ü]{3,}/g) || []);
function search(q, limit = 5) {
  const t = terms(q);
  return allExhibits
    .map((x) => { const hay = `${x.title} ${x.short} ${x.description} ${x.year} ${x.category} ${x.eraLabel}`.toLowerCase(); return { x, s: t.filter((w) => hay.includes(w)).length }; })
    .filter((r) => r.s > 0).sort((a, b) => b.s - a.s).slice(0, limit)
    .map(({ x }) => ({ id: x.id, era: x.eraLabel, year: x.year, title: x.title, category: x.category, description: x.description, source: x.source || null, status: x.verified ? 'verified history' : 'SCENARIO (imagined future, not fact)' }));
}

async function callTool(name, args = {}) {
  const state = await getState();
  if (name === 'get_player_location') {
    if (!state) return { connected: false, message: 'No visitor is connected. Open the game in a browser first.' };
    const era = eras.find((e) => e.id === state.currentEra);
    return {
      connected: true, room: state.currentRoom, era: era?.label, eraTitle: era?.title,
      nearbyExhibits: (state.nearbyExhibits || []).map((id) => allExhibits.find((x) => x.id === id)?.title).filter(Boolean),
      coins: state.coins, xp: state.xp, unlockedEras: state.unlockedEras,
      exhibitsDiscovered: state.discoveredExhibits?.length || 0, anomaliesFound: state.discoveredAnomalies?.length || 0,
      updatedAt: state.updatedAt,
    };
  }
  if (name === 'search_museum_information') {
    if (!String(args.query || '').trim()) throw new Error('query is required');
    return { query: args.query, results: search(args.query) };
  }
  if (name === 'answer_museum_question') {
    if (!String(args.question || '').trim()) throw new Error('question is required');
    const results = search(args.question, 3);
    return { question: args.question, context: results, instructions: results.length ? 'Answer using only this context and cite the sources. Say clearly when an entry is a SCENARIO.' : 'The museum has no record about this. Say so; do not invent an answer.' };
  }
  if (name === 'suggest_next_discovery') {
    if (!state) return { suggestion: 'Open the game and enter the hub. The first portal (2006–2015) is on the north wall.' };
    const era = eras.find((e) => e.id === state.currentEra) || eras[0];
    if (state.currentRoom === 'hub') {
      const target = [...eras].reverse().find((e) => state.unlockedEras?.includes(e.id)) || eras[0];
      return { suggestion: `Enter the ${target.label} portal on the north wall of the hub. The casino is east, Info ou Intox is west.` };
    }
    const unseen = era.exhibits.find((x) => !state.discoveredExhibits?.includes(x.id));
    if (unseen) return { suggestion: `Read the exhibit “${unseen.title}” (${unseen.year}) in this gallery.`, exhibit: unseen.id };
    const anomaly = anomalies.find((a) => a.eraId === era.id && state.failedQuiz?.[era.id] && !state.discoveredAnomalies?.includes(a.id));
    if (anomaly) return { suggestion: `Something changed in this gallery. Hint: ${anomaly.hint}` };
    if (!state.quizPassed?.[era.id]) return { suggestion: 'Take the knowledge check at the far end of the gallery to unlock the next era.' };
    const next = eras[eras.indexOf(era) + 1];
    return next ? { suggestion: `Go back to the hub and enter ${next.label}.` } : { suggestion: 'You completed the museum! Try the Info ou Intox terminal in the hub.' };
  }
  throw new Error(`Unknown tool: ${name}`);
}

const reply = (id, result) => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, result }) + '\n');
const fail = (id, code, message) => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, error: { code, message } }) + '\n');

createInterface({ input: process.stdin, crlfDelay: Infinity }).on('line', async (line) => {
  let msg; try { msg = JSON.parse(line); } catch { return; }
  if (!('id' in msg) || msg.method?.startsWith('notifications/')) return;
  switch (msg.method) {
    case 'initialize': return reply(msg.id, { protocolVersion: msg.params?.protocolVersion || '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'museum-2046', version: '0.1.0' } });
    case 'ping': return reply(msg.id, {});
    case 'tools/list': return reply(msg.id, { tools });
    case 'tools/call':
      try {
        const result = await callTool(msg.params?.name, msg.params?.arguments);
        return reply(msg.id, { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }], structuredContent: result });
      } catch (err) { return reply(msg.id, { content: [{ type: 'text', text: err.message }], isError: true }); }
    default: return fail(msg.id, -32601, `Method not found: ${msg.method}`);
  }
});
