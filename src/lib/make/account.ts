import type { Agent, AuditEvent, Connection, CustomTool, DataStore, Execution, Folder, Scenario, Webhook, WorkspaceData } from "./types";

export type PlanId = "core" | "pro";

export const PLAN_LIMITS: Record<PlanId, { label: string; operations: number; scenarios: number }> = {
  core: { label: "Free", operations: 1_000, scenarios: 10 },
  pro: { label: "Pro", operations: 100_000, scenarios: 500 },
};

export type AccountPayload = {
  savedAt: string;
  orgName: string;
  timezone: string;
  folders: Folder[];
  scenarios: Scenario[];
  connections: Connection[];
  webhooks: Webhook[];
  stores: DataStore[];
  agents: Agent[];
  customTools: CustomTool[];
  executions: Execution[];
  audit: AuditEvent[];
  workspace: WorkspaceData;
  creditsUsed: number;
  creditsPeriod: string;
  failureWebhook: string;
};

type SnapshotSource = {
  orgName: string;
  timezone: string;
  folders: Folder[];
  scenarios: Scenario[];
  connections: Connection[];
  webhooks: Webhook[];
  stores: DataStore[];
  agents: Agent[];
  customTools: CustomTool[];
  executions: Execution[];
  audit?: AuditEvent[];
  workspace: WorkspaceData;
  creditsUsed: number;
  creditsPeriod?: string;
  failureWebhook: string;
};

export function planId(value: unknown): PlanId {
  return value === "pro" ? "pro" : "core";
}

export function toAccountPayload(state: SnapshotSource): AccountPayload {
  return {
    savedAt: new Date().toISOString(),
    orgName: state.orgName.slice(0, 80),
    timezone: state.timezone.slice(0, 80),
    folders: state.folders.slice(0, 50),
    scenarios: state.scenarios.slice(0, 200).map((scenario) => ({
      ...scenario,
      versions: (scenario.versions ?? []).slice(0, 8),
    })),
    connections: state.connections.slice(0, 100).map((connection) => ({ ...connection, secret: undefined })),
    webhooks: state.webhooks.slice(0, 100),
    stores: state.stores.slice(0, 50),
    agents: state.agents.slice(0, 40).map((agent) => ({ ...agent, apiKey: undefined })),
    customTools: state.customTools.slice(0, 30),
    executions: state.executions.slice(0, 20),
    audit: (state.audit ?? []).slice(0, 80),
    workspace: state.workspace,
    creditsUsed: Math.max(0, Math.floor(state.creditsUsed) || 0),
    creditsPeriod: (state.creditsPeriod || new Date().toISOString().slice(0, 7)).slice(0, 7),
    failureWebhook: state.failureWebhook.slice(0, 300),
  };
}

export function mergeSecrets(payload: AccountPayload, local: { connections: Connection[]; agents: Agent[] }): AccountPayload {
  const connectionSecrets = new Map(local.connections.map((connection) => [connection.id, connection.secret]));
  const agentKeys = new Map(local.agents.map((agent) => [agent.id, agent.apiKey]));
  return {
    ...payload,
    connections: payload.connections.map((connection) => ({
      ...connection,
      secret: connectionSecrets.get(connection.id) || connection.secret,
    })),
    agents: payload.agents.map((agent) => ({
      ...agent,
      apiKey: agentKeys.get(agent.id) || agent.apiKey,
    })),
  };
}
