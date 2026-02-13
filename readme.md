# Bankr Agent — Remote MCP Server

A remote [Model Context Protocol (MCP)](https://modelcontextprotocol.io/) server that connects any MCP-compatible client to the **Bankr Agent API** for crypto trading, market analysis, and Polymarket predictions.

Deploy it once, then plug it into Claude, Poke, or any MCP client — no local setup needed.

> Inspired by the official [Bankr stdio MCP server](https://github.com/BankrBot/claude-plugins/tree/main/bankr-agent/mcp-server). This project wraps the same Bankr Agent API as a **remote** HTTP server so you can deploy it once and connect from anywhere — no local process required.

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FAvinashNayak27%2Fbankr-remote-mcp-server)

---

## Tools

| Tool | Description |
|---|---|
| `bankr_agent_submit_prompt` | Submit a prompt for crypto trading, market analysis, or Polymarket predictions. Returns a job ID. |
| `bankr_agent_get_job_status` | Poll a job by ID. Status: `pending`, `processing`, `completed`, `failed`, `cancelled`. |
| `bankr_agent_cancel_job` | Cancel a running job. |
| `bankr_get_agent_details` | Get your Bankr agent's wallets, social accounts, referral code, and leaderboard rank. |

---

## Getting Started

### 1. Get a Bankr API Key

1. Go to [**bankr.bot/api**](https://bankr.bot/api)
2. Create a **new API key**
3. Enable **Agent API** for the key

### 2. Deploy the Server

Click the **Deploy with Vercel** button above (or deploy to any Node.js hosting provider).

After deployment you will have a public URL — e.g. `https://your-app.vercel.app`.

### 3. Connect Your MCP Client

Your MCP endpoint is:

```
<your-deployed-url>/mcp
```

Authentication is via the `Authorization` header using your Bankr API key.

---

## Client Configuration

### Cursor / Windsurf / Claude Desktop (JSON config)

Add the following to your MCP client settings:

```json
{
  "mcpServers": {
    "bankr": {
      "url": "https://your-app.vercel.app/mcp",
      "headers": {
        "Authorization": "Bearer <your-bankr-api-key>"
      }
    }
  }
}
```

### Claude CLI

```bash
claude mcp add --transport http bankr "https://your-app.vercel.app/mcp" \
  --header "Authorization: Bearer <your-bankr-api-key>"
```

### Any Other MCP Client

Point the client at the `/mcp` endpoint with an `Authorization: Bearer <key>` header. The server speaks the standard [Streamable HTTP transport](https://modelcontextprotocol.io/specification/2025-03-26/basic/transports#streamable-http).

---

## Running Locally

```bash
# Install dependencies
bun install

# Build
bun run build

# Start the server (default port 3000)
bun run start
```

Then use `http://localhost:3000/mcp` as your MCP endpoint.

### Environment Variables

| Variable | Default | Description |
|---|---|---|
| `PORT` | `3000` | Port the server listens on |
| `BANKR_API_URL` | `https://api.bankr.bot` | Bankr API base URL |

---

## Example Prompts

Once connected, try asking your AI assistant:

- *"What is the price of Bitcoin?"*
- *"Buy $50 of ETH on Base"*
- *"Bet $5 on the Eagles to win"*
- *"Show me my Bankr agent details"*

---
