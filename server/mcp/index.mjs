#!/usr/bin/env node
// OWNER: Person 4 (feat/ai-mcp-matrix). Challenge "IA qu'à demander (MCP)".
// Stdio MCP server (JSON-RPC 2.0, no dependencies) that lets an AI assistant inspect
// and guide a live Museum 2046 visitor. Online HTTP transport is also exposed at /mcp
// via server/stateBridge.mjs.
//
// Tools:
//   get_player_location()
//   search_museum_information(query)
//   answer_museum_question(question)
//   suggest_next_discovery()
//   send_mascot_message(message, mood?, confirm?)
//   navigate_visitor(action, targetId, confirm?)
//
// Run:  npm run mcp        (game must be running: npm run dev)
// Test: npx @modelcontextprotocol/inspector node server/mcp/index.mjs
import { createInterface } from 'node:readline';
import { createMcpServer } from './core.mjs';

const BASE = process.env.MUSEUM_URL || 'http://127.0.0.1:5173';

async function getState() {
  try {
    const r = await fetch(`${BASE}/api/state`);
    if (r.ok) return await r.json();
  } catch {}
  return null;
}

async function enqueueCommand(sessionId, command) {
  try {
    const r = await fetch(`${BASE}/api/commands`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId, ...command }),
    });
    if (r.ok) return await r.json();
  } catch {}
  return { queued: false };
}

const mcp = createMcpServer({ getState, enqueueCommand });

createInterface({ input: process.stdin, crlfDelay: Infinity }).on('line', async (line) => {
  let msg;
  try {
    msg = JSON.parse(line);
  } catch {
    return;
  }
  const res = await mcp.handleJsonRpc(msg);
  if (res) process.stdout.write(JSON.stringify(res) + '\n');
});
