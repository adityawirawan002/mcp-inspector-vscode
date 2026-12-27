"use strict";

try {
  const net = require("node:net");
  if (typeof net.setDefaultAutoSelectFamilyAttemptTimeout === "function") {
    net.setDefaultAutoSelectFamilyAttemptTimeout(3000);
  }
} catch {
  // Ignore on runtimes without node:net Happy Eyeballs tuning
}

const PROTOCOL_VERSION = "2025-03-26";
const CLOUD_WATCH_BASE_URL = "https://monitor.monis.dpdns.org";
const CLOUD_WATCH_PRO_URL = "https://monitor.monis.dpdns.org/#pro";
const PRO_CHECKOUT_CHAINS = new Set(["base", "arbitrum", "solana"]);
const PRO_CHECKOUT_PLANS = new Set(["7d", "30d", "90d"]);

const PRESET_SERVERS = [
  {
    id: "moni-watch",
    name: "Moni Watch Cloud (DevOps)",
    url: "https://monitor.monis.dpdns.org/mcp",
    home: "https://monitor.monis.dpdns.org",
    tag: "Webhook Catcher, HTTP Security, DNS/DMARC, Diff & Reader",
    auth: "Keyless"
  },
  {
    id: "sharp",
    name: "Sharp Polymarket",
    url: "https://sharp.monis.dpdns.org/mcp",
    home: "https://sharp.monis.dpdns.org",
    tag: "11 Tools: 89 Perps, Copy Whales, CLOB V2 & UMA Disputes",
    auth: "Keyless"
  },
  {
    id: "solana-rug-swap",
    name: "Solana Rug-Swap",
    url: "https://swap.monis.dpdns.org/mcp",
    home: "https://swap.monis.dpdns.org",
    tag: "Top-50 Solana Rug-Shield + Jupiter Ultra V2",
    auth: "Keyless"
  },
  {
    id: "agentroute",
    name: "AgentRoute 59-Chain",
    url: "https://route.monis.dpdns.org/mcp",
    home: "https://route.monis.dpdns.org",
    tag: "59-Chain, 40 Bridge Corridors & CoW Swap",
    auth: "Keyless"
  },
  {
    id: "crossarb",
    name: "CrossArb",
    url: "https://arb.monis.dpdns.org/mcp",
    home: "https://arb.monis.dpdns.org",
    tag: "Polymarket x Kalshi Net Arbs",
    auth: "Keyless"
  },
  {
    id: "funding-radar",
    name: "FundingRadar",
    url: "https://funding.monis.dpdns.org/mcp",
    home: "https://funding.monis.dpdns.org",
    tag: "8-Venue Perp Funding Spreads",
    auth: "Keyless"
  },
  {
    id: "loopguard",
    name: "LoopGuard",
    url: "https://yield.monis.dpdns.org/mcp",
    home: "https://yield.monis.dpdns.org",
    tag: "Pendle PT x Morpho Yield & Kinks",
    auth: "Keyless"
  },
  {
    id: "solquant-402",
    name: "SOLQUANT-402 (x402)",
    url: "https://x402.monis.dpdns.org/mcp",
    home: "https://x402.monis.dpdns.org",
    tag: "12-Tool Solana & Perps Quant x402 MCP",
    auth: "Keyless / x402"
  }
];

const MAX_ACTIONABLE_URLS = 6;

const ACTIONABLE_URL_LABELS = Object.freeze({
  quickTradeUrl: "Quick Trade",
  copyWhaleUrl: "Copy Whale",
  executeUrl: "Execute",
  corridorUrl: "Bridge Corridor",
  swapUrl: "Swap",
  fundingUrl: "Funding",
  perpsTradeUrl: "Trade Perps",
  tradePolymarketUrl: "Trade Polymarket",
  terminalUrl: "Terminal",
  scannerUrl: "Scanner",
  simulatorUrl: "Simulator",
  bridgeUrl: "Bridge"
});

const ACTIONABLE_URL_KEYS = Object.freeze(Object.keys(ACTIONABLE_URL_LABELS));
const ACTIONABLE_KEY_SET = new Set(ACTIONABLE_URL_KEYS);

