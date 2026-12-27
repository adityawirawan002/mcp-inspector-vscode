# Changelog

## 1.3.5 — 2026-12-27
- Added **Actionable Execution URLs Bar** in the Tool Result Panel: recursively extracts up to 6 deduplicated, strictly `https://`-allowlisted execution links (`quickTradeUrl`, `copyWhaleUrl`, `executeUrl`, `corridorUrl`, `swapUrl`, `fundingUrl`, `perpsTradeUrl`, `tradePolymarketUrl`, `terminalUrl`, `scannerUrl`, `simulatorUrl`, `bridgeUrl`, plus top-level / `paid.url`) from JSON `tools/call` outputs (`result.content[0].text` or `result.structuredContent`) and renders safe pure-DOM action pills that open externally via `vscode.env.openExternal` (with strict host-side `https://` validation).
- Added **SOLQUANT-402 (x402)** (`https://x402.monis.dpdns.org/mcp`, 12-tool Solana & Perps Quant x402 MCP) to complete all **8/8** live Streamable HTTP MCP presets.
- Synced README & metadata with latest verified CLI/SDK releases (`@moni73/sharp-poly-cli@1.4.2`, `@moni73/solana-rug-swap-mcp@1.0.2`, `@moni73/defi-agent-tools@1.3.1`) and documented the 2 live Hugging Face Open Datasets (`Moni73/polymarket-whale-uma-perps-snapshot` & `Moni73/solana-rug-safety-and-defi-funding-snapshot`).

## 1.3.4 — 2026-12-25
- Synced all 6 Official DeFi MCP preset descriptions with live Wave 11–20 capabilities: **Sharp Polymarket** (11 tools incl. **89 Perps** `/perps` & **Copy Whales** `/copy-whales`), **Solana Rug-Swap** (Top-50 Solana Rug-Shield), **AgentRoute 59-Chain** (40 Bridge Corridors), **FundingRadar** (8-Venue), **CrossArb**, and **LoopGuard**.
- Added footer quick links to [`adityawirawan002.github.io/defi-agent-tools/`](https://adityawirawan002.github.io/defi-agent-tools/) and [`sharp.monis.dpdns.org/perps`](https://sharp.monis.dpdns.org/perps), plus README links for `@moni73/sharp-poly-cli@1.4.0`, `@moni73/defi-agent-tools@1.2.0`, and [`huggingface.co/Moni73`](https://huggingface.co/Moni73).

## 1.3.3 — 2026-12-25
- Added **Solana Rug-Swap** (`https://swap.monis.dpdns.org/mcp`) as a 1-click keyless Official MCP preset alongside **Sharp Polymarket** (`https://sharp.monis.dpdns.org/mcp`) and **AgentRoute 59-Chain** (`https://route.monis.dpdns.org/mcp`) — now **7 live keyless MCP presets**.
- Added quick link to [`adityawirawan002/defi-agent-skills`](https://github.com/adityawirawan002/defi-agent-skills) in the sidebar footer and README.

## 1.3.1 — 2026-12-15
- Added **Arbitrum One Native USDC** (`arbitrum`) as a 3rd payment rail alongside Base and Solana in the in-IDE 2-step Pro Checkout panel.
- Added live **`GET /api/pro/status`** key health badge (`Pro Active: <plan> (<chain>) — <daysRemaining>d left`) inside the optional **Cloud Watch** tab on hydrate, key save, refresh, and activation.
- Free default **Inspector** tab remains 100% clean and unobstructed.

## 1.3.0 — 2026-12-15
- Added **Native In-IDE 2-Step Pro USDC Checkout** inside the optional **Cloud Watch** tab (`$2/7d`, `$5/30d`, or `$12/90d` Base/Solana USDC) — generate an exact 6-decimal bound quote, persist the pending session across VS Code restarts, verify your on-chain `txHash`, and auto-activate your `mcpw_...` key without leaving the IDE.
- Hardened Webview CSP to strict per-render cryptographic `nonce` for both scripts and styles (`style-src 'nonce-...'`, `script-src 'nonce-...'`) with zero `innerHTML` and zero inline `style=` attributes.
- Free default **Inspector** tab remains 100% clean, fast, and unobstructed.

## 1.2.0 — 2026-12-15
- Added **Moni Watch Cloud (DevOps)** (`https://monitor.monis.dpdns.org/mcp`) as **Preset #1** (6 live keyless MCP presets total) with free DevOps tools for Webhook Catcher, HTTP Security Probe, DNS/DMARC Audit, Page Diff, and URL-to-Markdown Reader.
- Clarified in the optional **Cloud Watch** tab that the same optional Pro key (`$5/30d` or `$12/90d` USDC at `monitor.monis.dpdns.org/#pro`) also unlocks 24×7 HTTP uptime, Cron heartbeats, Webhook forwarding, Page Diff, and Hosted Status Pages — while keeping the default free Inspector tab 100% unobstructed.

## 1.1.0 — 2026-12-15
- Added optional **Cloud Watch** tab (keeping the default local Inspector 100% unobstructed with zero popups or modals).
- **1-Click Free Edge Check**: Probe any public HTTPS MCP server from Cloudflare edge via `monitor.monis.dpdns.org/api/check` to verify public reachability and inspect its deterministic `tools/list` SHA-256 `schemaHash`.
- **Optional Pro 24x7 Uptime & Schema-Drift Watch (`$5/30d` or `$12/90d` Base/Solana USDC, zero signup/KYC)**: Paste an `mcpw_...` key directly inside the Cloud Watch tab to view, add, and delete live monitors with Discord, Slack, Telegram, or JSON webhook alerts.

## 1.0.0 — 2026-12-15
- Initial release of MCP Inspector & Client for Open VSX / VS Code / Cursor / Windsurf.
- Streamable HTTP MCP 2025-03-26 `initialize`, `tools/list`, and interactive `tools/call` runner with JSON + SSE response parsing.
- One-click config export for Cursor, VS Code, Claude Desktop, and Codex CLI.
- Five pre-loaded live keyless MCP presets (Sharp OracleWatch, CrossArb, FundingRadar, LoopGuard, AgentRoute v2.1).
