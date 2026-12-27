"use strict";

const vscode = require("vscode");
const {
  PRESET_SERVERS,
  probeMcpServer,
  callMcpTool,
  buildSampleArgs,
  generateClientConfig,
  validateEndpointUrl,
  validateHttpsUrl,
  extractActionableUrls,
  validateProApiKey,
  runCloudEdgeCheck,
  listCloudMonitors,
  createCloudMonitor,
  deleteCloudMonitor,
  createProCheckout,
  activateProCheckout,
  getProStatus
} = require("./core");
const { renderWebviewHtml } = require("./webview");

const SAVED_KEY = "mcpInspector.savedServers";
const CLOUD_WATCH_KEY = "mcpInspector.cloudWatchKey";
const PENDING_CHECKOUT_KEY = "mcpInspector.pendingProCheckout";

function isUnexpiredCheckout(intent) {
  if (!intent || typeof intent !== "object" || !intent.intentId || !intent.claimSecret) {
    return false;
  }
  const expMs = typeof intent.expiresAtUnix === "number"
    ? intent.expiresAtUnix * 1000
    : Date.parse(intent.expiresAt || "");
  return Number.isFinite(expMs) ? expMs > Date.now() + 5000 : true;
}

function publicCheckoutView(intent) {
  if (!isUnexpiredCheckout(intent)) return null;
  return {
    intentId: intent.intentId,
    chain: intent.chain,
    plan: intent.plan,
    receiver: intent.receiver,
    usdcContract: intent.usdcContract || "",
    exactAmountUsdc: intent.exactAmountUsdc,
    exactAmountMicros: intent.exactAmountMicros,
    payerAddress: intent.payerAddress || null,
    createdAt: intent.createdAt || "",
    expiresAt: intent.expiresAt || "",
    expiresAtUnix: intent.expiresAtUnix || null
  };
}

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

  getPendingCheckout() {
    const raw = this.context.globalState.get(PENDING_CHECKOUT_KEY, null);
    return isUnexpiredCheckout(raw) ? raw : null;
  }

  async setPendingCheckout(intent) {
    await this.context.globalState.update(PENDING_CHECKOUT_KEY, intent || null);
  }

  async pushProStatus(webviewView, apiKey) {
    const key = String(apiKey || this.getCloudWatchKey() || "").trim();
    if (!key) {
      webviewView.webview.postMessage({ type: "proStatusResult", data: null });
      return;
    }
    try {
      const status = await getProStatus({ apiKey: key });
      webviewView.webview.postMessage({ type: "proStatusResult", data: status });
    } catch (err) {
      webviewView.webview.postMessage({ type: "proStatusResult", error: String(err.message || err) });
    }
  }

  resolveWebviewView(webviewView) {
    this.view = webviewView;
    webviewView.webview.options = { enableScripts: true };
    webviewView.webview.html = renderWebviewHtml(
      webviewView.webview,
      this.getSaved(),
      this.getCloudWatchKey(),
      publicCheckoutView(this.getPendingCheckout())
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
          const actionLinks = extractActionableUrls(data && data.result);
          webviewView.webview.postMessage({ type: "callResult", data, actionLinks });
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
          const safe = validateHttpsUrl(msg.url);
          await vscode.env.openExternal(vscode.Uri.parse(safe));
        } catch {
          // ignore non-https or invalid URL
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
          await this.pushProStatus(webviewView, validKey);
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
          await this.pushProStatus(webviewView, key);
        } catch (err) {
          webviewView.webview.postMessage({ type: "cloudMonitorsResult", error: String(err.message || err) });
        }
      } else if (msg.type === "proStatus") {
        await this.pushProStatus(webviewView, msg.apiKey);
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
      } else if (msg.type === "proCheckout") {
        try {
          const quote = await createProCheckout({
            chain: msg.chain,
            plan: msg.plan,
            payerAddress: msg.payerAddress
          });
          const record = {
            intentId: quote.intentId,
            claimSecret: quote.claimSecret,
            chain: quote.chain,
            plan: quote.plan,
            receiver: quote.receiver,
            usdcContract: quote.usdcContract || "",
            exactAmountUsdc: quote.exactAmountUsdc,
            exactAmountMicros: quote.exactAmountMicros,
            payerAddress: quote.payerAddress || null,
            createdAt: quote.createdAt || "",
            expiresAt: quote.expiresAt || "",
            expiresAtUnix: quote.expiresAtUnix || null
          };
          await this.setPendingCheckout(record);
          webviewView.webview.postMessage({ type: "proCheckoutResult", data: publicCheckoutView(record) });
        } catch (err) {
          webviewView.webview.postMessage({ type: "proCheckoutResult", error: String(err.message || err) });
        }
      } else if (msg.type === "proClearCheckout") {
        await this.setPendingCheckout(null);
        webviewView.webview.postMessage({ type: "proCheckoutCleared" });
      } else if (msg.type === "proActivate") {
        const pending = this.getPendingCheckout();
        const intentId = String((pending && pending.intentId) || msg.intentId || "").trim();
        const claimSecret = String((pending && pending.claimSecret) || msg.claimSecret || "").trim();
        try {
          const activated = await activateProCheckout({
            intentId,
            claimSecret,
            txHash: msg.txHash
          });
          const validKey = validateProApiKey(activated.apiKey);
          await this.context.globalState.update(CLOUD_WATCH_KEY, validKey);
          await this.setPendingCheckout(null);
          let monitorsData = null;
          try {
            monitorsData = await listCloudMonitors(validKey);
          } catch {
            monitorsData = null;
          }
          webviewView.webview.postMessage({
            type: "proActivateResult",
            ok: true,
            activated: {
              apiKey: validKey,
              plan: activated.plan,
              chain: activated.chain,
              expiresAt: activated.expiresAt,
              maxMonitors: activated.maxMonitors
            },
            monitorsData
          });
          await this.pushProStatus(webviewView, validKey);
        } catch (err) {
          webviewView.webview.postMessage({ type: "proActivateResult", error: String(err.message || err) });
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
