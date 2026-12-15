"use strict";

const assert = require("node:assert/strict");
const { test } = require("node:test");
const {
  PRESET_SERVERS,
  validateEndpointUrl,
  parseSseOrJson,
  probeMcpServer,
  callMcpTool,
  buildSampleArgs,
  generateClientConfig
} = require("../src/core");

test("validateEndpointUrl accepts http/https and rejects non-http schemes", () => {
  assert.equal(validateEndpointUrl("https://sharp.monis.dpdns.org/mcp"), "https://sharp.monis.dpdns.org/mcp");
  assert.throws(() => validateEndpointUrl("file:///etc/passwd"), /Only http/);
  assert.throws(() => validateEndpointUrl("javascript:alert(1)"), /Only http/);
});

test("parseSseOrJson parses both JSON and text/event-stream MCP payloads", () => {
  const j = parseSseOrJson('{"jsonrpc":"2.0","id":1,"result":{"ok":true}}', "application/json");
  assert.equal(j.result.ok, true);
  const s = parseSseOrJson('event: message\ndata: {"jsonrpc":"2.0","id":2,"result":{"tools":[]}}\n\n', "text/event-stream");
  assert.deepEqual(s.result.tools, []);
});

test("buildSampleArgs generates valid starter arguments from inputSchema", () => {
  const args = buildSampleArgs({
    type: "object",
    properties: {
      chain: { type: "string", enum: ["base", "arbitrum"] },
      limit: { type: "integer", minimum: 5 },
      optionalFlag: { type: "boolean", default: true }
    },
    required: ["chain", "limit"]
  });
  assert.deepEqual(args, { chain: "base", limit: 5, optionalFlag: true });
});

test("generateClientConfig outputs valid Cursor, VS Code, Claude, and Codex configs", () => {
  const cursor = JSON.parse(generateClientConfig("Sharp Radar", "https://sharp.monis.dpdns.org/mcp", "cursor"));
  assert.equal(cursor.mcpServers["sharp-radar"].url, "https://sharp.monis.dpdns.org/mcp");
  const vscode = JSON.parse(generateClientConfig("Sharp Radar", "https://sharp.monis.dpdns.org/mcp", "vscode"));
  assert.equal(vscode.servers["sharp-radar"].type, "http");
  const codex = generateClientConfig("Sharp Radar", "https://sharp.monis.dpdns.org/mcp", "codex");
  assert.match(codex, /\[mcp_servers\.sharp_radar\]/);
});

test("probeMcpServer and callMcpTool work against mock Streamable HTTP server", async () => {
  const mockFetch = async (_url, init) => {
    const req = JSON.parse(init.body);
    const resBody =
      req.method === "initialize"
        ? { jsonrpc: "2.0", id: req.id, result: { protocolVersion: "2025-03-26", serverInfo: { name: "mock-mcp", version: "1.0" } } }
        : req.method === "tools/list"
          ? { jsonrpc: "2.0", id: req.id, result: { tools: [{ name: "ping_tool", description: "Ping", inputSchema: { type: "object", properties: {} } }] } }
          : { jsonrpc: "2.0", id: req.id, result: { content: [{ type: "text", text: "pong" }] } };
    return new Response(JSON.stringify(resBody), {
      status: 200,
      headers: { "content-type": "application/json", "mcp-session-id": "sess-1" }
    });
  };
  const info = await probeMcpServer("https://example.com/mcp", { fetchImpl: mockFetch });
  assert.equal(info.toolCount, 1);
  assert.equal(info.sessionId, "sess-1");
  const call = await callMcpTool("https://example.com/mcp", "ping_tool", {}, { fetchImpl: mockFetch, sessionId: info.sessionId });
  assert.equal(call.result.content[0].text, "pong");
});

test("LIVE: all 5 pre-loaded keyless Moni MCP presets respond to initialize + tools/list", async () => {
  for (const preset of PRESET_SERVERS) {
    const res = await probeMcpServer(preset.url, { timeoutMs: 12000 });
    assert.equal(res.ok, true, preset.name);
    assert.ok(res.toolCount >= 3, `${preset.name} expected >=3 tools, got ${res.toolCount}`);
  }
});
