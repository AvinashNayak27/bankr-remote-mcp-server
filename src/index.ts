#!/usr/bin/env node

import { randomUUID } from "node:crypto";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  isInitializeRequest,
} from "@modelcontextprotocol/sdk/types.js";
import cors from "cors";
import express from "express";
import type { Request, Response } from "express";

// Configuration
const API_URL = process.env.BANKR_API_URL || "https://api.bankr.bot";
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

// Types
interface PromptResponse {
  success: boolean;
  jobId?: string;
  status?: string;
  message?: string;
  error?: string;
}

interface StatusUpdate {
  message: string;
  timestamp: string;
}

interface Transaction {
  type: string;
  metadata?: {
    transaction?: {
      chainId: number;
      to: string;
      data: string;
      gas?: string;
      value?: string;
    };
    humanReadableMessage?: string;
    inputTokenTicker?: string;
    outputTokenTicker?: string;
    inputTokenAmount?: string;
    outputTokenAmount?: string;
  };
}

interface RichData {
  type: string;
  base64?: string;
  url?: string;
}

interface JobStatusResponse {
  success: boolean;
  jobId: string;
  status: "pending" | "processing" | "completed" | "failed" | "cancelled";
  prompt: string;
  response?: string;
  transactions?: Transaction[];
  richData?: RichData[];
  statusUpdates?: StatusUpdate[];
  error?: string;
  createdAt: string;
  completedAt?: string;
  processingTime?: number;
  startedAt?: string;
  cancelledAt?: string;
}

interface AgentWallet {
  chain: string;
  address: string;
}

interface AgentSocialAccount {
  platform: string;
  username: string;
}

interface BankrClub {
  active: boolean;
  subscriptionType?: string;
  renewOrCancelOn?: number;
}

interface AgentLeaderboard {
  score: number;
  rank: number;
}

interface AgentDetails {
  success: boolean;
  wallets?: AgentWallet[];
  socialAccounts?: AgentSocialAccount[];
  refCode?: string;
  bankrClub?: BankrClub;
  leaderboard?: AgentLeaderboard;
}



// API Client Functions
async function submitPrompt(
  prompt: string,
  apiKey: string,
): Promise<PromptResponse> {
  const response = await fetch(`${API_URL}/agent/prompt`, {
    method: "POST",
    headers: {
      "x-api-key": apiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ prompt }),
  });

  if (!response.ok) {
    if (response.status === 401) {
      throw new Error(
        "The Bankr API key is invalid or inactive. Check that the key is correct and has 'Agent API' enabled.",
      );
    }
    const errorText = await response.text();
    throw new Error(`API request failed: ${response.status} - ${errorText}`);
  }

  return response.json();
}

async function getJobStatus(
  jobId: string,
  apiKey: string,
): Promise<JobStatusResponse> {
  const response = await fetch(`${API_URL}/agent/job/${jobId}`, {
    method: "GET",
    headers: {
      "x-api-key": apiKey,
    },
  });

  if (!response.ok) {
    if (response.status === 401) {
      throw new Error(
        "The Bankr API key is invalid or inactive. Check that the key is correct and has 'Agent API' enabled.",
      );
    }
    const errorText = await response.text();
    throw new Error(`API request failed: ${response.status} - ${errorText}`);
  }

  return response.json();
}

async function cancelJob(
  jobId: string,
  apiKey: string,
): Promise<JobStatusResponse> {
  const response = await fetch(`${API_URL}/agent/job/${jobId}/cancel`, {
    method: "POST",
    headers: {
      "x-api-key": apiKey,
      "Content-Type": "application/json",
    },
  });

  if (!response.ok) {
    if (response.status === 401) {
      throw new Error(
        "The Bankr API key is invalid or inactive. Check that the key is correct and has 'Agent API' enabled.",
      );
    }
    const errorText = await response.text();
    throw new Error(`API request failed: ${response.status} - ${errorText}`);
  }

  return response.json();
}

async function getAgentDetails(apiKey: string): Promise<AgentDetails> {
  const response = await fetch(`${API_URL}/agent/me`, {
    method: "GET",
    headers: {
      "x-api-key": apiKey,
    },
  });

  if (!response.ok) {
    if (response.status === 401) {
      throw new Error(
        "The Bankr API key is invalid or inactive. Check that the key is correct and has 'Agent API' enabled.",
      );
    }
    const errorText = await response.text();
    throw new Error(`API request failed: ${response.status} - ${errorText}`);
  }

  return response.json();
}

