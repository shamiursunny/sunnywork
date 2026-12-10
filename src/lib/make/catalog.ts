import type { AppCategory, AppDef, ModuleDef } from "./types";

const text = (key: string, label: string, extra: Partial<ModuleDef["fields"][number]> = {}) => ({
  key,
  label,
  type: "text" as const,
  ...extra,
});
const area = (key: string, label: string, extra: Partial<ModuleDef["fields"][number]> = {}) => ({
  key,
  label,
  type: "textarea" as const,
  ...extra,
});
const sel = (
  key: string,
  label: string,
  options: { value: string; label: string }[],
  extra: Partial<ModuleDef["fields"][number]> = {},
) => ({
  key,
  label,
  type: "select" as const,
  options,
  ...extra,
});
const num = (key: string, label: string, extra: Partial<ModuleDef["fields"][number]> = {}) => ({
  key,
  label,
  type: "number" as const,
  ...extra,
});
const tog = (key: string, label: string, extra: Partial<ModuleDef["fields"][number]> = {}) => ({
  key,
  label,
  type: "boolean" as const,
  ...extra,
});

function app(
  id: string,
  name: string,
  color: string,
  category: AppCategory,
  description: string,
  modules: ModuleDef[],
): AppDef {
  return { id, name, color, category, description, modules };
}

