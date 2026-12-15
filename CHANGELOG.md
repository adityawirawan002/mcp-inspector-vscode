# Changelog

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