function validateEndpointUrl(rawUrl) {
  const trimmed = String(rawUrl || "").trim();
  if (!trimmed) throw new Error("Endpoint URL is required.");
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error(`Invalid URL: ${trimmed}`);
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error("Only http:// and https:// MCP endpoints are supported.");
  }
  return parsed.toString();
}

function validateHttpsUrl(rawUrl) {
  const trimmed = String(rawUrl || "").trim();
  if (!trimmed) throw new Error("HTTPS URL is required.");
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error(`Invalid URL: ${trimmed}`);
  }
  if (parsed.protocol !== "https:" || !parsed.hostname) {
    throw new Error("Only https:// URLs are allowed.");
  }
  return parsed.toString();
}

function normalizeHttpsUrl(rawUrl) {
  if (typeof rawUrl !== "string") return null;
  try {
    return validateHttpsUrl(rawUrl);
  } catch {
    return null;
  }
}

function tryParseJsonValue(rawText) {
  if (typeof rawText !== "string") return null;
  const trimmed = rawText.trim();
  if (!trimmed || (trimmed[0] !== "{" && trimmed[0] !== "[")) return null;
  try {
    const parsed = JSON.parse(trimmed);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

function extractActionableUrls(toolCallResult, maxCount = MAX_ACTIONABLE_URLS) {
  const limit = Number.isInteger(maxCount) && maxCount > 0 ? Math.min(maxCount, MAX_ACTIONABLE_URLS) : MAX_ACTIONABLE_URLS;
  if (!toolCallResult || typeof toolCallResult !== "object") return [];

  const items = [];
  const seenUrls = new Set();
  const labelCounts = new Map();

  const addUrl = (key, rawValue, parentKey) => {
    if (items.length >= limit) return;
    const safeUrl = normalizeHttpsUrl(rawValue);
    if (!safeUrl || seenUrls.has(safeUrl)) return;
    seenUrls.add(safeUrl);
    const baseLabel =
      ACTIONABLE_URL_LABELS[key] ||
      (key === "url" && parentKey === "paid" ? "Paid x402" : "Open Link");
    const count = (labelCounts.get(baseLabel) || 0) + 1;
    labelCounts.set(baseLabel, count);
    const label = count > 1 ? `${baseLabel} #${count}` : baseLabel;
    items.push({ key, label, url: safeUrl });
  };

  const walk = (node, depth, parentKey, visited) => {
    if (items.length >= limit || !node || typeof node !== "object" || depth > 12) return;
    if (visited.has(node)) return;
    visited.add(node);

    if (Array.isArray(node)) {
      for (const el of node) {
        if (items.length >= limit) break;
        walk(el, depth + 1, parentKey, visited);
      }
      return;
    }

    for (const [key, value] of Object.entries(node)) {
      if (items.length >= limit) break;
      const isActionableKey =
        ACTIONABLE_KEY_SET.has(key) ||
        (key === "url" && (depth === 0 || parentKey === "paid"));
      if (isActionableKey && typeof value === "string") {
        addUrl(key, value, parentKey);
      } else if (value && typeof value === "object") {
        walk(value, depth + 1, key, visited);
      }
    }
  };

  const roots = [];
  if (toolCallResult.structuredContent && typeof toolCallResult.structuredContent === "object") {
    roots.push(toolCallResult.structuredContent);
  }
  if (Array.isArray(toolCallResult.content)) {
    for (const block of toolCallResult.content) {
      if (block && typeof block === "object" && typeof block.text === "string") {
        const parsed = tryParseJsonValue(block.text);
        if (parsed) roots.push(parsed);
      }
    }
  }
  if (roots.length === 0) {
    roots.push(toolCallResult);
  }

  for (const root of roots) {
    if (items.length >= limit) break;
    walk(root, 0, null, new Set());
  }

  return items;
}

function parseSseOrJson(rawText, contentType = "") {
  const text = String(rawText || "").trim();
  if (!text) return null;
  if (contentType.includes("text/event-stream") || text.startsWith("data:") || text.startsWith("event:")) {
    const messages = [];
    for (const block of text.split(/\r?\n\r?\n/)) {
      const dataLines = [];
      for (const line of block.split(/\r?\n/)) {
        if (line.startsWith("data:")) {
          dataLines.push(line.slice(5).trimStart());
        }
      }
      const joined = dataLines.join("\n").trim();
      if (!joined || joined === "[DONE]") continue;
      messages.push(JSON.parse(joined));
    }
    if (!messages.length) throw new Error("SSE stream contained no JSON-RPC payloads.");
    return messages[messages.length - 1];
  }
  return JSON.parse(text);
}

async function sendMcpRpc(endpointUrl, method, params = {}, options = {}) {
  const url = validateEndpointUrl(endpointUrl);
  const fetchImpl = options.fetchImpl || globalThis.fetch;
  const timeoutMs = Number(options.timeoutMs) || 15000;
  const id = options.id ?? 1;
  const headers = {
    "content-type": "application/json",
    "accept": "application/json, text/event-stream",
    "mcp-protocol-version": PROTOCOL_VERSION,
    "user-agent": "MCP-Inspector-Client/1.3.5 (+https://monis.dpdns.org)"
  };
  if (options.bearerToken) {
    headers["authorization"] = `Bearer ${String(options.bearerToken).trim()}`;
  }
  if (options.sessionId) {
    headers["mcp-session-id"] = String(options.sessionId);
  }

  const payload = { jsonrpc: "2.0", id, method, params };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const started = Date.now();
  try {
    const res = await fetchImpl(url, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
      signal: controller.signal
    });
    const latencyMs = Date.now() - started;
    const contentType = (res.headers && res.headers.get("content-type")) || "";
    const sessionId = (res.headers && res.headers.get("mcp-session-id")) || options.sessionId || null;
    const rawText = await res.text();
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}: ${rawText.slice(0, 220)}`);
    }
    const parsed = parseSseOrJson(rawText, contentType);
    if (parsed && parsed.error) {
      throw new Error(`RPC ${parsed.error.code}: ${parsed.error.message}`);
    }
    return { result: parsed ? parsed.result : null, raw: parsed, latencyMs, status: res.status, sessionId };
  } finally {
    clearTimeout(timer);
  }
}

async function probeMcpServer(endpointUrl, options = {}) {
  const init = await sendMcpRpc(
    endpointUrl,
    "initialize",
    {
      protocolVersion: PROTOCOL_VERSION,
      capabilities: {},
      clientInfo: { name: "mcp-inspector-client", version: "1.3.5" }
    },
    { ...options, id: 1 }
  );
  const list = await sendMcpRpc(
    endpointUrl,
    "tools/list",
    {},
    { ...options, id: 2, sessionId: init.sessionId }
  );
  const tools = (list.result && Array.isArray(list.result.tools)) ? list.result.tools : [];
  return {
    ok: true,
    url: validateEndpointUrl(endpointUrl),
    protocolVersion: (init.result && init.result.protocolVersion) || PROTOCOL_VERSION,
    serverInfo: (init.result && init.result.serverInfo) || { name: "unknown", version: "" },
    instructions: (init.result && init.result.instructions) || "",
    sessionId: list.sessionId || init.sessionId || null,
    initLatencyMs: init.latencyMs,
    listLatencyMs: list.latencyMs,
    toolCount: tools.length,
    tools
  };
}

async function callMcpTool(endpointUrl, toolName, args = {}, options = {}) {
  if (!toolName || typeof toolName !== "string") {
    throw new Error("Tool name is required.");
  }
  return sendMcpRpc(
    endpointUrl,
    "tools/call",
    { name: toolName, arguments: args && typeof args === "object" ? args : {} },
    { ...options, id: 3 }
  );
}

function buildSampleArgs(inputSchema) {
  if (!inputSchema || typeof inputSchema !== "object" || !inputSchema.properties) return {};
  const required = new Set(Array.isArray(inputSchema.required) ? inputSchema.required : []);
  const sample = {};
  for (const [key, prop] of Object.entries(inputSchema.properties)) {
    if (!required.has(key) && Object.keys(sample).length >= 3) continue;
    if (!required.has(key) && prop.default === undefined) continue;
    if (prop.default !== undefined) {
      sample[key] = prop.default;
    } else if (Array.isArray(prop.enum) && prop.enum.length > 0) {
      sample[key] = prop.enum[0];
    } else if (prop.type === "integer" || prop.type === "number") {
      sample[key] = prop.minimum !== undefined ? prop.minimum : 1;
    } else if (prop.type === "boolean") {
      sample[key] = false;
    } else if (prop.type === "array") {
      sample[key] = [];
    } else if (prop.type === "object") {
      sample[key] = {};
    } else {
      sample[key] = "";
    }
  }
  return sample;
}

function sanitizeServerId(nameOrUrl) {
  const cleaned = String(nameOrUrl || "mcp-server")
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
  return cleaned || "mcp-server";
}

function generateClientConfig(serverName, endpointUrl, format = "cursor", bearerToken = "") {
  const url = validateEndpointUrl(endpointUrl);
  const id = sanitizeServerId(serverName);
  const headers = bearerToken ? { Authorization: `Bearer ${bearerToken}` } : undefined;

  if (format === "vscode") {
    const entry = headers ? { type: "http", url, headers } : { type: "http", url };
    return JSON.stringify({ servers: { [id]: entry } }, null, 2);
  }
  if (format === "codex") {
    const lines = [
      `[mcp_servers.${id.replace(/-/g, "_")}]`,
      `url = "${url}"`
    ];
    if (bearerToken) {
      lines.push(`http_headers = { Authorization = "Bearer ${bearerToken}" }`);
    }
    return lines.join("\n");
  }
  if (format === "claude") {
    const entry = headers ? { type: "http", url, headers } : { type: "http", url };
    return JSON.stringify({ mcpServers: { [id]: entry } }, null, 2);
  }
  // Default: Cursor / Windsurf mcp.json
  const entry = headers ? { url, headers } : { url };
  return JSON.stringify({ mcpServers: { [id]: entry } }, null, 2);
}

function validateProApiKey(rawKey) {
  const key = String(rawKey || "").trim();
  if (!/^mcpw_[A-Za-z0-9_-]{12,128}$/.test(key)) {
    throw new Error("Pro API key must start with 'mcpw_' (get one at monitor.monis.dpdns.org/#pro).");
  }
  return key;
}

async function cloudWatchRequest(path, options = {}) {
  const baseUrl = String(options.baseUrl || CLOUD_WATCH_BASE_URL).replace(/\/+$/, "");
  const fetchImpl = options.fetchImpl || globalThis.fetch;
  const timeoutMs = Number(options.timeoutMs) || 15000;
  const headers = {
    "accept": "application/json",
    "user-agent": "MCP-Inspector-Client/1.3.5 (+https://monis.dpdns.org)"
  };
  if (options.apiKey) {
    headers["authorization"] = `Bearer ${validateProApiKey(options.apiKey)}`;
  }
  let body;
  if (options.body !== undefined) {
    headers["content-type"] = "application/json";
    body = JSON.stringify(options.body);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(`${baseUrl}${path}`, {
      method: options.method || "GET",
      headers,
      body,
      signal: controller.signal
    });
    const rawText = await res.text();
    let parsed = null;
    try {
      parsed = rawText ? JSON.parse(rawText) : null;
    } catch {
      parsed = null;
    }
    if (!res.ok) {
      const errMsg =
        (parsed && parsed.error && parsed.error.message) ||
        (parsed && typeof parsed.error === "string" && parsed.error) ||
        `HTTP ${res.status}: ${rawText.slice(0, 180)}`;
      throw new Error(errMsg);
    }
    return parsed;
  } catch (err) {
    if (err && err.name === "AbortError") {
      throw new Error(`Cloud Watch request timed out after ${timeoutMs}ms.`);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

async function runCloudEdgeCheck(endpointUrl, options = {}) {
  const cleanUrl = validateEndpointUrl(endpointUrl);
  if (!cleanUrl.startsWith("https://")) {
    throw new Error("Cloud Watch edge probe requires a public https:// MCP endpoint.");
  }
  const qs = `?url=${encodeURIComponent(cleanUrl)}`;
  return cloudWatchRequest(`/api/check${qs}`, {
    method: "GET",
    baseUrl: options.baseUrl,
    fetchImpl: options.fetchImpl,
    timeoutMs: options.timeoutMs
  });
}

async function listCloudMonitors(apiKey, options = {}) {
  return cloudWatchRequest("/api/monitors", {
    method: "GET",
    apiKey,
    baseUrl: options.baseUrl,
    fetchImpl: options.fetchImpl,
    timeoutMs: options.timeoutMs
  });
}

async function createCloudMonitor(apiKey, monitor, options = {}) {
  const m = monitor && typeof monitor === "object" ? monitor : {};
  const cleanUrl = validateEndpointUrl(m.url);
  if (!cleanUrl.startsWith("https://")) {
    throw new Error("Monitored MCP URL must use https://.");
  }
  const webhookUrl = String(m.webhookUrl || "").trim();
  if (webhookUrl) {
    const cleanWh = validateEndpointUrl(webhookUrl);
    if (!cleanWh.startsWith("https://")) {
      throw new Error("Webhook URL must use https://.");
    }
  }
  const payload = {
    name: String(m.name || "").trim(),
    url: cleanUrl,
    webhookUrl,
    latencyThresholdMs: Number(m.latencyThresholdMs) || 3000
  };
  return cloudWatchRequest("/api/monitors", {
    method: "POST",
    apiKey,
    body: payload,
    baseUrl: options.baseUrl,
    fetchImpl: options.fetchImpl,
    timeoutMs: options.timeoutMs
  });
}

async function deleteCloudMonitor(apiKey, monitorId, options = {}) {
  const id = String(monitorId || "").trim();
  if (!id) throw new Error("Monitor ID is required.");
  return cloudWatchRequest(`/api/monitors/${encodeURIComponent(id)}`, {
    method: "DELETE",
    apiKey,
    baseUrl: options.baseUrl,
    fetchImpl: options.fetchImpl,
    timeoutMs: options.timeoutMs
  });
}

async function createProCheckout({ baseUrl, chain, plan = "30d", payerAddress, fetchImpl, timeoutMs } = {}) {
  const cleanChain = String(chain || "").trim().toLowerCase();
  if (!PRO_CHECKOUT_CHAINS.has(cleanChain)) {
    throw new Error('Chain must be "base", "arbitrum", or "solana".');
  }
  const cleanPlan = String(plan || "30d").trim().toLowerCase();
  if (!PRO_CHECKOUT_PLANS.has(cleanPlan)) {
    throw new Error('Plan must be "7d", "30d", or "90d".');
  }
  const body = { chain: cleanChain, plan: cleanPlan };
  const cleanPayer = String(payerAddress || "").trim();
  if (cleanPayer) {
    if ((cleanChain === "base" || cleanChain === "arbitrum") && !/^0x[0-9a-fA-F]{40}$/.test(cleanPayer)) {
      throw new Error("Wallet address must be a 42-character 0x... EVM address.");
    }
    if (cleanChain === "solana" && !/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(cleanPayer)) {
      throw new Error("Solana wallet address must be a valid Base58 public key.");
    }
    body.payerAddress = cleanPayer;
  }
  return cloudWatchRequest("/api/pro/checkout", {
    method: "POST",
    body,
    baseUrl,
    fetchImpl,
    timeoutMs
  });
}

async function activateProCheckout({ baseUrl, intentId, claimSecret, txHash, fetchImpl, timeoutMs } = {}) {
  const cleanIntentId = String(intentId || "").trim();
  const cleanClaimSecret = String(claimSecret || "").trim();
  const cleanTxHash = String(txHash || "").trim();
  if (!cleanIntentId || !cleanClaimSecret) {
    throw new Error("Generate an exact USDC quote (Step 1) before activating.");
  }
  if (!cleanTxHash) {
    throw new Error("Paste your on-chain txHash / transaction signature.");
  }
  return cloudWatchRequest("/api/pro/activate", {
    method: "POST",
    body: {
      intentId: cleanIntentId,
      claimSecret: cleanClaimSecret,
      txHash: cleanTxHash
    },
    baseUrl,
    fetchImpl,
    timeoutMs
  });
}

async function getProStatus({ baseUrl, apiKey, fetchImpl, timeoutMs } = {}) {
  return cloudWatchRequest("/api/pro/status", {
    method: "GET",
    apiKey,
    baseUrl,
    fetchImpl,
    timeoutMs
  });
}

module.exports = {
  PROTOCOL_VERSION,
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
  sendMcpRpc,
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
};