export const APPS: AppDef[] = [
  app("webhooks", "Webhooks", "#2F80ED", "core", "Trigger scenarios from any HTTP request.", [
    {
      id: "custom",
      name: "Custom webhook",
      kind: "trigger",
      description: "Receive data from a unique URL.",
      fields: [
        text("hookName", "Webhook", { required: true, placeholder: "inbound-leads" }),
        tog("getRequest", "Accept GET", { default: true }),
      ],
      sample: { method: "POST", headers: { "content-type": "application/json" }, body: { email: "ada@example.com", name: "Ada" } },
    },
    {
      id: "response",
      name: "Webhook response",
      kind: "action",
      description: "Return a custom HTTP response.",
      fields: [
        num("status", "Status", { default: 200 }),
        area("body", "Body", { default: '{"ok":true}' }),
      ],
      sample: { status: 200, sent: true },
    },
  ]),
  app("http", "HTTP", "#1F2937", "core", "Call any public API.", [
    {
      id: "request",
      name: "Make a request",
      kind: "action",
      description: "Send an HTTP request and map the response.",
      fields: [
        sel("method", "Method", [
          { value: "GET", label: "GET" },
          { value: "POST", label: "POST" },
          { value: "PUT", label: "PUT" },
          { value: "PATCH", label: "PATCH" },
          { value: "DELETE", label: "DELETE" },
        ], { default: "GET" }),
        text("url", "URL", { required: true, placeholder: "https://api.example.com/v1/items" }),
        area("headers", "Headers (JSON)", { placeholder: '{"Authorization":"Bearer …"}' }),
        area("body", "Body"),
      ],
      sample: { status: 200, headers: {}, body: { ok: true } },
    },
  ]),
  app("browser", "Browser", "#0F766E", "core", "Open a public page, search the web, scrape it, fill a form, or click one button.", [
    {
      id: "read",
      name: "Read page",
      kind: "action",
      description: "Open a page and list its fields, buttons, and links.",
      fields: [text("url", "URL", { required: true, placeholder: "https://example.com/contact" })],
      sample: { title: "Contact", fields: [{ name: "email", type: "email" }], buttons: ["Send"] },
    },
    {
      id: "search",
      name: "Search the web",
      kind: "search",
      description: "Search the public web in a browser and return the result links.",
      fields: [text("query", "Search", { required: true, placeholder: "SUNNYWORK automation" })],
      sample: { query: "SUNNYWORK", results: [{ title: "Example", url: "https://example.com", snippet: "" }] },
    },
    {
      id: "scrape",
      name: "Scrape page",
      kind: "action",
      description: "Open a page and return its text, or the text of one CSS selector.",
      fields: [
        text("url", "URL", { required: true, placeholder: "https://example.com" }),
        text("selector", "CSS selector", { placeholder: "article h2" }),
      ],
      sample: { title: "Example", text: "Page text", matches: ["Heading"] },
    },
    {
      id: "fill",
      name: "Fill form",
      kind: "action",
      description: "Type into named fields, then click one button such as Send, Log in, Register, or Comment.",
      fields: [
        text("url", "URL", { required: true, placeholder: "https://example.com/login" }),
        area("fields", "Fields (JSON)", { required: true, placeholder: '{"email":"ada@example.com","password":"…"}' }),
        text("button", "Button text", { placeholder: "Log in" }),
      ],
      sample: { ok: true, filled: ["email"], clicked: "Log in" },
    },
    {
      id: "click",
      name: "Click",
      kind: "action",
      description: "Click one visible button or link, such as Like or a menu item.",
      fields: [
        text("url", "URL", { required: true, placeholder: "https://example.com/post" }),
        text("target", "Visible text", { required: true, placeholder: "Like" }),
      ],
      sample: { ok: true, clicked: "Like" },
    },
  ]),
  app("json", "JSON", "#F59E0B", "core", "Parse, create, and transform JSON.", [
    {
      id: "parse",
      name: "Parse JSON",
      kind: "action",
      description: "Convert a JSON string into a bundle.",
      fields: [area("json", "JSON string", { required: true })],
      sample: { data: { hello: "world" } },
    },
    {
      id: "create",
      name: "Create JSON",
      kind: "action",
      description: "Serialize a structure to a JSON string.",
      fields: [area("value", "Value", { required: true, placeholder: "{{1.body}}" })],
      sample: { json: '{"ok":true}' },
    },
  ]),
  app("tools", "Tools", "#6B7280", "core", "Variables, sleep, compose, and a manual trigger.", [
    {
      id: "basic",
      name: "Basic trigger",
      kind: "trigger",
      description: "Run the scenario on demand or on a schedule.",
      fields: [area("payload", "Sample payload (JSON)", { default: '{"source":"manual"}' })],
      sample: { source: "manual", at: "2026-08-29T07:00:00.000Z" },
    },
    {
      id: "use",
      name: "Use saved tool",
      kind: "action",
      description: "Run a tool Maia saved. The tool is a workflow, not new code.",
      fields: [text("name", "Tool name", { required: true, placeholder: "Contact form" })],
      sample: { tool: "Contact form", ok: true },
    },
    {
      id: "setvar",
      name: "Set variable",
      kind: "action",
      description: "Store a value for later modules.",
      fields: [
        text("name", "Variable name", { required: true, placeholder: "leadEmail" }),
        area("value", "Value", { required: true }),
      ],
      sample: { name: "leadEmail", value: "ada@example.com" },
    },
    {
      id: "getvar",
      name: "Get variable",
      kind: "action",
      description: "Read a previously stored variable.",
      fields: [text("name", "Variable name", { required: true })],
      sample: { name: "leadEmail", value: "ada@example.com" },
    },
    {
      id: "sleep",
      name: "Sleep",
      kind: "action",
      description: "Pause the scenario briefly (capped at 3s in this workspace).",
      fields: [num("ms", "Milliseconds", { default: 400 })],
      sample: { slept: 400 },
    },
    {
      id: "compose",
      name: "Compose a string",
      kind: "action",
      description: "Build text from mapped fields.",
      fields: [area("template", "Template", { required: true, placeholder: "Hello {{1.name}}, welcome." })],
      sample: { text: "Hello Ada, welcome." },
    },
    {
      id: "throw",
      name: "Throw an error",
      kind: "action",
      description: "Fail on purpose so you can test retries, ignore, and error routes.",
      fields: [text("message", "Error message", { default: "Intentional failure" })],
      sample: { thrown: true },
    },
    {
      id: "commit",
      name: "Commit",
      kind: "action",
      description: "Keep data store writes made so far, even if a later module fails.",
      fields: [],
      sample: { committed: true },
    },
    {
      id: "rollback",
      name: "Rollback",
      kind: "action",
      description: "Revert data store writes since the last commit (or the start of this run).",
      fields: [],
      sample: { rolledBack: true },
    },
    {
      id: "increment",
      name: "Increment function",
      kind: "action",
      description: "Add to a variable and return the new number.",
      fields: [
        text("name", "Variable name", { required: true, placeholder: "counter" }),
        num("by", "Increment", { default: 1 }),
      ],
      sample: { name: "counter", value: 1 },
    },
    {
      id: "setvars",
      name: "Set multiple variables",
      kind: "action",
      description: "Store several variables from one JSON object.",
      fields: [area("values", "Variables (JSON)", { required: true, placeholder: '{"plan":"pro","seats":3}' })],
      sample: { set: 2 },
    },
    {
      id: "call",
      name: "Run a scenario",
      kind: "action",
      description: "Run another scenario in this workspace and return its last output.",
      fields: [text("name", "Scenario name", { required: true, placeholder: "Notify sales" })],
      sample: { scenario: "Notify sales", ok: true },
    },
  ]),
  app("flow", "Flow control", "#c2410c", "flow", "Routers, iterators, aggregators, and repeaters.", [
    {
      id: "router",
      name: "Router",
      kind: "flow",
      description: "Split the flow into filtered routes.",
      fields: [text("name", "Router name", { default: "Routes" })],
      sample: { routed: true },
    },
    {
      id: "iterator",
      name: "Iterator",
      kind: "flow",
      description: "Split an array into multiple bundles.",
      fields: [text("array", "Array", { required: true, placeholder: "{{1.body.items}}" })],
      sample: { item: { id: 1 }, index: 0, __total: 3 },
    },
    {
      id: "aggregator",
      name: "Array aggregator",
      kind: "flow",
      description: "Collect incoming bundles into one array.",
      fields: [
        text("target", "Target array name", { default: "items" }),
        text("source", "Source module #", { help: "Optional. Number of the module whose bundles to collect." }),
      ],
      sample: { items: [{ id: 1 }, { id: 2 }] },
    },
    {
      id: "repeater",
      name: "Repeater",
      kind: "flow",
      description: "Emit N numbered bundles.",
      fields: [num("times", "Repetitions", { default: 3 })],
      sample: { i: 1, times: 3 },
    },
    {
      id: "break",
      name: "Break",
      kind: "flow",
      description: "Stop this route after the current bundle.",
      fields: [],
      sample: { halted: true },
    },
    {
      id: "numeric",
      name: "Numeric aggregator",
      kind: "flow",
      description: "Sum, average, min, max, or count a field across the incoming bundles.",
      fields: [
        sel("fn", "Function", [
          { value: "sum", label: "Sum" },
          { value: "avg", label: "Average" },
          { value: "min", label: "Minimum" },
          { value: "max", label: "Maximum" },
          { value: "count", label: "Count" },
        ], { default: "sum" }),
        text("field", "Field", { placeholder: "amount" }),
      ],
      sample: { fn: "sum", result: 42, count: 3 },
    },
    {
      id: "textagg",
      name: "Text aggregator",
      kind: "flow",
      description: "Join a field from every incoming bundle into one string.",
      fields: [
        text("field", "Field", { placeholder: "name" }),
        text("separator", "Separator", { default: ", " }),
      ],
      sample: { text: "Ada, Grace" },
    },
  ]),
  app("text", "Text parser", "#0EA5E9", "core", "Transform and extract text.", [
    {
      id: "replace",
      name: "Replace",
      kind: "action",
      description: "Find and replace in a string.",
      fields: [
        area("text", "Text", { required: true }),
        text("find", "Find", { required: true }),
        text("replace", "Replace with"),
      ],
      sample: { text: "hello make" },
    },
    {
      id: "split",
      name: "Split",
      kind: "action",
      description: "Split text into an array.",
      fields: [
        area("text", "Text", { required: true }),
        text("separator", "Separator", { default: "," }),
      ],
      sample: { parts: ["a", "b", "c"] },
    },
    {
      id: "html",
      name: "HTML to text",
      kind: "action",
      description: "Strip tags from HTML.",
      fields: [area("html", "HTML", { required: true })],
      sample: { text: "Hello world" },
    },
  ]),
  app("csv", "CSV", "#64748B", "core", "Parse and build spreadsheet text.", [
    {
      id: "parse",
      name: "Parse CSV",
      kind: "action",
      description: "Turn CSV text into an array of row objects. The first row is the header.",
      fields: [area("text", "CSV", { required: true, placeholder: "email,name\\nada@example.com,Ada" })],
      sample: { rows: [{ email: "ada@example.com", name: "Ada" }], count: 1 },
    },
    {
      id: "create",
      name: "Create CSV",
      kind: "action",
      description: "Turn an array of objects into CSV text.",
      fields: [area("rows", "Rows", { required: true, placeholder: "{{1.rows}}" })],
      sample: { csv: "email,name\nada@example.com,Ada", count: 1 },
    },
  ]),
  app("datastore", "Data store", "#059669", "core", "A built-in key-value database.", [
    {
      id: "add",
      name: "Add a record",
      kind: "action",
      description: "Insert a record into a data store.",
      fields: [
        text("store", "Data store", { required: true, placeholder: "leads" }),
        area("record", "Record (JSON)", { required: true, default: '{"email":"{{1.email}}"}' }),
      ],
      sample: { id: "rec_1", stored: true },
    },
    {
      id: "get",
      name: "Get records",
      kind: "search",
      description: "Return records from a data store.",
      fields: [
        text("store", "Data store", { required: true }),
        text("query", "Filter key=value"),
      ],
      sample: { records: [{ email: "ada@example.com" }], count: 1 },
    },
    {
      id: "search",
      name: "Search records",
      kind: "search",
      description: "Return each matching record as its own bundle.",
      fields: [
        text("store", "Data store", { required: true }),
        text("query", "Filter key=value"),
      ],
      sample: { email: "ada@example.com", __index: 0 },
    },
    {
      id: "update",
      name: "Update a record",
      kind: "action",
      description: "Patch a record by index.",
      fields: [
        text("store", "Data store", { required: true }),
        num("index", "Index", { default: 0 }),
        area("record", "Patch (JSON)", { required: true }),
      ],
      sample: { updated: true },
    },
    {
      id: "delete",
      name: "Delete a record",
      kind: "action",
      description: "Remove a record by index.",
      fields: [
        text("store", "Data store", { required: true }),
        num("index", "Index", { default: 0 }),
      ],
      sample: { deleted: true },
    },
  ]),
  app("knowledge", "Knowledge", "#7C3AED", "ai", "Index documents into a data store and retrieve the relevant chunks.", [
    {
      id: "index",
      name: "Index document",
      kind: "action",
      description: "Split text into chunks and store them in a data store for retrieval.",
      fields: [
        text("store", "Data store", { required: true, default: "knowledge" }),
        area("text", "Text", { required: true }),
        num("chunkSize", "Chunk size", { default: 800 }),
      ],
      sample: { stored: true, chunks: 3, store: "knowledge" },
    },
    {
      id: "retrieve",
      name: "Search knowledge",
      kind: "search",
      description: "Retrieve the chunks most relevant to a query from a data store.",
      fields: [
        text("store", "Data store", { required: true, default: "knowledge" }),
        area("query", "Query", { required: true }),
        num("limit", "Max results", { default: 3 }),
      ],
      sample: { count: 2, results: [{ text: "Relevant chunk", score: 0.82 }] },
    },
  ]),
  app("grok", "Maia", "#c05600", "ai", "This platform’s agent for text and classification. No API key.", [
    {
      id: "complete",
      name: "Create a completion",
      kind: "action",
      description: "Send a prompt to Maia and map the reply.",
      fields: [
        text("agent", "Agent name", { placeholder: "Optional — from AI agents" }),
        area("system", "System", { default: "You are a concise operations assistant." }),
        area("prompt", "Prompt", { required: true }),
        num("maxTokens", "Max tokens", { default: 400 }),
      ],
      sample: { text: "Summary: three new leads need follow-up." },
    },
    {
      id: "sentiment",
      name: "Analyze sentiment",
      kind: "action",
      description: "Classify text as positive, neutral, or negative.",
      fields: [area("text", "Text", { required: true })],
      sample: { sentiment: "positive", score: 0.86 },
    },
    {
      id: "extract",
      name: "Extract structured data",
      kind: "action",
      description: "Pull JSON fields out of unstructured text.",
      fields: [
        area("text", "Text", { required: true }),
        area("schema", "Fields to extract", { default: "name, email, company, intent" }),
      ],
      sample: { name: "Ada", email: "ada@example.com", company: "Analytical", intent: "demo" },
    },
    {
      id: "evaluate",
      name: "Evaluate output",
      kind: "action",
      description: "Score text or JSON against contains, regex, required-key, and length checks.",
      fields: [
        area("value", "Value", { placeholder: "Leave empty to evaluate the incoming bundle" }),
        area("checks", "Checks (JSON)", { required: true, default: '{"contains":"","minLength":1}' }),
      ],
      sample: { pass: true, score: 1, checks: [{ name: 'contains "ready"', pass: true }] },
    },
  ]),
  app("openai", "OpenAI", "#10A37F", "ai", "Chat completions via your OpenAI API key and endpoint.", [
    {
      id: "complete",
      name: "Create a completion",
      kind: "action",
      description: "Call OpenAI (or a compatible URI) with your API key.",
      fields: [
        text("agent", "Agent name", { placeholder: "Optional — from AI agents" }),
        text("uri", "API URI", { default: "https://api.openai.com/v1/chat/completions" }),
        text("apiKey", "API key", { type: "password" }),
        text("model", "Model", { default: "gpt-4o-mini" }),
        area("system", "System"),
        area("prompt", "Prompt", { required: true }),
        num("maxTokens", "Max tokens", { default: 400 }),
      ],
      sample: { text: "Done. Next step: send the follow-up email.", provider: "openai", model: "gpt-4o-mini" },
    },
  ]),
  app("gemini", "Google Gemini", "#4285F4", "ai", "Generate with Gemini using your API key and URI.", [
    {
      id: "complete",
      name: "Generate content",
      kind: "action",
      description: "Call Gemini generateContent with your key and URI.",
      fields: [
        text("agent", "Agent name", { placeholder: "Optional — from AI agents" }),
        text("uri", "API URI", { default: "https://generativelanguage.googleapis.com/v1beta" }),
        text("apiKey", "API key", { type: "password" }),
        text("model", "Model", { default: "gemini-2.0-flash" }),
        area("system", "System"),
        area("prompt", "Prompt", { required: true }),
        num("maxTokens", "Max tokens", { default: 400 }),
      ],
      sample: { text: "Lead looks qualified.", provider: "gemini", model: "gemini-2.0-flash" },
    },
  ]),
  app("llm", "Custom AI", "#0F172A", "ai", "Any OpenAI-compatible endpoint: URI + API key.", [
    {
      id: "complete",
      name: "Create a completion",
      kind: "action",
      description: "POST an OpenAI-style chat completion to your URI.",
      fields: [
        text("agent", "Agent name", { placeholder: "Optional — from AI agents" }),
        text("uri", "API URI", { required: true }),
        text("apiKey", "API key", { type: "password" }),
        text("model", "Model", { default: "gpt-4o-mini" }),
        area("system", "System"),
        area("prompt", "Prompt", { required: true }),
        num("maxTokens", "Max tokens", { default: 400 }),
      ],
      sample: { text: "Custom model reply.", provider: "custom" },
    },
  ]),
  app("agents", "AI agent", "#d97706", "ai", "Run a saved agent on a goal. Uses that agent's provider and key.", [
    {
      id: "run",
      name: "Run agent",
      kind: "action",
      description: "Give a saved agent one goal. Maia is used when no agent is named.",
      fields: [
        text("agent", "Agent name", { placeholder: "Leave empty to use Maia" }),
        area("goal", "Goal", { required: true, placeholder: "Summarize this lead and name the next step." }),
        area("system", "Extra instructions"),
        num("maxTokens", "Max tokens", { default: 400 }),
      ],
      sample: { agent: "Maia", text: "Follow up today. The lead asked for a demo." },
    },
  ]),
  app("slack", "Slack", "#4A154B", "communication", "Send messages to Slack channels.", [
    {
      id: "send",
      name: "Send a message",
      kind: "action",
      description: "Post a message to a channel.",
      fields: [
        text("channel", "Channel", { required: true, default: "#general" }),
        area("text", "Text", { required: true }),
      ],
      sample: { ok: true, channel: "#general", ts: "1720000000.000" },
    },
  ]),
  app("gmail", "Gmail", "#EA4335", "communication", "Send and watch email.", [
    {
      id: "watch",
      name: "Watch emails",
      kind: "trigger",
      description: "Start from a new inbox message (sample in this workspace).",
      fields: [text("query", "Search", { default: "is:unread" })],
      sample: { from: "lead@acme.io", to: "you@company.com", subject: "Demo request", body: "Can we talk Thursday?" },
    },
    {
      id: "send",
      name: "Send an email",
      kind: "action",
      description: "Send a message through the connected mailbox.",
      fields: [
        text("to", "To", { required: true }),
        text("subject", "Subject", { required: true }),
        area("body", "Body", { required: true }),
      ],
      sample: { id: "msg_1", sent: true },
    },
    {
      id: "search",
      name: "Search emails",
      kind: "search",
      description: "Return each matching message as its own bundle.",
      fields: [text("query", "Search", { default: "inbox" })],
      sample: { from: "lead@acme.io", subject: "Demo request", body: "Can we talk Thursday?" },
    },
  ]),
  app("sheets", "Google Sheets", "#0F9D58", "productivity", "Read and write spreadsheet rows.", [
    {
      id: "addrow",
      name: "Add a row",
      kind: "action",
      description: "Append a row to a sheet.",
      fields: [
        text("sheet", "Spreadsheet", { required: true, default: "Leads" }),
        area("row", "Row (JSON object)", { required: true, placeholder: '{"Email":"{{1.email}}"}' }),
      ],
      sample: { row: 12, added: true },
    },
    {
      id: "getrows",
      name: "Get rows",
      kind: "search",
      description: "Return rows from a sheet.",
      fields: [text("sheet", "Spreadsheet", { required: true, default: "Leads" })],
      sample: { rows: [{ Email: "ada@example.com" }], count: 1 },
    },
    {
      id: "search",
      name: "Search rows",
      kind: "search",
      description: "Return each matching row as its own bundle.",
      fields: [
        text("sheet", "Spreadsheet", { required: true, default: "Leads" }),
        text("query", "Filter key=value"),
      ],
      sample: { Email: "ada@example.com", __index: 0 },
    },
  ]),
  app("discord", "Discord", "#5865F2", "communication", "Post to Discord channels.", [
    {
      id: "send",
      name: "Send a message",
      kind: "action",
      description: "Send a channel message.",
      fields: [
        text("channel", "Channel", { required: true, default: "alerts" }),
        area("text", "Text", { required: true }),
      ],
      sample: { id: "d1", ok: true },
    },
  ]),
  app("airtable", "Airtable", "#18BFFF", "productivity", "Create and search records.", [
    {
      id: "create",
      name: "Create a record",
      kind: "action",
      description: "Insert a record into a table.",
      fields: [
        text("table", "Table", { required: true, default: "CRM" }),
        area("fields", "Fields (JSON)", { required: true }),
      ],
      sample: { id: "recXXX", created: true },
    },
    {
      id: "search",
      name: "Search records",
      kind: "search",
      description: "Return each matching record as its own bundle.",
      fields: [
        text("table", "Table", { required: true, default: "CRM" }),
        text("formula", "Formula"),
      ],
      sample: { id: "recXXX", fields: { Email: "ada@example.com" }, __index: 0 },
    },
  ]),
  app("notion", "Notion", "#111111", "productivity", "Search and create pages in a Notion workspace.", [
    {
      id: "page",
      name: "Create a page",
      kind: "action",
      description: "Add a page. With an integration token this creates it in Notion. Without one, it is stored in this workspace.",
      fields: [
        text("parent", "Parent page or database ID", { placeholder: "Paste the Notion ID" }),
        {
          key: "parentKind",
          label: "Parent is",
          type: "select",
          options: [
            { value: "page", label: "A page" },
            { value: "database", label: "A database" },
          ],
          default: "page",
        },
        text("titleProperty", "Database title column", { placeholder: "Name" }),
        text("title", "Title", { required: true }),
        area("content", "Content"),
      ],
      sample: { id: "page_1", url: "https://notion.so/page_1" },
    },
    {
      id: "search",
      name: "Search Notion",
      kind: "search",
      description: "Search pages and databases the integration can see.",
      fields: [text("query", "Search", { required: true })],
      sample: { id: "page_1", title: "Notes", url: "https://notion.so/page_1" },
    },
  ]),
  app("monday", "Monday.com", "#FF3D57", "productivity", "Create and list items on a Monday.com board.", [
    {
      id: "item",
      name: "Create an item",
      kind: "action",
      description: "Add an item to a board. Requires the Monday API token on the connection.",
      fields: [
        text("board", "Board ID", { required: true, placeholder: "1234567890" }),
        text("name", "Item name", { required: true }),
      ],
      sample: { id: "1", name: "Follow up" },
    },
    {
      id: "items",
      name: "List items",
      kind: "search",
      description: "Read the items on a board.",
      fields: [text("board", "Board ID", { required: true, placeholder: "1234567890" })],
      sample: { id: "1", name: "Follow up" },
    },
  ]),
  app("github", "GitHub", "#24292E", "dev", "Open issues from any trigger.", [
    {
      id: "issue",
      name: "Create an issue",
      kind: "action",
      description: "Open an issue in a repository.",
      fields: [
        text("repo", "Repository", { required: true, placeholder: "acme/app" }),
        text("title", "Title", { required: true }),
        area("body", "Body"),
      ],
      sample: { number: 42, html_url: "https://github.com/acme/app/issues/42" },
    },
  ]),
  app("stripe", "Stripe", "#635BFF", "commerce", "Watch payments and create customers.", [
    {
      id: "watch",
      name: "Watch payments",
      kind: "trigger",
      description: "Start from a sample successful charge.",
      fields: [],
      sample: { id: "ch_1", amount: 4900, currency: "usd", email: "buyer@studio.io" },
    },
    {
      id: "customer",
      name: "Create a customer",
      kind: "action",
      description: "Create a customer record.",
      fields: [
        text("email", "Email", { required: true }),
        text("name", "Name"),
      ],
      sample: { id: "cus_1", email: "ada@example.com" },
    },
  ]),
  app("hubspot", "HubSpot", "#FF7A59", "crm", "Create CRM contacts.", [
    {
      id: "contact",
      name: "Create a contact",
      kind: "action",
      description: "Add a contact to HubSpot.",
      fields: [
        text("email", "Email", { required: true }),
        text("name", "Name"),
        text("company", "Company"),
      ],
      sample: { id: "hs_1", email: "ada@example.com" },
    },
    {
      id: "search",
      name: "Search contacts",
      kind: "search",
      description: "Return each matching contact as its own bundle.",
      fields: [text("query", "Email contains")],
      sample: { email: "ada@example.com", name: "Ada" },
    },
  ]),
  app("rss", "RSS", "#F97316", "core", "Watch an RSS or Atom feed.", [
    {
      id: "watch",
      name: "Watch RSS feed",
      kind: "trigger",
      description: "Fetch the latest items from a feed URL.",
      fields: [text("url", "Feed URL", { required: true, placeholder: "https://hnrss.org/frontpage" })],
      sample: { title: "Example item", link: "https://example.com", published: "2026-08-29" },
    },
  ]),
  app("telegram", "Telegram", "#229ED9", "communication", "Send Telegram messages.", [
    {
      id: "send",
      name: "Send a message",
      kind: "action",
      description: "Send a chat message.",
      fields: [
        text("chat", "Chat ID", { required: true, default: "@ops" }),
        area("text", "Text", { required: true }),
      ],
      sample: { ok: true, message_id: 17 },
    },
  ]),
  app("trello", "Trello", "#0079BF", "productivity", "Create Trello cards.", [
    {
      id: "card",
      name: "Create a card",
      kind: "action",
      description: "Add a card to a list.",
      fields: [
        text("list", "List", { required: true, default: "Inbox" }),
        text("title", "Title", { required: true }),
        area("desc", "Description"),
      ],
      sample: { id: "card_1", url: "https://trello.com/c/card_1" },
    },
  ]),
  app("gcal", "Google Calendar", "#4285F4", "productivity", "Create calendar events.", [
    {
      id: "event",
      name: "Create an event",
      kind: "action",
      description: "Add an event to a calendar.",
      fields: [
        text("title", "Title", { required: true }),
        text("start", "Start", { placeholder: "2026-09-01T15:00" }),
        text("duration", "Duration (min)", { default: "30" }),
      ],
      sample: { id: "evt_1", htmlLink: "https://calendar.google.com" },
    },
  ]),
  app("dropbox", "Dropbox", "#0061FF", "storage", "Log an uploaded file.", [
    {
      id: "upload",
      name: "Upload a file",
      kind: "action",
      description: "Store a file record in Dropbox.",
      fields: [
        text("path", "Path", { required: true, default: "/inbox" }),
        text("name", "File name", { required: true }),
        area("content", "Content"),
      ],
      sample: { path: "/inbox/lead.txt", bytes: 120 },
    },
  ]),
  app("shopify", "Shopify", "#96BF48", "commerce", "Watch and create orders.", [
    {
      id: "watch",
      name: "Watch orders",
      kind: "trigger",
      description: "Start from a sample paid order.",
      fields: [],
      sample: { id: "gid://shopify/Order/1", total: 128, email: "buyer@studio.io", sku: "LAMP-02" },
    },
    {
      id: "create",
      name: "Create an order",
      kind: "action",
      description: "Create an order record.",
      fields: [
        text("email", "Email", { required: true }),
        num("total", "Total", { default: 0 }),
      ],
      sample: { id: "ord_1", total: 49 },
    },
  ]),
  app("typeform", "Typeform", "#262627", "crm", "Watch form responses.", [
    {
      id: "watch",
      name: "Watch responses",
      kind: "trigger",
      description: "Start from a sample form submission.",
      fields: [text("form", "Form", { default: "Contact" })],
      sample: { form: "Contact", answers: { name: "Ada", email: "ada@example.com", message: "Book a demo" } },
    },
  ]),
  app("mailchimp", "Mailchimp", "#FFE01B", "communication", "Add subscribers to an audience.", [
    {
      id: "subscribe",
      name: "Add a subscriber",
      kind: "action",
      description: "Subscribe an email to a list.",
      fields: [
        text("list", "Audience", { required: true, default: "Newsletter" }),
        text("email", "Email", { required: true }),
      ],
      sample: { id: "mc_1", status: "subscribed" },
    },
  ]),
  app("asana", "Asana", "#F06A6A", "productivity", "Create Asana tasks.", [
    {
      id: "task",
      name: "Create a task",
      kind: "action",
      description: "Add a task to a project.",
      fields: [
        text("project", "Project", { required: true, default: "Ops" }),
        text("name", "Task name", { required: true }),
        area("notes", "Notes"),
      ],
      sample: { gid: "123", name: "Follow up" },
    },
  ]),
  app("jira", "Jira", "#0052CC", "dev", "Create Jira issues.", [
    {
      id: "issue",
      name: "Create an issue",
      kind: "action",
      description: "Open a Jira issue.",
      fields: [
        text("project", "Project", { required: true, default: "OPS" }),
        text("summary", "Summary", { required: true }),
        sel("type", "Type", [
          { value: "Task", label: "Task" },
          { value: "Bug", label: "Bug" },
          { value: "Story", label: "Story" },
        ], { default: "Task" }),
      ],
      sample: { key: "OPS-14", self: "https://jira.example/OPS-14" },
    },
  ]),
  app("x", "X", "#111111", "communication", "Publish a post on X.", [
    {
      id: "post",
      name: "Create a post",
      kind: "action",
      description: "Publish a post.",
      fields: [area("text", "Text", { required: true })],
      sample: { id: "20", text: "Shipped." },
    },
  ]),
  app("salesforce", "Salesforce", "#00A1E0", "crm", "Create Salesforce records.", [
    {
      id: "create",
      name: "Create a record",
      kind: "action",
      description: "Insert a record into an object.",
      fields: [
        text("object", "Object", { required: true, default: "Lead" }),
        area("fields", "Fields (JSON)", { required: true }),
      ],
      sample: { id: "00Qxxx", success: true },
    },
  ]),
];

