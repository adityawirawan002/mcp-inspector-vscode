"use strict";

const PROTOCOL_VERSION = "2025-03-26";

const PRESET_SERVERS = [
  {
    id: "sharp",
    name: "Sharp Radar + OracleWatch",
    url: "https://sharp.monis.dpdns.org/mcp",
    home: "https://sharp.monis.dpdns.org",
    tag: "Polymarket Whales & UMA Disputes",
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
    tag: "7-Venue Perp Funding Spreads",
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
    id: "agentroute",
    name: "AgentRoute v2.1",
    url: "https://route.monis.dpdns.org/mcp",
    home: "https://route.monis.dpdns.org",
    tag: "59-Chain Bridge (Relay+deBridge) & Swap",
    auth: "Keyless"
  }
];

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
    "user-agent": "MCP-Inspector-Client/1.0 (+https://monis.dpdns.org)"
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
      clientInfo: { name: "mcp-inspector-client", version: "1.0.0" }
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

module.exports = {
  PROTOCOL_VERSION,
  PRESET_SERVERS,
  validateEndpointUrl,
  parseSseOrJson,
  sendMcpRpc,
  probeMcpServer,
  callMcpTool,
  buildSampleArgs,
  generateClientConfig
};
