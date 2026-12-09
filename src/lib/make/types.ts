export type FieldType =
  | "text"
  | "textarea"
  | "select"
  | "number"
  | "json"
  | "boolean"
  | "password";

export type FieldDef = {
  key: string;
  label: string;
  type: FieldType;
  required?: boolean;
  placeholder?: string;
  help?: string;
  options?: { value: string; label: string }[];
  default?: unknown;
};

export type ModuleKind = "trigger" | "action" | "search" | "flow";

export type ModuleDef = {
  id: string;
  name: string;
  kind: ModuleKind;
  description: string;
  fields: FieldDef[];
  sample: Record<string, unknown>;
};

export type AppCategory =
  | "core"
  | "flow"
  | "ai"
  | "communication"
  | "productivity"
  | "crm"
  | "dev"
  | "commerce"
  | "storage";

export type AppDef = {
  id: string;
  name: string;
  color: string;
  category: AppCategory;
  description: string;
  modules: ModuleDef[];
};

export type FilterOp =
  | "exists"
  | "notexists"
  | "equal"
  | "notequal"
  | "contains"
  | "notcontains"
  | "greater"
  | "less"
  | "gte"
  | "lte"
  | "startswith"
  | "endswith"
  | "matches"
  | "empty"
  | "notempty";

export type FilterRule = {
  field: string;
  op: FilterOp;
  value?: string;
};

export type FilterGroup = {
  combinator: "and" | "or";
  rules: FilterRule[];
};

export type ErrorHandlerMode = "stop" | "ignore" | "retry" | "route" | "resume";

export type RouteKind = "default" | "error" | "fallback";

export type RouteEdge = {
  id: string;
  from: string;
  to: string;
  label?: string;
  filter?: FilterRule;
  filters?: FilterGroup;
  kind?: RouteKind;
};

export type ModuleNode = {
  id: string;
  appId: string;
  moduleId: string;
  x: number;
  y: number;
  params: Record<string, unknown>;
  note?: string;
  errorHandler?: ErrorHandlerMode;
  retries?: number;
  /** Used when errorHandler is resume. JSON object or plain text. */
  resumeWith?: string;
  dataStructure?: unknown;
  connectionId?: string;
};

export type CanvasNote = {
  id: string;
  x: number;
  y: number;
  text: string;
};

export type ScenarioVersion = {
  id: string;
  at: string;
  label: string;
  modules: ModuleNode[];
  edges: RouteEdge[];
  notes: CanvasNote[];
};

export type Schedule =
  | { type: "on-demand" }
  | { type: "interval"; minutes: number }
  | { type: "daily"; hour: number }
  | { type: "weekly"; weekday: number; hour: number };

export type Scenario = {
  id: string;
  name: string;
  description: string;
  folderId: string;
  tags?: string[];
  status: "on" | "off";
  scheduling: Schedule;
  modules: ModuleNode[];
  edges: RouteEdge[];
  notes?: CanvasNote[];
  versions?: ScenarioVersion[];
  createdAt: string;
  updatedAt: string;
  lastRunAt?: string;
  lastScheduledAt?: string;
  operations: number;
  /** Consecutive real failures. Reset when the scenario is turned on. */
  failureStreak?: number;
  pausedReason?: string;
};

export type Folder = { id: string; name: string };

export type Connection = {
  id: string;
  appId: string;
  name: string;
  account: string;
  status: "valid" | "error";
  /** Set only after a live vendor API check succeeds. Absent = demo, not authorized. */
  secret?: string;
  live?: boolean;
  createdAt: string;
};

export type Webhook = {
  id: string;
  name: string;
  token: string;
  scenarioId?: string;
  createdAt: string;
  lastPayload?: unknown;
  lastAt?: string;
  /** Stable copy of the last accepted payload. A repeat is ignored. */
  lastKey?: string;
};

export type DataStore = {
  id: string;
  name: string;
  keys: string[];
  uniqueKey?: string;
  records: Record<string, unknown>[];
};

export type AuditEvent = {
  id: string;
  at: string;
  action: string;
  detail: string;
};

export type CustomTool = {
  id: string;
  name: string;
  description: string;
  modules: ModuleNode[];
  edges: RouteEdge[];
  createdAt: string;
};

export type Agent = {
  id: string;
  name: string;
  system: string;
  model: string;
  tools: string[];
  createdAt: string;
  provider?: "grok" | "openai" | "gemini" | "custom";
  apiKey?: string;
  baseUrl?: string;
  status?: "connected" | "error" | "unchecked";
  lastCheckedAt?: string;
};

export type StepLog = {
  moduleId: string;
  appId: string;
  moduleName: string;
  status: "success" | "error" | "skipped" | "running" | "ignored";
  input: unknown;
  output: unknown;
  error?: string;
  durationMs: number;
  operations: number;
  cycle?: number;
  bundleCount?: number;
};

export type ExecutionStatus = "success" | "error" | "running" | "incomplete" | "waiting";

export type Execution = {
  id: string;
  scenarioId: string;
  scenarioName: string;
  status: ExecutionStatus;
  startedAt: string;
  finishedAt?: string;
  operations: number;
  steps: StepLog[];
  resume?: { moduleId: string; incoming: Bundle[] };
  dry?: boolean;
};

export type WorkspaceData = {
  slack: { channel: string; text: string; at: string }[];
  gmail: { dir: "inbox" | "sent"; from: string; to: string; subject: string; body: string; at: string }[];
  sheets: { sheet: string; row: Record<string, unknown>; at: string }[];
  discord: { channel: string; text: string; at: string }[];
  airtable: { table: string; fields: Record<string, unknown>; at: string }[];
  notion: { title: string; content: string; at: string }[];
  github: { repo: string; title: string; body: string; at: string }[];
  telegram: { chat: string; text: string; at: string }[];
  trello: { list: string; title: string; at: string }[];
  calendar: { title: string; start: string; at: string }[];
  stripe: { type: string; amount: number; email: string; at: string }[];
  hubspot: { email: string; name: string; at: string }[];
  shopify: { order: string; total: number; at: string }[];
  x: { text: string; at: string }[];
  asana: { project: string; name: string; at: string }[];
  jira: { project: string; summary: string; at: string }[];
  mailchimp: { list: string; email: string; at: string }[];
  typeform: { form: string; answers: Record<string, unknown>; at: string }[];
  dropbox: { path: string; name: string; at: string }[];
  salesforce: { object: string; fields: Record<string, unknown>; at: string }[];
};

export type Template = {
  id: string;
  name: string;
  description: string;
  apps: string[];
  category: string;
  uses: number;
  scenario: Pick<Scenario, "name" | "description" | "modules" | "edges" | "scheduling">;
};

export type Bundle = Record<string, unknown>;
