"use strict";

const assert = require("node:assert/strict");
const { test } = require("node:test");
const {
  PRESET_SERVERS,
  CLOUD_WATCH_BASE_URL,
  CLOUD_WATCH_PRO_URL,
  validateEndpointUrl,
  validateProApiKey,
  parseSseOrJson,
  probeMcpServer,
  callMcpTool,
  buildSampleArgs,
  generateClientConfig,
  runCloudEdgeCheck,
  listCloudMonitors,
  createCloudMonitor,
  deleteCloudMonitor
} = require("../src/core");
const { renderWebviewHtml } = require("../src/webview");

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

test("Cloud Watch helpers validate keys/URLs and perform Free Edge Check + Pro monitor CRUD", async () => {
  assert.equal(CLOUD_WATCH_BASE_URL, "https://monitor.monis.dpdns.org");
  assert.equal(CLOUD_WATCH_PRO_URL, "https://monitor.monis.dpdns.org/#pro");

  assert.equal(validateProApiKey("  mcpw_validkey12345678  "), "mcpw_validkey12345678");
  assert.throws(() => validateProApiKey("sk_wrong_prefix"), /mcpw_/);
  await assert.rejects(() => runCloudEdgeCheck("http://localhost:8080/mcp"), /https:\/\//);

  const calls = [];
  const mockFetch = async (url, init = {}) => {
    calls.push({ url: String(url), method: init.method, headers: init.headers, body: init.body });
    if (String(url).includes("/api/check?")) {
      return new Response(
        JSON.stringify({
          ok: true,
          serverName: "edge-mcp",
          protocolVersion: "2025-03-26",
          latencyMs: 92,
          toolCount: 4,
          schemaHash: "a".repeat(64)
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    }
    if (init.method === "GET" && String(url).endsWith("/api/monitors")) {
      return new Response(
        JSON.stringify({
          ok: true,
          plan: "30d",
          expiresAt: "2027-01-14T00:00:00.000Z",
          maxMonitors: 15,
          monitorCount: 1,
          monitors: [{ id: "mon_1", name: "Edge MCP", url: "https://edge.example.com/mcp", lastStatus: "up", lastLatencyMs: 92 }]
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    }
    if (init.method === "POST" && String(url).endsWith("/api/monitors")) {
      return new Response(
        JSON.stringify({ ok: true, monitor: { id: "mon_2", name: "New MCP", url: "https://new.example.com/mcp" } }),
        { status: 201, headers: { "content-type": "application/json" } }
      );
    }
    if (init.method === "DELETE" && String(url).endsWith("/api/monitors/mon_2")) {
      return new Response(JSON.stringify({ ok: true, deleted: "mon_2" }), {
        status: 200,
        headers: { "content-type": "application/json" }
      });
    }
    return new Response(JSON.stringify({ ok: false, error: { message: "not found" } }), { status: 404 });
  };

  const edge = await runCloudEdgeCheck("https://sharp.monis.dpdns.org/mcp", { fetchImpl: mockFetch });
  assert.equal(edge.ok, true);
  assert.equal(edge.schemaHash, "a".repeat(64));
  assert.match(calls[0].url, /\/api\/check\?url=https%3A%2F%2Fsharp\.monis\.dpdns\.org%2Fmcp$/);

  const key = "mcpw_validkey12345678";
  const listed = await listCloudMonitors(key, { fetchImpl: mockFetch });
  assert.equal(listed.monitorCount, 1);
  assert.equal(calls[1].headers.authorization, `Bearer ${key}`);

  const created = await createCloudMonitor(
    key,
    { name: "New MCP", url: "https://new.example.com/mcp", webhookUrl: "https://hooks.slack.com/services/a/b/c", latencyThresholdMs: 2500 },
    { fetchImpl: mockFetch }
  );
  assert.equal(created.monitor.id, "mon_2");

  const deleted = await deleteCloudMonitor(key, "mon_2", { fetchImpl: mockFetch });
  assert.equal(deleted.deleted, "mon_2");
});

test("renderWebviewHtml keeps Inspector default unobstructed and includes calm Cloud Watch tab", () => {
  const html = renderWebviewHtml({}, [], "");
  assert.equal(PRESET_SERVERS.length, 6);
  assert.equal(PRESET_SERVERS[0].id, "moni-watch");
  assert.equal(PRESET_SERVERS[0].name, "Moni Watch Cloud (DevOps)");
  assert.equal(PRESET_SERVERS[0].url, "https://monitor.monis.dpdns.org/mcp");
  assert.match(html, /data-view="inspector"/);
  assert.match(html, /Cloud Watch <span class="pro-pill">Pro<\/span>/);
  assert.match(html, /id="panelCloud" style="display:none;"/);
  assert.match(html, /Run Free Edge Check/);
  assert.match(html, /Get Pro Key \(Base\/Solana USDC\)/);
  assert.match(html, /monitor\.monis\.dpdns\.org\/#pro/);
  assert.match(html, /24x7 HTTP uptime, Cron heartbeats, Webhook forwarding, Page Diff &amp; Hosted Status Pages/);
  // Ensure no blocking modal / nag overlay markup
  assert.doesNotMatch(html, /class="modal"/i);
});

test("LIVE: all 6 pre-loaded keyless Moni MCP presets respond to initialize + tools/list", async () => {
  for (const preset of PRESET_SERVERS) {
    const res = await probeMcpServer(preset.url, { timeoutMs: 12000 });
    assert.equal(res.ok, true, preset.name);
    assert.ok(res.toolCount >= 3, `${preset.name} expected >=3 tools, got ${res.toolCount}`);
  }
});