// Format agent details for display
function formatAgentDetails(details: AgentDetails): string {
  const lines: string[] = [];

  if (details.wallets && details.wallets.length > 0) {
    lines.push("Wallets:");
    for (const wallet of details.wallets) {
      lines.push(`  - ${wallet.chain}: ${wallet.address}`);
    }
  }

  if (details.socialAccounts && details.socialAccounts.length > 0) {
    lines.push("\nSocial Accounts:");
    for (const account of details.socialAccounts) {
      lines.push(`  - ${account.platform}: ${account.username}`);
    }
  }

  if (details.refCode) {
    lines.push(`\nReferral Code: ${details.refCode}`);
  }

  if (details.bankrClub) {
    lines.push("\nBankr Club:");
    lines.push(`  Active: ${details.bankrClub.active}`);
    if (details.bankrClub.subscriptionType) {
      lines.push(`  Subscription: ${details.bankrClub.subscriptionType}`);
    }
    if (details.bankrClub.renewOrCancelOn) {
      lines.push(
        `  Renew/Cancel On: ${new Date(details.bankrClub.renewOrCancelOn).toISOString()}`,
      );
    }
  }

  if (details.leaderboard) {
    lines.push("\nLeaderboard:");
    lines.push(`  Score: ${details.leaderboard.score}`);
    lines.push(`  Rank: ${details.leaderboard.rank}`);
  }

  return lines.join("\n");
}

// Format job status for display
function formatJobStatus(status: JobStatusResponse): string {
  const lines: string[] = [];

  lines.push(`Job ID: ${status.jobId}`);
  lines.push(`Status: ${status.status}`);
  lines.push(`Prompt: ${status.prompt}`);

  if (status.statusUpdates && status.statusUpdates.length > 0) {
    lines.push("\nStatus Updates:");
    for (const update of status.statusUpdates) {
      lines.push(`  - ${update.message}`);
    }
  }

  if (status.response) {
    lines.push(`\nResponse:\n${status.response}`);
  }

  if (status.transactions && status.transactions.length > 0) {
    lines.push("\nTransactions:");
    for (const tx of status.transactions) {
      if (tx.metadata?.humanReadableMessage) {
        lines.push(`  - ${tx.metadata.humanReadableMessage}`);
      } else {
        lines.push(`  - ${tx.type}`);
      }
    }
  }

  if (status.error) {
    lines.push(`\nError: ${status.error}`);
  }

  if (status.processingTime) {
    lines.push(`\nProcessing time: ${status.processingTime}ms`);
  }

  return lines.join("\n");
}

// Extract API key from Authorization header (supports "Bearer <key>" or raw key)
function extractApiKey(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader) return null;
  if (authHeader.startsWith("Bearer ")) return authHeader.slice(7);
  return authHeader;
}

// Create MCP Server with the given API key baked into tool handlers
function createMcpServer(apiKey: string): Server {
  const server = new Server(
    {
      name: "bankr-agent-api",
      version: "0.1.0",
    },
    {
      capabilities: {
        tools: {},
      },
    },
  );

  // List available tools
  server.setRequestHandler(ListToolsRequestSchema, async () => {
    return {
      tools: [
        {
          name: "bankr_agent_submit_prompt",
          description:
            "Submit a prompt to the Bankr API for crypto trading, market analysis, or Polymarket predictions. Returns a job ID that can be used to check status.",
          inputSchema: {
            type: "object" as const,
            properties: {
              prompt: {
                type: "string",
                description:
                  "The prompt to send to Bankr (e.g., 'Buy $50 of ETH on Base', 'What is the price of Bitcoin?', 'Bet $5 on the Eagles to win')",
              },
            },
            required: ["prompt"],
          },
        },
        {
          name: "bankr_agent_get_job_status",
          description:
            "Get the status of a Bankr job. Use this to poll for results after submitting a prompt. Status can be: pending, processing, completed, failed, or cancelled.",
          inputSchema: {
            type: "object" as const,
            properties: {
              job_id: {
                type: "string",
                description:
                  "The job ID returned from bankr_agent_submit_prompt",
              },
            },
            required: ["job_id"],
          },
        },
        {
          name: "bankr_agent_cancel_job",
          description:
            "Cancel a running Bankr job. Use this if the user wants to stop a job that is still processing.",
          inputSchema: {
            type: "object" as const,
            properties: {
              job_id: {
                type: "string",
                description: "The job ID to cancel",
              },
            },
            required: ["job_id"],
          },
        },
        {
          name: "bankr_get_agent_details",
          description: "Get the details of the Bankr agent.",
          inputSchema: {
            type: "object" as const,
            properties: {},
            required: [],
          },
        },
      ],
    };
  });

  // Handle tool calls — uses `apiKey` from the closure
  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;

    try {
      switch (name) {
        case "bankr_agent_submit_prompt": {
          const prompt = args?.prompt as string;
          if (!prompt) {
            throw new Error("prompt is required");
          }

          const result = await submitPrompt(prompt, apiKey);

          if (!result.success) {
            return {
              content: [
                {
                  type: "text",
                  text: `Failed to submit prompt: ${result.error || result.message || "Unknown error"}`,
                },
              ],
              isError: true,
            };
          }

          return {
            content: [
              {
                type: "text",
                text: `Prompt submitted successfully.\n\nJob ID: ${result.jobId}\nStatus: ${result.status || "pending"}\n\nUse bankr_agent_get_job_status with this job ID to check for results. Poll every 2 seconds until status is "completed", "failed", or "cancelled".`,
              },
            ],
          };
        }

        case "bankr_agent_get_job_status": {
          const jobId = args?.job_id as string;
          if (!jobId) {
            throw new Error("job_id is required");
          }

          const status = await getJobStatus(jobId, apiKey);

          return {
            content: [
              {
                type: "text",
                text: formatJobStatus(status),
              },
            ],
          };
        }

        case "bankr_agent_cancel_job": {
          const jobId = args?.job_id as string;
          if (!jobId) {
            throw new Error("job_id is required");
          }

          const result = await cancelJob(jobId, apiKey);

          return {
            content: [
              {
                type: "text",
                text: `Job cancelled.\n\n${formatJobStatus(result)}`,
              },
            ],
          };
        }

        case "bankr_get_agent_details": {
          const result = await getAgentDetails(apiKey);
          return {
            content: [
              {
                type: "text",
                text: formatAgentDetails(result),
              },
            ],
          };
        }

        default:
          throw new Error(`Unknown tool: ${name}`);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return {
        content: [
          {
            type: "text",
            text: `Error: ${message}`,
          },
        ],
        isError: true,
      };
    }
  });

  return server;
}

