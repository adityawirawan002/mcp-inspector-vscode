"use strict";

const crypto = require("node:crypto");
const { PRESET_SERVERS, CLOUD_WATCH_PRO_URL } = require("./core");

function renderWebviewHtml(webview, initialServers, initialCloudKey = "") {
  const nonce = crypto.randomBytes(16).toString("hex");
  const presetsJson = JSON.stringify(PRESET_SERVERS).replace(/</g, "\\u003c");
  const savedJson = JSON.stringify(initialServers || []).replace(/</g, "\\u003c");
  const cloudKeyJson = JSON.stringify(String(initialCloudKey || "")).replace(/</g, "\\u003c");
  const proUrlJson = JSON.stringify(CLOUD_WATCH_PRO_URL).replace(/</g, "\\u003c");

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${nonce}';">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>MCP Inspector & Client</title>
<style>
:root {
  --bg: var(--vscode-sideBar-background, #0d1117);
  --panel: var(--vscode-editor-background, #141a22);
  --border: var(--vscode-panel-border, #263040);
  --fg: var(--vscode-foreground, #e6edf3);
  --muted: var(--vscode-descriptionForeground, #8b949e);
  --accent: #2dd4bf;
  --accent-fg: #042f2e;
  --err: #f87171;
  --ok: #34d399;
}
* { box-sizing: border-box; }
body {
  margin: 0; padding: 10px;
  background: var(--bg); color: var(--fg);
  font-family: var(--vscode-font-family, -apple-system, BlinkMacSystemFont, sans-serif);
  font-size: 12px; line-height: 1.45;
}
h2 { margin: 0 0 6px; font-size: 13px; letter-spacing: 0.02em; display: flex; justify-content: space-between; align-items: center; }
.badge { font-size: 10px; padding: 2px 6px; border-radius: 999px; background: rgba(45,212,191,0.14); color: var(--accent); font-weight: 600; }
.presets { display: flex; flex-wrap: wrap; gap: 5px; margin-bottom: 8px; }
.pill {
  border: 1px solid var(--border); background: var(--panel); color: var(--fg);
  border-radius: 6px; padding: 4px 7px; font-size: 11px; cursor: pointer;
}
.pill:hover, .pill.active { border-color: var(--accent); color: var(--accent); }
.card {
  background: var(--panel); border: 1px solid var(--border);
  border-radius: 7px; padding: 8px; margin-bottom: 8px;
}
label { display: block; font-size: 11px; color: var(--muted); margin-bottom: 3px; }
input, textarea, select {
  width: 100%; background: var(--bg); color: var(--fg);
  border: 1px solid var(--border); border-radius: 5px;
  padding: 5px 7px; font-size: 11px; font-family: var(--vscode-editor-font-family, monospace);
  margin-bottom: 6px;
}
textarea { min-height: 70px; resize: vertical; }
.row { display: flex; gap: 6px; align-items: center; }
button.primary {
  background: var(--accent); color: var(--accent-fg); border: none;
  border-radius: 5px; padding: 6px 10px; font-weight: 700; font-size: 11px; cursor: pointer;
}
button.ghost {
  background: transparent; color: var(--fg); border: 1px solid var(--border);
  border-radius: 5px; padding: 5px 8px; font-size: 11px; cursor: pointer;
}
button:disabled { opacity: 0.5; cursor: wait; }
.meta { display: flex; flex-wrap: wrap; gap: 8px; font-size: 11px; color: var(--muted); margin-top: 6px; }
.ok { color: var(--ok); }
.err { color: var(--err); white-space: pre-wrap; word-break: break-word; }
.tool-list { max-height: 180px; overflow-y: auto; display: flex; flex-direction: column; gap: 4px; }
.tool-item {
  border: 1px solid var(--border); border-radius: 5px; padding: 6px; cursor: pointer;
}
.tool-item:hover, .tool-item.selected { border-color: var(--accent); background: rgba(45,212,191,0.06); }
.tool-name { font-family: monospace; font-weight: 700; color: var(--accent); font-size: 11.5px; }
.tool-desc { font-size: 11px; color: var(--muted); margin-top: 2px; }
pre {
  margin: 0; padding: 7px; background: var(--bg); border: 1px solid var(--border);
  border-radius: 5px; max-height: 240px; overflow: auto;
  font-family: var(--vscode-editor-font-family, monospace); font-size: 11px; white-space: pre-wrap; word-break: break-word;
}
.tabs { display: flex; gap: 4px; margin-bottom: 6px; }
.tab { flex: 1; text-align: center; padding: 4px; font-size: 10.5px; border: 1px solid var(--border); border-radius: 4px; cursor: pointer; background: var(--bg); color: var(--muted); }
.tab.active { border-color: var(--accent); color: var(--accent); font-weight: 600; }
.nav-tabs { display: flex; gap: 5px; margin-bottom: 8px; }
.nav-tab {
  flex: 1; display: flex; align-items: center; justify-content: center; gap: 5px;
  padding: 5px 8px; font-size: 11px; font-weight: 600;
  border: 1px solid var(--border); border-radius: 6px; cursor: pointer;
  background: var(--panel); color: var(--muted);
}
.nav-tab.active { border-color: var(--accent); color: var(--fg); background: rgba(45,212,191,0.08); }
.pro-pill {
  font-size: 9px; padding: 1px 5px; border-radius: 999px;
  background: rgba(45,212,191,0.16); color: var(--accent); font-weight: 700; letter-spacing: 0.03em;
}
.mon-list { display: flex; flex-direction: column; gap: 6px; margin: 6px 0 8px; }
.mon-item {
  border: 1px solid var(--border); border-radius: 6px; padding: 7px; background: var(--bg);
}
.mon-head { display: flex; justify-content: space-between; align-items: center; gap: 6px; }
.mon-name { font-weight: 700; font-size: 11.5px; color: var(--fg); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mon-url { font-family: monospace; font-size: 10.5px; color: var(--muted); word-break: break-all; margin-top: 2px; }
.mon-meta { display: flex; flex-wrap: wrap; gap: 6px; font-size: 10.5px; color: var(--muted); margin-top: 4px; }
.dot { display: inline-block; width: 7px; height: 7px; border-radius: 50%; margin-right: 4px; vertical-align: middle; }
.dot.up { background: var(--ok); }
.dot.down { background: var(--err); }
.dot.degraded { background: #fbbf24; }
.dot.pending { background: var(--muted); }
.subtle { font-size: 11px; color: var(--muted); margin: 0 0 8px; }
.divider { border: none; border-top: 1px solid var(--border); margin: 8px 0; }
.hash-box {
  font-family: var(--vscode-editor-font-family, monospace); font-size: 10.5px;
  background: var(--bg); border: 1px solid var(--border); border-radius: 5px;
  padding: 5px 7px; word-break: break-all; margin-top: 5px;
}
.footer { font-size: 10.5px; color: var(--muted); text-align: center; margin-top: 6px; }
.footer a { color: var(--accent); text-decoration: none; }
</style>
</head>
<body>
  <h2>MCP Inspector <span class="badge">2025-03-26</span></h2>
  <div class="nav-tabs" id="mainNav" role="tablist">
    <button class="nav-tab active" data-view="inspector" role="tab" aria-selected="true">Inspector</button>
    <button class="nav-tab" data-view="cloud" role="tab" aria-selected="false">Cloud Watch <span class="pro-pill">Pro</span></button>
  </div>

  <div id="panelInspector">
  <div class="presets" id="presets"></div>

  <div class="card">
    <label for="url">Streamable HTTP MCP Endpoint</label>
    <input id="url" type="text" placeholder="https://sharp.monis.dpdns.org/mcp" />
    <label for="token">Optional Bearer Token (private servers only)</label>
    <input id="token" type="password" placeholder="Leave empty for keyless servers" />
    <div class="row">
      <button class="primary" id="btnConnect">Connect &amp; List Tools</button>
      <button class="ghost" id="btnSave">Save</button>
    </div>
    <div id="status" class="meta"></div>
  </div>

  <div class="card" id="toolsCard" style="display:none;">
    <h2>Tools <span class="badge" id="toolCount">0</span></h2>
    <div class="tool-list" id="toolList"></div>
  </div>

  <div class="card" id="runnerCard" style="display:none;">
    <h2>Call: <span id="activeToolName" style="color:var(--accent);font-family:monospace;"></span></h2>
    <label for="argsInput">JSON Arguments</label>
    <textarea id="argsInput">{}</textarea>
    <div class="row" style="margin-bottom:6px;">
      <button class="primary" id="btnRun">Execute Tool</button>
      <button class="ghost" id="btnCopyRes">Copy Output</button>
    </div>
    <div id="callMeta" class="meta" style="margin-bottom:4px;"></div>
    <pre id="callOutput">Click Execute Tool to run live JSON-RPC tools/call.</pre>
  </div>

  <div class="card">
    <h2>IDE Config Export</h2>
    <div class="tabs" id="cfgTabs">
      <div class="tab active" data-fmt="cursor">Cursor</div>
      <div class="tab" data-fmt="vscode">VS Code</div>
      <div class="tab" data-fmt="claude">Claude</div>
      <div class="tab" data-fmt="codex">Codex</div>
    </div>
    <pre id="cfgSnippet"></pre>
    <div class="row" style="margin-top:6px;">
      <button class="ghost" id="btnCopyCfg">Copy Config</button>
    </div>
  </div>
  </div>

  <div id="panelCloud" style="display:none;">
    <div class="card">
      <h2>Free Edge Check <span class="badge">Free</span></h2>
      <p class="subtle">Verify your MCP server is publicly reachable from Cloudflare edge and inspect its deterministic <code>schemaHash</code>.</p>
      <label for="cwCheckUrl">Public HTTPS MCP Endpoint</label>
      <input id="cwCheckUrl" type="text" placeholder="https://monitor.monis.dpdns.org/mcp" />
      <div class="row">
        <button class="primary" id="btnEdgeCheck">Run Free Edge Check</button>
        <button class="ghost" id="btnUseCurrent">Use Current</button>
      </div>
      <div id="cwCheckStatus" class="meta"></div>
      <div id="cwHashWrap" style="display:none;">
        <div class="hash-box" id="cwHashValue"></div>
        <div class="row" style="margin-top:5px;">
          <button class="ghost" id="btnCopyHash">Copy schemaHash</button>
        </div>
      </div>
    </div>

    <div class="card">
      <h2>24x7 Uptime &amp; Schema-Drift Alerts <span class="pro-pill">Pro</span></h2>
      <p class="subtle">$5 / 30d or $12 / 90d USDC at monitor.monis.dpdns.org/#pro · zero signup, zero KYC · up to 15 monitors polled every 10m with Discord, Slack, Telegram, or JSON webhooks. The same optional Pro key also unlocks 24x7 HTTP uptime, Cron heartbeats, Webhook forwarding, Page Diff &amp; Hosted Status Pages.</p>
      <label for="cwApiKey">MCP Watch Pro Key</label>
      <input id="cwApiKey" type="password" placeholder="mcpw_..." />
      <div class="row" style="flex-wrap:wrap;">
        <button class="primary" id="btnCwSaveKey">Connect Key</button>
        <button class="ghost" id="btnCwClearKey">Clear</button>
        <button class="ghost" id="btnGetPro">Get Pro Key (Base/Solana USDC)</button>
      </div>
      <div id="cwProStatus" class="meta"></div>

      <div id="cwProBody" style="display:none;">
        <hr class="divider" />
        <div class="row" style="justify-content:space-between;margin-bottom:4px;">
          <span id="cwPlanMeta" class="subtle" style="margin:0;"></span>
          <button class="ghost" id="btnCwRefresh" style="padding:3px 7px;font-size:10.5px;">Refresh</button>
        </div>
        <div class="mon-list" id="cwMonitorList"></div>

        <hr class="divider" />
        <label for="cwMonName">Monitor Name</label>
        <input id="cwMonName" type="text" placeholder="Production MCP" />
        <label for="cwMonUrl">Public HTTPS MCP URL</label>
        <input id="cwMonUrl" type="text" placeholder="https://api.example.com/mcp" />
        <label for="cwMonWebhook">Webhook URL (Discord / Slack / Telegram / JSON)</label>
        <input id="cwMonWebhook" type="text" placeholder="https://discord.com/api/webhooks/..." />
        <label for="cwMonLatency">Latency Alert Threshold (ms)</label>
        <input id="cwMonLatency" type="number" value="3000" min="100" max="30000" />
        <div class="row">
          <button class="primary" id="btnCwAddMon">Add Monitor</button>
        </div>
        <div id="cwAddStatus" class="meta"></div>
      </div>
    </div>
  </div>

  <div class="footer">
    Zero-dep MCP tester · Presets powered by <a href="#" id="openHub">Moni Suite</a>
  </div>

<script nonce="${nonce}">
const vscode = acquireVsCodeApi();
const PRESETS = ${presetsJson};
let SAVED = ${savedJson};
const INITIAL_CLOUD_KEY = ${cloudKeyJson};
const PRO_URL = ${proUrlJson};
let state = {
  url: PRESETS[0].url,
  name: PRESETS[0].name,
  tools: [],
  selectedTool: null,
  sessionId: null,
  cfgFmt: "cursor",
  lastOutput: "",
  activeView: "inspector",
  cloudKey: INITIAL_CLOUD_KEY,
  cloudMonitorsLoaded: false,
  lastEdgeHash: ""
};

const $ = (id) => document.getElementById(id);

function switchView(view) {
  state.activeView = view;
  const isCloud = view === "cloud";
  $("panelInspector").style.display = isCloud ? "none" : "block";
  $("panelCloud").style.display = isCloud ? "block" : "none";
  for (const tab of document.querySelectorAll("#mainNav .nav-tab")) {
    const active = tab.dataset.view === view;
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-selected", active ? "true" : "false");
  }
  if (isCloud) {
    if (!$("cwCheckUrl").value.trim()) {
      $("cwCheckUrl").value = $("url").value.trim() || state.url;
    }
    if (!$("cwMonUrl").value.trim()) {
      $("cwMonUrl").value = $("url").value.trim() || state.url;
    }
    if (state.cloudKey && !state.cloudMonitorsLoaded) {
      state.cloudMonitorsLoaded = true;
      $("cwProStatus").textContent = "Loading live monitors...";
      vscode.postMessage({ type: "cloudListMonitors", apiKey: state.cloudKey });
    }
  }
}

for (const tab of document.querySelectorAll("#mainNav .nav-tab")) {
  tab.onclick = () => switchView(tab.dataset.view);
}

function renderPresets() {
  const el = $("presets");
  el.innerHTML = "";
  const all = [...PRESETS, ...SAVED.map((u, i) => ({ id: "saved-" + i, name: u.name || ("Custom " + (i + 1)), url: u.url }))];
  for (const p of all) {
    const b = document.createElement("button");
    b.className = "pill" + (state.url === p.url ? " active" : "");
    b.textContent = p.name;
    b.title = p.url;
    b.onclick = () => {
      state.url = p.url;
      state.name = p.name;
      $("url").value = p.url;
      renderPresets();
      refreshConfig();
      doConnect();
    };
    el.appendChild(b);
  }
}

function refreshConfig() {
  vscode.postMessage({
    type: "buildConfig",
    name: state.name || $("url").value,
    url: $("url").value,
    format: state.cfgFmt,
    bearerToken: $("token").value
  });
}

function doConnect() {
  const url = $("url").value.trim();
  if (!url) return;
  state.url = url;
  $("btnConnect").disabled = true;
  $("status").innerHTML = "Connecting to MCP endpoint...";
  vscode.postMessage({ type: "probe", url, bearerToken: $("token").value });
  refreshConfig();
}

function selectTool(tool) {
  state.selectedTool = tool;
  $("runnerCard").style.display = "block";
  $("activeToolName").textContent = tool.name;
  vscode.postMessage({ type: "sampleArgs", inputSchema: tool.inputSchema });
  $("callMeta").textContent = "";
  $("callOutput").textContent = "Ready to invoke " + tool.name + ".";
  renderTools();
}

function renderTools() {
  const list = $("toolList");
  list.innerHTML = "";
  $("toolCount").textContent = String(state.tools.length);
  $("toolsCard").style.display = state.tools.length ? "block" : "none";
  for (const t of state.tools) {
    const div = document.createElement("div");
    div.className = "tool-item" + (state.selectedTool && state.selectedTool.name === t.name ? " selected" : "");
    const nm = document.createElement("div");
    nm.className = "tool-name";
    nm.textContent = t.name;
    const ds = document.createElement("div");
    ds.className = "tool-desc";
    ds.textContent = t.description || "";
    div.appendChild(nm);
    div.appendChild(ds);
    div.onclick = () => selectTool(t);
    list.appendChild(div);
  }
}

$("btnConnect").onclick = doConnect;
$("btnSave").onclick = () => {
  const url = $("url").value.trim();
  if (url) vscode.postMessage({ type: "saveServer", url });
};
$("btnRun").onclick = () => {
  if (!state.selectedTool) return;
  let parsedArgs = {};
  try {
    parsedArgs = JSON.parse($("argsInput").value || "{}");
  } catch (e) {
    $("callMeta").innerHTML = '<span class="err">Invalid JSON arguments: ' + e.message + '</span>';
    return;
  }
  $("btnRun").disabled = true;
  $("callMeta").textContent = "Executing " + state.selectedTool.name + "...";
  vscode.postMessage({
    type: "callTool",
    url: $("url").value.trim(),
    toolName: state.selectedTool.name,
    args: parsedArgs,
    bearerToken: $("token").value,
    sessionId: state.sessionId
  });
};
$("btnCopyRes").onclick = () => vscode.postMessage({ type: "copyText", text: state.lastOutput || $("callOutput").textContent });
$("btnCopyCfg").onclick = () => vscode.postMessage({ type: "copyText", text: $("cfgSnippet").textContent });
$("openHub").onclick = (e) => { e.preventDefault(); vscode.postMessage({ type: "openExternal", url: "https://monis.dpdns.org" }); };
$("btnUseCurrent").onclick = () => {
  const cur = $("url").value.trim() || state.url;
  $("cwCheckUrl").value = cur;
  $("cwMonUrl").value = cur;
};
$("btnEdgeCheck").onclick = () => {
  const target = $("cwCheckUrl").value.trim() || $("url").value.trim();
  if (!target) return;
  $("cwCheckUrl").value = target;
  $("btnEdgeCheck").disabled = true;
  $("cwHashWrap").style.display = "none";
  $("cwCheckStatus").textContent = "Running Cloudflare edge probe...";
  vscode.postMessage({ type: "cloudEdgeCheck", url: target });
};
$("btnCopyHash").onclick = () => {
  if (state.lastEdgeHash) vscode.postMessage({ type: "copyText", text: state.lastEdgeHash });
};
$("btnGetPro").onclick = () => vscode.postMessage({ type: "openExternal", url: PRO_URL });
$("btnCwSaveKey").onclick = () => {
  const key = $("cwApiKey").value.trim();
  $("btnCwSaveKey").disabled = true;
  $("cwProStatus").textContent = key ? "Connecting Pro key..." : "Clearing saved key...";
  vscode.postMessage({ type: "cloudSaveKey", apiKey: key });
};
$("btnCwClearKey").onclick = () => {
  $("cwApiKey").value = "";
  state.cloudKey = "";
  state.cloudMonitorsLoaded = false;
  $("cwProBody").style.display = "none";
  $("cwProStatus").textContent = "Key cleared.";
  vscode.postMessage({ type: "cloudSaveKey", apiKey: "" });
};
$("btnCwRefresh").onclick = () => {
  if (!state.cloudKey) return;
  $("cwProStatus").textContent = "Refreshing monitors...";
  vscode.postMessage({ type: "cloudListMonitors", apiKey: state.cloudKey });
};
$("btnCwAddMon").onclick = () => {
  if (!state.cloudKey) return;
  const url = $("cwMonUrl").value.trim();
  if (!url) {
    $("cwAddStatus").innerHTML = "";
    const sp = document.createElement("span");
    sp.className = "err";
    sp.textContent = "Enter an https:// MCP URL to monitor.";
    $("cwAddStatus").appendChild(sp);
    return;
  }
  $("btnCwAddMon").disabled = true;
  $("cwAddStatus").textContent = "Adding monitor...";
  vscode.postMessage({
    type: "cloudAddMonitor",
    apiKey: state.cloudKey,
    monitor: {
      name: $("cwMonName").value.trim(),
      url,
      webhookUrl: $("cwMonWebhook").value.trim(),
      latencyThresholdMs: Number($("cwMonLatency").value) || 3000
    }
  });
};

function renderCloudMonitors(data) {
  $("cwProBody").style.display = "block";
  const exp = data.expiresAt ? String(data.expiresAt).slice(0, 10) : "";
  $("cwPlanMeta").textContent =
    "Plan " + (data.plan || "Pro") + (exp ? " · expires " + exp : "") +
    " · " + (data.monitorCount || 0) + "/" + (data.maxMonitors || 15) + " monitors";

  const list = $("cwMonitorList");
  list.innerHTML = "";
  const monitors = Array.isArray(data.monitors) ? data.monitors : [];
  if (!monitors.length) {
    const empty = document.createElement("div");
    empty.className = "subtle";
    empty.style.margin = "0";
    empty.textContent = "No monitors yet. Add your first public MCP server below.";
    list.appendChild(empty);
    return;
  }
  for (const m of monitors) {
    const item = document.createElement("div");
    item.className = "mon-item";

    const head = document.createElement("div");
    head.className = "mon-head";

    const title = document.createElement("div");
    title.className = "mon-name";
    const dot = document.createElement("span");
    const st = m.lastStatus || "pending";
    dot.className = "dot " + (st === "up" || st === "down" || st === "degraded" ? st : "pending");
    title.appendChild(dot);
    title.appendChild(document.createTextNode(m.name || m.url));

    const delBtn = document.createElement("button");
    delBtn.className = "ghost";
    delBtn.style.padding = "2px 6px";
    delBtn.style.fontSize = "10px";
    delBtn.textContent = "Delete";
    delBtn.onclick = () => {
      delBtn.disabled = true;
      vscode.postMessage({ type: "cloudDeleteMonitor", apiKey: state.cloudKey, id: m.id });
    };

    head.appendChild(title);
    head.appendChild(delBtn);

    const urlDiv = document.createElement("div");
    urlDiv.className = "mon-url";
    urlDiv.textContent = m.url;

    const meta = document.createElement("div");
    meta.className = "mon-meta";
    const parts = [
      "status: " + st,
      m.lastLatencyMs != null ? (m.lastLatencyMs + "ms") : "awaiting check",
      m.lastToolCount != null ? (m.lastToolCount + " tools") : "",
      m.lastSchemaHash ? ("hash " + String(m.lastSchemaHash).slice(0, 10)) : ""
    ].filter(Boolean);
    meta.textContent = parts.join(" · ");

    item.appendChild(head);
    item.appendChild(urlDiv);
    item.appendChild(meta);
    list.appendChild(item);
  }
}
$("url").addEventListener("input", () => { state.name = $("url").value; refreshConfig(); });
$("token").addEventListener("input", refreshConfig);
for (const tab of document.querySelectorAll("#cfgTabs .tab")) {
  tab.onclick = () => {
    state.cfgFmt = tab.dataset.fmt;
    for (const t of document.querySelectorAll("#cfgTabs .tab")) t.classList.toggle("active", t === tab);
    refreshConfig();
  };
}

window.addEventListener("message", (event) => {
  const msg = event.data || {};
  if (msg.type === "probeResult") {
    $("btnConnect").disabled = false;
    if (msg.error) {
      $("status").innerHTML = '<span class="err">' + msg.error + '</span>';
      return;
    }
    const d = msg.data;
    state.tools = d.tools || [];
    state.sessionId = d.sessionId;
    state.name = (d.serverInfo && d.serverInfo.name) || state.name;
    $("status").innerHTML =
      '<span class="ok">Connected</span>' +
      '<span>' + (d.serverInfo.name || "MCP") + ' ' + (d.serverInfo.version || "") + '</span>' +
      '<span>init ' + d.initLatencyMs + 'ms · list ' + d.listLatencyMs + 'ms</span>';
    renderTools();
    if (state.tools.length) selectTool(state.tools[0]);
    refreshConfig();
  } else if (msg.type === "sampleArgsResult") {
    $("argsInput").value = JSON.stringify(msg.args || {}, null, 2);
  } else if (msg.type === "callResult") {
    $("btnRun").disabled = false;
    if (msg.error) {
      $("callMeta").innerHTML = '<span class="err">' + msg.error + '</span>';
      return;
    }
    $("callMeta").innerHTML = '<span class="ok">HTTP ' + msg.data.status + '</span><span>' + msg.data.latencyMs + 'ms</span>';
    const text = JSON.stringify(msg.data.result, null, 2);
    state.lastOutput = text;
    $("callOutput").textContent = text;
  } else if (msg.type === "configResult") {
    $("cfgSnippet").textContent = msg.snippet || "";
  } else if (msg.type === "savedServers") {
    SAVED = msg.servers || [];
    renderPresets();
  } else if (msg.type === "cloudEdgeCheckResult") {
    $("btnEdgeCheck").disabled = false;
    const box = $("cwCheckStatus");
    box.innerHTML = "";
    if (msg.error) {
      const sp = document.createElement("span");
      sp.className = "err";
      sp.textContent = msg.error;
      box.appendChild(sp);
      return;
    }
    const d = msg.data || {};
    if (!d.ok) {
      const sp = document.createElement("span");
      sp.className = "err";
      sp.textContent = "Unreachable: " + (d.error || "Edge probe failed");
      box.appendChild(sp);
      return;
    }
    const okSp = document.createElement("span");
    okSp.className = "ok";
    okSp.textContent = "Reachable from Edge";
    const infoSp = document.createElement("span");
    infoSp.textContent = (d.serverName || "MCP") + " · " + (d.protocolVersion || "") + " · " + d.latencyMs + "ms · " + d.toolCount + " tools";
    box.appendChild(okSp);
    box.appendChild(infoSp);
    if (d.schemaHash) {
      state.lastEdgeHash = d.schemaHash;
      $("cwHashValue").textContent = "schemaHash: " + d.schemaHash;
      $("cwHashWrap").style.display = "block";
    }
  } else if (msg.type === "cloudKeyCleared") {
    $("btnCwSaveKey").disabled = false;
    state.cloudKey = "";
    state.cloudMonitorsLoaded = false;
    $("cwProBody").style.display = "none";
    $("cwProStatus").textContent = "Key cleared.";
  } else if (msg.type === "cloudMonitorsResult") {
    $("btnCwSaveKey").disabled = false;
    const st = $("cwProStatus");
    st.innerHTML = "";
    if (msg.error) {
      const sp = document.createElement("span");
      sp.className = "err";
      sp.textContent = msg.error;
      st.appendChild(sp);
      return;
    }
    if (msg.savedKey) {
      state.cloudKey = msg.savedKey;
      $("cwApiKey").value = msg.savedKey;
    }
    state.cloudMonitorsLoaded = true;
    const okSp = document.createElement("span");
    okSp.className = "ok";
    okSp.textContent = "Connected to MCP Watch Cloud";
    st.appendChild(okSp);
    renderCloudMonitors(msg.data || {});
  } else if (msg.type === "cloudAddMonitorResult") {
    $("btnCwAddMon").disabled = false;
    const st = $("cwAddStatus");
    st.innerHTML = "";
    if (msg.error) {
      const sp = document.createElement("span");
      sp.className = "err";
      sp.textContent = msg.error;
      st.appendChild(sp);
      return;
    }
    $("cwMonName").value = "";
    const okSp = document.createElement("span");
    okSp.className = "ok";
    okSp.textContent = "Monitor added.";
    st.appendChild(okSp);
    renderCloudMonitors(msg.data || {});
  } else if (msg.type === "cloudDeleteMonitorResult") {
    if (msg.error) {
      $("cwProStatus").innerHTML = "";
      const sp = document.createElement("span");
      sp.className = "err";
      sp.textContent = msg.error;
      $("cwProStatus").appendChild(sp);
      return;
    }
    renderCloudMonitors(msg.data || {});
  }
});

$("url").value = state.url;
$("cwCheckUrl").value = state.url;
$("cwMonUrl").value = state.url;
if (state.cloudKey) {
  $("cwApiKey").value = state.cloudKey;
}
renderPresets();
refreshConfig();
doConnect();
</script>
</body>
</html>`;
}

module.exports = { renderWebviewHtml };
