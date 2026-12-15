# MCP Inspector & Client — Streamable HTTP Tester

Inspect, test, and benchmark any **Model Context Protocol (MCP 2025-03-26 / 2024-11-05)** Streamable HTTP server right inside **Cursor, Windsurf, VSCodium, VS Code, Trae, and Theia** — with zero runtime dependencies.

## Features

- **Instant Streamable HTTP Handshake & Profiler**: Runs `initialize` and `tools/list`, measuring exact round-trip latency in ms and supporting both JSON and `text/event-stream` (SSE) MCP responses.
- **Interactive Tool Runner**: Automatically generates starter JSON arguments from each tool's `inputSchema`, executes `tools/call` live, and lets you copy formatted JSON responses in one click.
- **1-Click IDE Config Generator**: Export ready-to-paste config snippets for **Cursor (`mcp.json`)**, **VS Code (`.vscode/mcp.json`)**, **Claude Desktop**, and **Codex CLI (`config.toml`)**.
- **Custom & Authenticated Servers**: Save up to 12 custom MCP URLs locally and pass optional `Bearer` headers for private endpoints.
- **5 Built-In Live Keyless MCP Presets** (zero signup, zero API key):
  - **Sharp Radar + OracleWatch** (`https://sharp.monis.dpdns.org/mcp`) — Polymarket whale clusters & live UMA Optimistic Oracle disputes
  - **CrossArb** (`https://arb.monis.dpdns.org/mcp`) — Polymarket × Kalshi cross-venue arbitrage net of taker fees
  - **FundingRadar** (`https://funding.monis.dpdns.org/mcp`) — 7-venue perpetual funding-rate spreads
  - **LoopGuard** (`https://yield.monis.dpdns.org/mcp`) — Pendle PT × Morpho leveraged yield & utilization kink alerts
  - **AgentRoute v2.1** (`https://route.monis.dpdns.org/mcp`) — 59-chain bridge (Relay.link + deBridge DLN) & CoW MEV-protected swap quotes

## Commands

- `MCP Inspector: Open Inspector Sidebar`
- `MCP Inspector: Probe Remote MCP URL`
- `MCP Inspector: Copy Cursor / VS Code MCP Config`

## Privacy & Security

- Zero telemetry, zero analytics, zero runtime npm dependencies.
- Requests go strictly from your editor to the MCP endpoint URL you choose.

## License

MIT — built by [Moni Suite](https://monis.dpdns.org).
