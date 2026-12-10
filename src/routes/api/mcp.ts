import { createFileRoute } from "@tanstack/react-router";

type JsonRpcId = string | number | null;

function rpcResult(id: JsonRpcId, result: unknown): Response {
  return Response.json({ jsonrpc: "2.0", id, result });
}

function rpcError(id: JsonRpcId, code: number, message: string, status = 200): Response {
  return Response.json({ jsonrpc: "2.0", id, error: { code, message } }, { status });
}

function toolText(data: unknown): unknown {
  return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }], isError: false };
}

const TOOLS = [
  {
    name: "list_scenarios",
    description: "List scenarios in the authenticated SUNNYWORK workspace.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "get_scenario",
    description: "Get one scenario (modules, edges, schedule) by id.",
    inputSchema: { type: "object", properties: { id: { type: "string" } }, required: ["id"] },
  },
  {
    name: "list_executions",
    description: "List recent execution summaries for the workspace.",
    inputSchema: { type: "object", properties: { limit: { type: "number" } } },
  },
  {
    name: "list_datastores",
    description: "List data stores and their record counts.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "search_knowledge",
    description: "Search indexed knowledge chunks in the workspace data stores.",
    inputSchema: {
      type: "object",
      properties: { query: { type: "string" }, store: { type: "string" }, limit: { type: "number" } },
      required: ["query"],
    },
  },
];

export const Route = createFileRoute("/api/mcp")({
  server: {
    handlers: {
      GET: async () => Response.json({ ok: true, name: "sunnywork", transport: "stateless-json-rpc", auth: "Bearer sk_sunny_… API key or session cookie" }),
      POST: async ({ request }) => {
        const { authenticateRequest } = await import("@/lib/make/api-keys.server");
        const authUser = await authenticateRequest(request);
        let body: { id?: JsonRpcId; method?: string; params?: Record<string, unknown> } = {};
        try {
          body = (await request.json()) as typeof body;
        } catch {
          return rpcError(null, -32700, "Parse error", 400);
        }
        const id: JsonRpcId = body.id ?? null;
        if (!authUser) return rpcError(id, -32001, "Unauthorized: provide a valid SUNNYWORK API key (Authorization: Bearer sk_sunny_…)", 401);

        if (body.method === "initialize") {
          const requested = typeof body.params?.protocolVersion === "string" ? body.params.protocolVersion : "2025-03-26";
          return rpcResult(id, {
            protocolVersion: requested,
            capabilities: { tools: {} },
            serverInfo: { name: "sunnywork", version: "1.0.0" },
          });
        }
        if (body.method === "ping" || body.method === "notifications/initialized") return rpcResult(id, {});
        if (body.method === "tools/list") return rpcResult(id, { tools: TOOLS });
        if (body.method !== "tools/call") return rpcError(id, -32601, `Method not found: ${body.method || ""}`);

        const name = typeof body.params?.name === "string" ? body.params.name : "";
        const args = (body.params?.arguments || {}) as Record<string, unknown>;
        const { getSql } = await import("@/lib/db");
        const { loadUserSnapshot } = await import("@/lib/make/workspace.server");
        const snapshot = await loadUserSnapshot(await getSql(), authUser.userId);
        if (!snapshot) return rpcResult(id, { content: [{ type: "text", text: "No workspace snapshot saved yet." }], isError: true });
        const payload = snapshot.payload;
        const read = await import("@/lib/make/api-read.server");

        switch (name) {
          case "list_scenarios":
            return rpcResult(id, toolText(read.scenarioSummaries(payload)));
          case "get_scenario": {
            const scenarioId = typeof args.id === "string" ? args.id : "";
            const detail = read.scenarioDetail(payload, scenarioId);
            return detail ? rpcResult(id, toolText(detail)) : rpcResult(id, { content: [{ type: "text", text: `Scenario not found: ${scenarioId}` }], isError: true });
          }
          case "list_executions":
            return rpcResult(id, toolText(read.executionSummaries(payload, typeof args.limit === "number" ? args.limit : 10)));
          case "list_datastores":
            return rpcResult(id, toolText(read.datastoreSummaries(payload)));
          case "search_knowledge": {
            const query = typeof args.query === "string" ? args.query : "";
            if (!query.trim()) return rpcResult(id, { content: [{ type: "text", text: "query is required" }], isError: true });
            return rpcResult(id, toolText(read.searchKnowledge(
              payload,
              query,
              typeof args.store === "string" ? args.store : undefined,
              typeof args.limit === "number" ? args.limit : 3,
            )));
          }
          default:
            return rpcError(id, -32602, `Unknown tool: ${name}`);
        }
      },
    },
  },
});
