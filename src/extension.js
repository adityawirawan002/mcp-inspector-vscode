"use strict";

const vscode = require("vscode");
const {
  PRESET_SERVERS,
  probeMcpServer,
  callMcpTool,
  buildSampleArgs,
  generateClientConfig,
  validateEndpointUrl,
  validateProApiKey,
  runCloudEdgeCheck,
  listCloudMonitors,
  createCloudMonitor,
  deleteCloudMonitor
} = require("./core");
const { renderWebviewHtml } = require("./webview");

const SAVED_KEY = "mcpInspector.savedServers";
const CLOUD_WATCH_KEY = "mcpInspector.cloudWatchKey";

class McpInspectorViewProvider {
  constructor(context) {
    this.context = context;
    this.view = null;
  }

  getSaved() {
    return this.context.globalState.get(SAVED_KEY, []);
  }

  getCloudWatchKey() {
    return this.context.globalState.get(CLOUD_WATCH_KEY, "");
  }

  resolveWebviewView(webviewView) {
    this.view = webviewView;
    webviewView.webview.options = { enableScripts: true };
    webviewView.webview.html = renderWebviewHtml(
      webviewView.webview,
      this.getSaved(),
      this.getCloudWatchKey()
    );

    webviewView.webview.onDidReceiveMessage(async (msg) => {
      if (!msg || typeof msg !== "object") return;
      if (msg.type === "probe") {
        try {
          const data = await probeMcpServer(msg.url, { bearerToken: msg.bearerToken });
          webviewView.webview.postMessage({ type: "probeResult", data });
        } catch (err) {
          webviewView.webview.postMessage({ type: "probeResult", error: String(err.message || err) });
        }
      } else if (msg.type === "callTool") {
        try {
          const data = await callMcpTool(msg.url, msg.toolName, msg.args, {
            bearerToken: msg.bearerToken,
            sessionId: msg.sessionId
          });
          webviewView.webview.postMessage({ type: "callResult", data });
        } catch (err) {
          webviewView.webview.postMessage({ type: "callResult", error: String(err.message || err) });
        }
      } else if (msg.type === "sampleArgs") {
        webviewView.webview.postMessage({ type: "sampleArgsResult", args: buildSampleArgs(msg.inputSchema) });
      } else if (msg.type === "buildConfig") {
        try {
          const snippet = generateClientConfig(msg.name, msg.url, msg.format, msg.bearerToken);
          webviewView.webview.postMessage({ type: "configResult", snippet });
        } catch (err) {
          webviewView.webview.postMessage({ type: "configResult", snippet: `// ${err.message}` });
        }
      } else if (msg.type === "saveServer") {
        try {
          const cleanUrl = validateEndpointUrl(msg.url);
          const cur = this.getSaved().filter((s) => s.url !== cleanUrl);
          const host = new URL(cleanUrl).hostname;
          cur.unshift({ name: host, url: cleanUrl });
          const trimmed = cur.slice(0, 12);
          await this.context.globalState.update(SAVED_KEY, trimmed);
          webviewView.webview.postMessage({ type: "savedServers", servers: trimmed });
          vscode.window.showInformationMessage(`Saved MCP server: ${cleanUrl}`);
        } catch (err) {
          vscode.window.showErrorMessage(`Could not save MCP URL: ${err.message}`);
        }
      } else if (msg.type === "copyText") {
        await vscode.env.clipboard.writeText(String(msg.text || ""));
        vscode.window.showInformationMessage("Copied to clipboard.");
      } else if (msg.type === "openExternal") {
        try {
          const safe = validateEndpointUrl(msg.url);
          await vscode.env.openExternal(vscode.Uri.parse(safe));
        } catch {
          // ignore invalid URL
        }
      } else if (msg.type === "cloudEdgeCheck") {
        try {
          const data = await runCloudEdgeCheck(msg.url);
          webviewView.webview.postMessage({ type: "cloudEdgeCheckResult", data });
        } catch (err) {
          webviewView.webview.postMessage({ type: "cloudEdgeCheckResult", error: String(err.message || err) });
        }
      } else if (msg.type === "cloudSaveKey") {
        const raw = String(msg.apiKey || "").trim();
        if (!raw) {
          await this.context.globalState.update(CLOUD_WATCH_KEY, "");
          webviewView.webview.postMessage({ type: "cloudKeyCleared" });
          return;
        }
        try {
          const validKey = validateProApiKey(raw);
          const data = await listCloudMonitors(validKey);
          await this.context.globalState.update(CLOUD_WATCH_KEY, validKey);
          webviewView.webview.postMessage({ type: "cloudMonitorsResult", data, savedKey: validKey });
        } catch (err) {
          webviewView.webview.postMessage({ type: "cloudMonitorsResult", error: String(err.message || err) });
        }
      } else if (msg.type === "cloudListMonitors") {
        const key = String(msg.apiKey || this.getCloudWatchKey() || "").trim();
        if (!key) {
          webviewView.webview.postMessage({ type: "cloudMonitorsResult", error: "Paste a Pro mcpw_... key first." });
          return;
        }
        try {
          const data = await listCloudMonitors(key);
          webviewView.webview.postMessage({ type: "cloudMonitorsResult", data });
        } catch (err) {
          webviewView.webview.postMessage({ type: "cloudMonitorsResult", error: String(err.message || err) });
        }
      } else if (msg.type === "cloudAddMonitor") {
        const key = String(msg.apiKey || this.getCloudWatchKey() || "").trim();
        try {
          await createCloudMonitor(key, msg.monitor);
          const data = await listCloudMonitors(key);
          webviewView.webview.postMessage({ type: "cloudAddMonitorResult", ok: true, data });
        } catch (err) {
          webviewView.webview.postMessage({ type: "cloudAddMonitorResult", error: String(err.message || err) });
        }
      } else if (msg.type === "cloudDeleteMonitor") {
        const key = String(msg.apiKey || this.getCloudWatchKey() || "").trim();
        try {
          await deleteCloudMonitor(key, msg.id);
          const data = await listCloudMonitors(key);
          webviewView.webview.postMessage({ type: "cloudDeleteMonitorResult", ok: true, data });
        } catch (err) {
          webviewView.webview.postMessage({ type: "cloudDeleteMonitorResult", error: String(err.message || err) });
        }
      }
    });
  }
}

