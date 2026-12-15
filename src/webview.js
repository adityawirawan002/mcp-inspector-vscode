"use strict";

const crypto = require("node:crypto");
const { PRESET_SERVERS } = require("./core");

function renderWebviewHtml(webview, initialServers) {
  const nonce = crypto.randomBytes(16).toString("hex");
  const presetsJson = JSON.stringify(PRESET_SERVERS).replace(/</g, "\\u003c");
  const savedJson = JSON.stringify(initialServers || []).replace(/</g, "\\u003c");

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
.footer { font-size: 10.5px; color: var(--muted); text-align: center; margin-top: 6px; }
.footer a { color: var(--accent); text-decoration: none; }
</style>
</head>
<body>
  <h2>MCP Inspector <span class="badge">2025-03-26</span></h2>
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

  <div class="footer">
    Zero-dep MCP tester · Presets powered by <a href="#" id="openHub">Moni Suite</a>
  </div>

<script nonce="${nonce}">
const vscode = acquireVsCodeApi();
const PRESETS = ${presetsJson};
let SAVED = ${savedJson};
let state = { url: PRESETS[0].url, name: PRESETS[0].name, tools: [], selectedTool: null, sessionId: null, cfgFmt: "cursor", lastOutput: "" };

const $ = (id) => document.getElementById(id);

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
  }
});

$("url").value = state.url;
renderPresets();
refreshConfig();
doConnect();
</script>
</body>
</html>`;
}

module.exports = { renderWebviewHtml };