// Express app setup
const app = express();
app.use(express.json());
app.use(
  cors({
    exposedHeaders: ["Mcp-Session-Id"],
    origin: "*",
  }),
);

// Map to store transports by session ID
const transports: Record<string, StreamableHTTPServerTransport> = {};

// MCP POST endpoint — handles initialization and subsequent requests
app.post("/mcp", async (req: Request, res: Response) => {
  const apiKey = extractApiKey(req);
  if (!apiKey) {
    res.status(401).json({
      jsonrpc: "2.0",
      error: {
        code: -32000,
        message:
          "Authorization header with API key is required. Use 'Authorization: Bearer <your-bankr-api-key>'",
      },
      id: null,
    });
    return;
  }

  const sessionId = req.headers["mcp-session-id"] as string | undefined;

  try {
    let transport: StreamableHTTPServerTransport;

    if (sessionId && transports[sessionId]) {
      // Reuse existing transport for this session
      transport = transports[sessionId];
    } else if (!sessionId && isInitializeRequest(req.body)) {
      // New initialization request — create transport and server
      transport = new StreamableHTTPServerTransport({
        sessionIdGenerator: () => randomUUID(),
        onsessioninitialized: (sid) => {
          console.log(`Session initialized: ${sid}`);
          transports[sid] = transport;
        },
      });

      // Clean up on close
      transport.onclose = () => {
        const sid = transport.sessionId;
        if (sid && transports[sid]) {
          console.log(`Transport closed for session ${sid}`);
          delete transports[sid];
        }
      };

      // Create a new MCP server with the API key from this request
      const server = createMcpServer(apiKey);
      await server.connect(transport);
      await transport.handleRequest(req, res, req.body);
      return;
    } else {
      // Invalid request — no session ID or not an initialization request
      res.status(400).json({
        jsonrpc: "2.0",
        error: {
          code: -32000,
          message: "Bad Request: No valid session ID provided",
        },
        id: null,
      });
      return;
    }

    // Handle request with existing transport
    await transport.handleRequest(req, res, req.body);
  } catch (error) {
    console.error("Error handling MCP request:", error);
    if (!res.headersSent) {
      res.status(500).json({
        jsonrpc: "2.0",
        error: {
          code: -32603,
          message: "Internal server error",
        },
        id: null,
      });
    }
  }
});

// MCP GET endpoint — SSE streams for server-to-client notifications
app.get("/mcp", async (req: Request, res: Response) => {
  const sessionId = req.headers["mcp-session-id"] as string | undefined;
  if (!sessionId || !transports[sessionId]) {
    res.status(400).send("Invalid or missing session ID");
    return;
  }

  const transport = transports[sessionId];
  await transport.handleRequest(req, res);
});

// MCP DELETE endpoint — session termination
app.delete("/mcp", async (req: Request, res: Response) => {
  const sessionId = req.headers["mcp-session-id"] as string | undefined;
  if (!sessionId || !transports[sessionId]) {
    res.status(400).send("Invalid or missing session ID");
    return;
  }

  console.log(`Session termination request for ${sessionId}`);

  try {
    const transport = transports[sessionId];
    await transport.handleRequest(req, res);
  } catch (error) {
    console.error("Error handling session termination:", error);
    if (!res.headersSent) {
      res.status(500).send("Error processing session termination");
    }
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`Bankr Agent MCP server listening on port ${PORT}`);
  console.log(`MCP endpoint: http://localhost:${PORT}/mcp`);
});

// Graceful shutdown
process.on("SIGINT", async () => {
  console.log("Shutting down server...");
  for (const sessionId in transports) {
    try {
      console.log(`Closing transport for session ${sessionId}`);
      await transports[sessionId].close();
      delete transports[sessionId];
    } catch (error) {
      console.error(`Error closing transport for session ${sessionId}:`, error);
    }
  }
  console.log("Server shutdown complete");
  process.exit(0);
});