function activate(context) {
  const provider = new McpInspectorViewProvider(context);
  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider("mcpInspector.sidebarView", provider, {
      webviewOptions: { retainContextWhenHidden: true }
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand("mcpInspector.open", async () => {
      await vscode.commands.executeCommand("workbench.view.extension.mcp-inspector");
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand("mcpInspector.probeUrl", async () => {
      const url = await vscode.window.showInputBox({
        prompt: "Enter a Streamable HTTP MCP endpoint URL",
        value: PRESET_SERVERS[0].url
      });
      if (!url) return;
      try {
        const res = await probeMcpServer(url);
        vscode.window.showInformationMessage(
          `MCP OK: ${res.serverInfo.name} ${res.serverInfo.version || ""} (${res.toolCount} tools, ${res.initLatencyMs}ms)`
        );
      } catch (err) {
        vscode.window.showErrorMessage(`MCP probe failed: ${err.message}`);
      }
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand("mcpInspector.copyCursorConfig", async () => {
      const pick = await vscode.window.showQuickPick(
        PRESET_SERVERS.map((s) => ({ label: s.name, description: s.url, server: s })),
        { placeHolder: "Choose a live keyless MCP server to copy Cursor config" }
      );
      if (!pick) return;
      const snippet = generateClientConfig(pick.server.id, pick.server.url, "cursor");
      await vscode.env.clipboard.writeText(snippet);
      vscode.window.showInformationMessage(`Copied Cursor MCP config for ${pick.server.name}.`);
    })
  );
}

function deactivate() {}

module.exports = { activate, deactivate };
