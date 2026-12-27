"use strict";

const assert = require("node:assert/strict");
const { test } = require("node:test");
const {
  PRESET_SERVERS,
  CLOUD_WATCH_BASE_URL,
  CLOUD_WATCH_PRO_URL,
  MAX_ACTIONABLE_URLS,
  ACTIONABLE_URL_KEYS,
  validateEndpointUrl,
  validateHttpsUrl,
  extractActionableUrls,
  validateProApiKey,
  parseSseOrJson,
  probeMcpServer,
  callMcpTool,
  buildSampleArgs,
  generateClientConfig,
  runCloudEdgeCheck,
  listCloudMonitors,
  createCloudMonitor,
  deleteCloudMonitor,
  createProCheckout,
  activateProCheckout,
  getProStatus
} = require("../src/core");
const { renderWebviewHtml } = require("../src/webview");
const fs = require("node:fs");
const path = require("node:path");

test("validateEndpointUrl accepts http/https and rejects non-http schemes", () => {
  assert.equal(validateEndpointUrl("https://sharp.monis.dpdns.org/mcp"), "https://sharp.monis.dpdns.org/mcp");
  assert.throws(() => validateEndpointUrl("file:///etc/passwd"), /Only http/);
  assert.throws(() => validateEndpointUrl("javascript:alert(1)"), /Only http/);
});

test("validateHttpsUrl strictly allowlists https:// and rejects http/javascript/file/data/malformed URLs", () => {
  assert.equal(validateHttpsUrl("https://sharp.monis.dpdns.org/perps"), "https://sharp.monis.dpdns.org/perps");
  assert.throws(() => validateHttpsUrl("http://sharp.monis.dpdns.org/perps"), /Only https/);
  assert.throws(() => validateHttpsUrl("javascript:alert(1)"), /Only https/);
  assert.throws(() => validateHttpsUrl("file:///etc/passwd"), /Only https/);
  assert.throws(() => validateHttpsUrl("data:text/html,<script>alert(1)</script>"), /Only https/);
  assert.throws(() => validateHttpsUrl("not a valid url"), /Invalid URL/);
  assert.throws(() => validateHttpsUrl(""), /required/i);
});

