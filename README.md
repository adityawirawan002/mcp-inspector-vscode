# MCP Inspector & Client — Streamable HTTP Tester

Inspect, test, and benchmark any **Model Context Protocol (MCP 2025-03-26 / 2024-11-05)** Streamable HTTP server right inside **Cursor, Windsurf, VSCodium, VS Code, Trae, and Theia** — with zero runtime dependencies.

## Features

- **Instant Streamable HTTP Handshake & Profiler**: Runs `initialize` and `tools/list`, measuring exact round-trip latency in ms and supporting both JSON and `text/event-stream` (SSE) MCP responses.
- **Interactive Tool Runner**: Automatically generates starter JSON arguments from each tool's `inputSchema`, executes `tools/call` live, and lets you copy formatted JSON responses in one click.
- **Actionable Execution URLs Bar**: Automatically detects JSON tool outputs (`result.content[0].text` or `result.structuredContent`) and renders up to 6 deduplicated, strictly `https://`-allowlisted 1-click external action pills (`quickTradeUrl`, `copyWhaleUrl`, `executeUrl`, `corridorUrl`, `swapUrl`, `fundingUrl`, `perpsTradeUrl`, `tradePolymarketUrl`, `terminalUrl`, `scannerUrl`, `simulatorUrl`, `bridgeUrl`, and top-level or `paid.url`) right above the JSON output panel.
- **1-Click IDE Config Generator**: Export ready-to-paste config snippets for **Cursor (`mcp.json`)**, **VS Code (`.vscode/mcp.json`)**, **Claude Desktop**, and **Codex CLI (`config.toml`)**.
- **Custom & Authenticated Servers**: Save up to 12 custom MCP URLs locally and pass optional `Bearer` headers for private endpoints.
- **Cloud Watch Tab (Free Edge Check + Optional Pro 24×7 Alerts)**:
  - **100% Free Edge Check**: Test any public HTTPS MCP server from Cloudflare edge (`monitor.monis.dpdns.org`) to confirm reachability and compute a deterministic `tools/list` SHA-256 `schemaHash` — no signup, no key.
  - **Optional Pro 24×7 Uptime & Schema-Drift Watch** (`$5 / 30d` or `$12 / 90d` Base/Solana USDC at `https://monitor.monis.dpdns.org/#pro`, zero signup/KYC): Paste an `mcpw_...` key to view, add, and delete live 10-minute cloud monitors with Discord, Slack, Telegram, or JSON webhook alerts right inside your editor. The same Pro key also unlocks **24×7 HTTP uptime, Cron heartbeats, Webhook forwarding, Page Diff, and Hosted Status Pages**.
- **8 Built-In Live Keyless Official MCP Presets** (zero signup, zero API key — 1-click connect inside the Inspector sidebar):
  - **Moni Watch Cloud (DevOps)** (`https://monitor.monis.dpdns.org/mcp`) — Free keyless DevOps MCP tools: Webhook Catcher, HTTP Security Probe, DNS/DMARC Audit, Page Diff, and URL-to-Markdown Reader
  - **Sharp Polymarket** (`https://sharp.monis.dpdns.org/mcp`, Official MCP `io.github.adityawirawan002/sharp-polymarket`, CLI `npx @moni73/sharp-poly-cli@1.4.2`) — 11 tools including **89 Perps** ([`/perps`](https://sharp.monis.dpdns.org/perps)), **Copy Whales** ([`/copy-whales`](https://sharp.monis.dpdns.org/copy-whales)), Polymarket CLOB V2 order builder, whale clusters & live UMA Optimistic Oracle disputes
  - **Solana Rug-Swap** (`https://swap.monis.dpdns.org/mcp`, Official MCP `io.github.adityawirawan002/solana-rug-swap`, CLI `npx @moni73/solana-rug-swap-mcp@1.0.2`) — **Top-50 Solana Rug-Shield** safety scanner ([`swap.monis.dpdns.org`](https://swap.monis.dpdns.org)) + Jupiter Ultra V2 swap quotes & plans
  - **AgentRoute 59-Chain** (`https://route.monis.dpdns.org/mcp`, Official MCP `io.github.adityawirawan002/agentroute`, Widget `npx @moni73/swap-widget`) — 59-chain routing across **40 Bridge Corridors** (Relay.link + deBridge DLN) & CoW MEV-protected swap quotes
  - **CrossArb** (`https://arb.monis.dpdns.org/mcp`) — Polymarket × Kalshi cross-venue arbitrage net of taker fees
  - **FundingRadar** (`https://funding.monis.dpdns.org/mcp`) — **8-venue** perpetual funding-rate spreads
  - **LoopGuard** (`https://yield.monis.dpdns.org/mcp`) — Pendle PT × Morpho leveraged yield & utilization kink alerts
  - **SOLQUANT-402 (x402)** (`https://x402.monis.dpdns.org/mcp`) — 12-tool Solana & Perps Quant x402 MCP (`perps_hedge`, `pmamm_quote`, `pq_audit`, `swap_route`, `token_safety`, `token_verdict`, `wallet_risk`, `smart_money`, `web_extract`, `polymarket_intel`, `github_intel`, `sol_price`)

## Agent Skills & CLI Ecosystem

- **DeFi Agent Tools Portal & SDK**: [`adityawirawan002.github.io/defi-agent-tools/`](https://adityawirawan002.github.io/defi-agent-tools/) · `npx @moni73/defi-agent-tools@1.3.1`
- **Sharp 89-Market Perps & Copy Whales**: [`sharp.monis.dpdns.org/perps`](https://sharp.monis.dpdns.org/perps) · [`sharp.monis.dpdns.org/copy-whales`](https://sharp.monis.dpdns.org/copy-whales) · `npx @moni73/sharp-poly-cli@1.4.2`
- **Solana Rug-Swap CLI & MCP**: [`swap.monis.dpdns.org`](https://swap.monis.dpdns.org) · `npx @moni73/solana-rug-swap-mcp@1.0.2`
- **DeFi Agent Skills Pack**: [`adityawirawan002/defi-agent-skills`](https://github.com/adityawirawan002/defi-agent-skills) — ready-to-install agent skills for Polymarket CLOB V2, Solana Rug-Shield swaps, and 59-chain cross-chain routing.
- **Hugging Face Open Datasets & Spaces**: [`huggingface.co/Moni73`](https://huggingface.co/Moni73)
  - [`Moni73/polymarket-whale-uma-perps-snapshot`](https://huggingface.co/datasets/Moni73/polymarket-whale-uma-perps-snapshot) — Live Polymarket whale clusters, UMA Optimistic Oracle disputes, and 89-market perps funding snapshots
  - [`Moni73/solana-rug-safety-and-defi-funding-snapshot`](https://huggingface.co/datasets/Moni73/solana-rug-safety-and-defi-funding-snapshot) — Top-50 Solana Rug-Shield safety scores and 8-venue DeFi perpetual funding-rate snapshots

## Commands

- `MCP Inspector: Open Inspector Sidebar`
- `MCP Inspector: Probe Remote MCP URL`
- `MCP Inspector: Copy Cursor / VS Code MCP Config`

## Privacy & Security

- Zero telemetry, zero analytics, zero runtime npm dependencies.
- Local Inspector requests go strictly from your editor to the MCP endpoint URL you choose.
- Cloud Watch requests are sent to `https://monitor.monis.dpdns.org` only when you explicitly click **Run Free Edge Check** or connect a Pro `mcpw_...` key.

## License

MIT — built by [Moni Suite](https://monis.dpdns.org).