export const CATEGORY_LABEL: Record<AppCategory, string> = {
  core: "Core",
  flow: "Flow control",
  ai: "AI",
  communication: "Communication",
  productivity: "Productivity",
  crm: "CRM & marketing",
  dev: "Developer tools",
  commerce: "Commerce",
  storage: "Storage",
};

export function getApp(id: string) {
  return APPS.find((a) => a.id === id);
}

export function getModule(appId: string, moduleId: string) {
  return getApp(appId)?.modules.find((m) => m.id === moduleId);
}

const CONNECTION_FREE = new Set([
  "webhooks",
  "http",
  "json",
  "tools",
  "flow",
  "text",
  "datastore",
  "grok",
  "openai",
  "gemini",
  "llm",
  "rss",
  "browser",
]);

export function appNeedsConnection(appId: string) {
  return !CONNECTION_FREE.has(appId);
}

export function searchCatalog(q: string) {
  const s = q.trim().toLowerCase();
  if (!s) return APPS;
  return APPS.filter(
    (a) =>
      a.name.toLowerCase().includes(s) ||
      a.description.toLowerCase().includes(s) ||
      a.modules.some((m) => m.name.toLowerCase().includes(s)),
  ).map((a) => ({
    ...a,
    modules: a.modules.filter(
      (m) =>
        !s ||
        a.name.toLowerCase().includes(s) ||
        m.name.toLowerCase().includes(s) ||
        m.description.toLowerCase().includes(s),
    ),
  }));
}

export function moduleKey(appId: string, moduleId: string) {
  return `${appId}:${moduleId}`;
}