test("extractActionableUrls extracts https:// links from content[0].text & structuredContent, rejects unsafe schemes, deduplicates, and caps at 6", () => {
  assert.equal(MAX_ACTIONABLE_URLS, 6);
  assert.equal(ACTIONABLE_URL_KEYS.length, 12);

  // 1. Unsafe schemes & malformed URLs rejected; non-paid nested url ignored; paid.url & top-level url accepted
  const mixedPayload = {
    url: "https://sharp.monis.dpdns.org/top-level",
    metadata: {
      url: "https://ignored.example.com/nested-non-paid"
    },
    paid: {
      method: "GET",
      url: "https://x402.monis.dpdns.org/x402/sol-price"
    },
    actions: [
      { quickTradeUrl: "javascript:alert(1)" },
      { copyWhaleUrl: "http://insecure.example.com/whale" },
      { executeUrl: "file:///etc/passwd" },
      { corridorUrl: "not-a-url" },
      { swapUrl: "https://swap.monis.dpdns.org/?mint=So11111111111111111111111111111111111111112" },
      { quickTradeUrl: "https://sharp.monis.dpdns.org/perps?market=BTC" },
      // Duplicate of previous URL under another key
      { perpsTradeUrl: "https://sharp.monis.dpdns.org/perps?market=BTC" }
    ]
  };

  const fromText = extractActionableUrls({
    content: [{ type: "text", text: JSON.stringify(mixedPayload) }]
  });
  assert.deepEqual(
    fromText.map((x) => x.url),
    [
      "https://sharp.monis.dpdns.org/top-level",
      "https://x402.monis.dpdns.org/x402/sol-price",
      "https://swap.monis.dpdns.org/?mint=So11111111111111111111111111111111111111112",
      "https://sharp.monis.dpdns.org/perps?market=BTC"
    ]
  );
  assert.equal(fromText[1].label, "Paid x402");

  // 2. Cap at 6 across all known actionable keys & deduplicate across structuredContent + content[0].text
  const manyLinks = {
    quickTradeUrl: "https://a.example.com/1",
    copyWhaleUrl: "https://a.example.com/2",
    executeUrl: "https://a.example.com/3",
    corridorUrl: "https://a.example.com/4",
    swapUrl: "https://a.example.com/5",
    fundingUrl: "https://a.example.com/6",
    perpsTradeUrl: "https://a.example.com/7",
    tradePolymarketUrl: "https://a.example.com/8",
    terminalUrl: "https://a.example.com/9",
    scannerUrl: "https://a.example.com/10",
    simulatorUrl: "https://a.example.com/11",
    bridgeUrl: "https://a.example.com/12"
  };
  const capped = extractActionableUrls({
    structuredContent: {
      quickTradeUrl: "https://a.example.com/1",
      bridgeUrl: "https://a.example.com/12"
    },
    content: [{ type: "text", text: JSON.stringify(manyLinks) }]
  });
  assert.equal(capped.length, 6);
  assert.deepEqual(
    capped.map((x) => x.url),
    [
      "https://a.example.com/1",
      "https://a.example.com/12",
      "https://a.example.com/2",
      "https://a.example.com/3",
      "https://a.example.com/4",
      "https://a.example.com/5"
    ]
  );

  // 3. Remaining actionable keys extracted when under cap
  const secondHalf = extractActionableUrls({
    structuredContent: {
      perpsTradeUrl: "https://b.example.com/perps",
      tradePolymarketUrl: "https://b.example.com/poly",
      terminalUrl: "https://b.example.com/term",
      scannerUrl: "https://b.example.com/scan",
      simulatorUrl: "https://b.example.com/sim",
      bridgeUrl: "https://b.example.com/bridge"
    }
  });
  assert.equal(secondHalf.length, 6);
  assert.deepEqual(secondHalf.map((x) => x.key), [
    "perpsTradeUrl",
    "tradePolymarketUrl",
    "terminalUrl",
    "scannerUrl",
    "simulatorUrl",
    "bridgeUrl"
  ]);

  // 4. Non-JSON text, empty results, and circular references handled safely
  assert.deepEqual(extractActionableUrls({ content: [{ type: "text", text: "plain pong text" }] }), []);
  assert.deepEqual(extractActionableUrls(null), []);
  const cyclic = { executeUrl: "https://safe.example.com/run" };
  cyclic.self = cyclic;
  assert.deepEqual(extractActionableUrls({ structuredContent: cyclic }).map((x) => x.url), ["https://safe.example.com/run"]);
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

test("In-IDE 2-step Pro checkout helpers validate inputs and call /api/pro/checkout + /api/pro/activate", async () => {
  await assert.rejects(() => createProCheckout({ chain: "eth", plan: "30d" }), /base.*solana/i);
  await assert.rejects(() => createProCheckout({ chain: "base", plan: "1d" }), /7d.*30d.*90d/i);
  await assert.rejects(() => createProCheckout({ chain: "base", plan: "7d", payerAddress: "bad" }), /EVM address/i);
  await assert.rejects(() => activateProCheckout({ intentId: "", claimSecret: "", txHash: "0x1" }), /Step 1/i);

  const calls = [];
  const mockFetch = async (url, init = {}) => {
    calls.push({ url: String(url), method: init.method, body: JSON.parse(init.body) });
    if (String(url).endsWith("/api/pro/checkout")) {
      return new Response(JSON.stringify({
        ok: true,
        intentId: "chk_123",
        claimSecret: "sec_abc",
        chain: "base",
        plan: "7d",
        receiver: "0x1111111111111111111111111111111111111111",
        usdcContract: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
        exactAmountMicros: "2004819",
        exactAmountUsdc: "2.004819",
        payerAddress: "0x2222222222222222222222222222222222222222",
        createdAt: "2026-12-15T12:00:00.000Z",
        expiresAt: "2026-12-15T12:30:00.000Z",
        expiresAtUnix: 1797337800
      }), { status: 201, headers: { "content-type": "application/json" } });
    }
    if (String(url).endsWith("/api/pro/activate")) {
      return new Response(JSON.stringify({
        ok: true,
        apiKey: "mcpw_livekey1234567890",
        plan: "7d",
        chain: "base",
        txHash: "0x" + "a".repeat(64),
        intentId: "chk_123",
        amountUsdc: "2.004819",
        exactAmountMicros: "2004819",
        expiresAt: "2026-12-22T12:00:00.000Z",
        expiresAtUnix: 1797940800,
        maxMonitors: 15
      }), { status: 201, headers: { "content-type": "application/json" } });
    }
    return new Response("{}", { status: 404 });
  };

  const quote = await createProCheckout({
    chain: "base",
    plan: "7d",
    payerAddress: "0x2222222222222222222222222222222222222222",
    fetchImpl: mockFetch
  });
  assert.equal(quote.ok, true);
  assert.equal(quote.exactAmountUsdc, "2.004819");
  assert.equal(calls[0].url, "https://monitor.monis.dpdns.org/api/pro/checkout");

  const activated = await activateProCheckout({
    intentId: quote.intentId,
    claimSecret: quote.claimSecret,
    txHash: "0x" + "a".repeat(64),
    fetchImpl: mockFetch
  });
  assert.equal(activated.ok, true);
  assert.equal(activated.apiKey, "mcpw_livekey1234567890");
  assert.equal(calls[1].url, "https://monitor.monis.dpdns.org/api/pro/activate");
  assert.equal(calls[1].body.claimSecret, "sec_abc");
});

test("createProCheckout supports arbitrum and getProStatus calls GET /api/pro/status", async () => {
  const calls = [];
  const mockFetch = async (url, init) => {
    calls.push({ url: String(url), method: init.method, headers: init.headers, body: init.body ? JSON.parse(init.body) : null });
    if (String(url).endsWith("/api/pro/checkout")) {
      return new Response(JSON.stringify({
        ok: true,
        intentId: "chk_arb_1",
        claimSecret: "sec_arb_1",
        chain: "arbitrum",
        plan: "30d",
        receiver: "0x01407d4879c916aB865B9405a6cbBe98a21117E5",
        usdcContract: "0xaf88d065e77c8cC2239327C5EDb3A432268e5831",
        exactAmountMicros: "5001234",
        exactAmountUsdc: "5.001234",
        expiresAt: "2026-12-15T12:30:00.000Z",
        expiresAtUnix: 1797337800
      }), { status: 201, headers: { "content-type": "application/json" } });
    }
    if (String(url).endsWith("/api/pro/status")) {
      return new Response(JSON.stringify({
        ok: true,
        active: true,
        plan: "30d",
        chain: "arbitrum",
        daysRemaining: 29,
        usage: { monitors: 2 },
        limits: { monitors: 15 }
      }), { status: 200, headers: { "content-type": "application/json" } });
    }
    return new Response("{}", { status: 404 });
  };

  const quote = await createProCheckout({
    chain: "arbitrum",
    plan: "30d",
    payerAddress: "0x3333333333333333333333333333333333333333",
    fetchImpl: mockFetch
  });
  assert.equal(quote.chain, "arbitrum");
  assert.equal(quote.exactAmountUsdc, "5.001234");
  assert.equal(calls[0].body.chain, "arbitrum");

  await assert.rejects(
    () => createProCheckout({ chain: "arbitrum", plan: "30d", payerAddress: "not-an-evm-addr", fetchImpl: mockFetch }),
    /0x/i
  );

  const st = await getProStatus({ apiKey: "mcpw_validkey12345678", fetchImpl: mockFetch });
  assert.equal(st.active, true);
  assert.equal(st.plan, "30d");
  assert.equal(st.chain, "arbitrum");
  assert.equal(st.daysRemaining, 29);
  assert.equal(calls[1].url, "https://monitor.monis.dpdns.org/api/pro/status");
  assert.equal(calls[1].headers.authorization, "Bearer mcpw_validkey12345678");
});

test("renderWebviewHtml keeps Inspector default unobstructed, includes 2-step Pro checkout, and enforces strict nonce CSP", () => {
  const html = renderWebviewHtml({}, [], "");
  const html2 = renderWebviewHtml({}, [], "");
  assert.equal(PRESET_SERVERS.length, 8);
  assert.equal(PRESET_SERVERS[0].id, "moni-watch");
  assert.equal(PRESET_SERVERS[0].name, "Moni Watch Cloud (DevOps)");
  assert.equal(PRESET_SERVERS[0].url, "https://monitor.monis.dpdns.org/mcp");
  const presetUrls = PRESET_SERVERS.map((p) => p.url);
  assert.equal(new Set(presetUrls).size, 8);
  assert.equal(new Set(PRESET_SERVERS.map((p) => p.id)).size, 8);
  assert.ok(presetUrls.includes("https://sharp.monis.dpdns.org/mcp"));
  assert.ok(presetUrls.includes("https://swap.monis.dpdns.org/mcp"));
  assert.ok(presetUrls.includes("https://route.monis.dpdns.org/mcp"));
  assert.ok(presetUrls.includes("https://funding.monis.dpdns.org/mcp"));
  assert.ok(presetUrls.includes("https://arb.monis.dpdns.org/mcp"));
  assert.ok(presetUrls.includes("https://yield.monis.dpdns.org/mcp"));
  assert.ok(presetUrls.includes("https://x402.monis.dpdns.org/mcp"));
  assert.match(PRESET_SERVERS.find((p) => p.id === "sharp").tag, /11 Tools.*89 Perps/);
  assert.match(PRESET_SERVERS.find((p) => p.id === "funding-radar").tag, /8-Venue/);
  assert.match(PRESET_SERVERS.find((p) => p.id === "solquant-402").tag, /12-Tool.*x402/i);
  assert.match(html, /adityawirawan002\.github\.io\/defi-agent-tools\//);
  assert.match(html, /sharp\.monis\.dpdns\.org\/perps/);
  assert.match(html, /adityawirawan002\/defi-agent-skills/);
  assert.match(html, /id="actionLinksWrap"/);
  assert.match(html, /id="actionLinksBar"/);
  assert.match(html, /Actionable Execution URLs/);
  assert.match(html, /data-view="inspector"/);
  assert.match(html, /Cloud Watch <span class="pro-pill">Pro<\/span>/);
  assert.match(html, /id="panelCloud" class="hidden"/);
  assert.match(html, /Run Free Edge Check/);
  assert.match(html, /Get Pro Key \(Base\/Arbitrum\/Solana USDC\)/);
  assert.match(html, /<option value="arbitrum">Arbitrum USDC<\/option>/);
  assert.match(html, /id="cwProActiveBadge"/);
  assert.match(html, /1\. Generate Exact USDC Amount/);
  assert.match(html, /2\. Verify &amp; Auto-Activate Key/);
  assert.match(html, /monitor\.monis\.dpdns\.org\/#pro/);
  assert.match(html, /24x7 HTTP uptime, Cron heartbeats, Webhook forwarding, Page Diff &amp; Hosted Status Pages/);
  // Strict CSP & DOM hygiene
  const m1 = /script-src 'nonce-([^']+)'/.exec(html);
  const m2 = /script-src 'nonce-([^']+)'/.exec(html2);
  assert.ok(m1 && m2 && m1[1] !== m2[1]);
  assert.match(html, new RegExp(`style-src 'nonce-${m1[1]}'`));
  const src = fs.readFileSync(path.join(__dirname, "..", "src", "webview.js"), "utf8");
  const extSrc = fs.readFileSync(path.join(__dirname, "..", "src", "extension.js"), "utf8");
  assert.equal(/\binnerHTML\b/.test(src), false);
  assert.equal(/\bouterHTML\b/.test(src), false);
  assert.equal(/\beval\s*\(/.test(src), false);
  assert.equal(/\son[a-z]+\s*=/i.test(html), false);
  assert.equal(/\sstyle\s*=/i.test(html), false);
  assert.match(extSrc, /validateHttpsUrl\(msg\.url\)/);
  // Ensure no blocking modal / nag overlay markup
  assert.doesNotMatch(html, /class="modal"/i);
});

test("LIVE: all 8 pre-loaded keyless Moni MCP presets respond to initialize + tools/list", async () => {
  for (const preset of PRESET_SERVERS) {
    const res = await probeMcpServer(preset.url, { timeoutMs: 12000 });
    assert.equal(res.ok, true, preset.name);
    assert.ok(res.toolCount >= 3, `${preset.name} expected >=3 tools, got ${res.toolCount}`);
    if (preset.id === "solquant-402") {
      assert.equal(res.toolCount, 12, `SOLQUANT-402 expected 12 tools, got ${res.toolCount}`);
    }
  }
});
