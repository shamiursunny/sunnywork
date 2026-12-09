import type {
  Agent,
  Connection,
  DataStore,
  Execution,
  Folder,
  Scenario,
  Webhook,
  WorkspaceData,
} from "./types";

const t0 = "2026-08-12T09:14:00.000Z";
const t1 = "2026-08-28T16:40:00.000Z";
const t2 = "2026-08-29T08:12:00.000Z";

export const emptyWorkspace = (): WorkspaceData => ({
  slack: [],
  gmail: [],
  sheets: [],
  discord: [],
  airtable: [],
  notion: [],
  github: [],
  telegram: [],
  trello: [],
  calendar: [],
  stripe: [],
  hubspot: [],
  shopify: [],
  x: [],
  asana: [],
  jira: [],
  mailchimp: [],
  typeform: [],
  dropbox: [],
  salesforce: [],
});

export const seedFolders: Folder[] = [
  { id: "fld_all", name: "All" },
  { id: "fld_sales", name: "Revenue" },
  { id: "fld_ops", name: "Operations" },
  { id: "fld_ai", name: "AI agents" },
];

export const seedScenarios: Scenario[] = [
  {
    id: "scn_leads",
    name: "Inbound lead router",
    description: "Webhook captures a lead, routes by intent, and logs every row.",
    folderId: "fld_sales",
    status: "on",
    scheduling: { type: "on-demand" },
    createdAt: t0,
    updatedAt: t1,
    lastRunAt: t2,
    operations: 1482,
    modules: [
      {
        id: "m1",
        appId: "webhooks",
        moduleId: "custom",
        x: 80,
        y: 210,
        params: { hookName: "inbound-leads", getRequest: true },
      },
      {
        id: "m2",
        appId: "tools",
        moduleId: "setvar",
        x: 300,
        y: 210,
        params: { name: "email", value: "{{1.body.email}}" },
      },
      {
        id: "m3",
        appId: "flow",
        moduleId: "router",
        x: 520,
        y: 210,
        params: { name: "By intent" },
      },
      {
        id: "m4",
        appId: "slack",
        moduleId: "send",
        x: 760,
        y: 70,
        connectionId: "c_slack",
        params: {
          channel: "#sales",
          text: "New demo request from {{1.body.name}} · {{1.body.email}}",
        },
      },
      {
        id: "m5",
        appId: "gmail",
        moduleId: "send",
        x: 760,
        y: 210,
        connectionId: "c_gmail",
        params: {
          to: "{{1.body.email}}",
          subject: "We got your note",
          body: "Hi {{1.body.name}}, a specialist will reply within a day.",
        },
      },
      {
        id: "m6",
        appId: "sheets",
        moduleId: "addrow",
        x: 760,
        y: 350,
        connectionId: "c_sheets",
        params: {
          sheet: "Leads",
          row: '{"Name":"{{1.body.name}}","Email":"{{1.body.email}}","Intent":"{{1.body.intent}}"}',
        },
      },
    ],
    edges: [
      { id: "e1", from: "m1", to: "m2" },
      { id: "e2", from: "m2", to: "m3" },
      {
        id: "e3",
        from: "m3",
        to: "m4",
        label: "Sales",
        filter: { field: "1.body.intent", op: "equal", value: "demo" },
      },
      {
        id: "e4",
        from: "m3",
        to: "m5",
        label: "Support",
        filter: { field: "1.body.intent", op: "equal", value: "support" },
      },
      { id: "e5", from: "m3", to: "m6", label: "Always log" },
    ],
  },
  {
    id: "scn_digest",
    name: "Morning ops digest",
    description: "Pulls a public feed, summarizes with Grok, posts to Slack.",
    folderId: "fld_ops",
    status: "on",
    scheduling: { type: "interval", minutes: 360 },
    createdAt: t0,
    updatedAt: t1,
    lastRunAt: t2,
    operations: 612,
    modules: [
      {
        id: "d1",
        appId: "tools",
        moduleId: "basic",
        x: 80,
        y: 200,
        params: { payload: '{"source":"schedule"}' },
      },
      {
        id: "d2",
        appId: "rss",
        moduleId: "watch",
        x: 300,
        y: 200,
        params: { url: "https://hnrss.org/frontpage" },
      },
      {
        id: "d3",
        appId: "flow",
        moduleId: "aggregator",
        x: 520,
        y: 200,
        params: { target: "items" },
      },
      {
        id: "d4",
        appId: "grok",
        moduleId: "complete",
        x: 740,
        y: 200,
        params: {
          system: "You write a 4-bullet morning briefing. No preamble.",
          prompt: "Summarize these headlines for an ops standup:\n{{3.items}}",
          maxTokens: 350,
        },
      },
      {
        id: "d5",
        appId: "slack",
        moduleId: "send",
        x: 960,
        y: 200,
        connectionId: "c_slack",
        params: { channel: "#ops", text: "{{4.text}}" },
      },
    ],
    edges: [
      { id: "de1", from: "d1", to: "d2" },
      { id: "de2", from: "d2", to: "d3" },
      { id: "de3", from: "d3", to: "d4" },
      { id: "de4", from: "d4", to: "d5" },
    ],
  },
  {
    id: "scn_support",
    name: "AI support triage",
    description: "Reads a new email, extracts intent, files a ticket and replies.",
    folderId: "fld_ai",
    status: "off",
    scheduling: { type: "on-demand" },
    createdAt: t0,
    updatedAt: t1,
    operations: 88,
    modules: [
      {
        id: "s1",
        appId: "gmail",
        moduleId: "watch",
        x: 80,
        y: 210,
        connectionId: "c_gmail",
        params: { query: "is:unread label:support" },
      },
      {
        id: "s2",
        appId: "grok",
        moduleId: "extract",
        x: 300,
        y: 210,
        params: {
          text: "Subject: {{1.subject}}\n\n{{1.body}}",
          schema: "name, email, intent, urgency, summary",
        },
      },
      {
        id: "s3",
        appId: "asana",
        moduleId: "task",
        x: 520,
        y: 120,
        connectionId: "c_asana",
        params: {
          project: "Support",
          name: "{{2.intent}} · {{2.summary}}",
          notes: "Urgency: {{2.urgency}}\nFrom: {{1.from}}",
        },
      },
      {
        id: "s4",
        appId: "gmail",
        moduleId: "send",
        x: 520,
        y: 300,
        connectionId: "c_gmail",
        params: {
          to: "{{1.from}}",
          subject: "Re: {{1.subject}}",
          body: "Thanks — we logged this as {{2.intent}} and a human will follow up.",
        },
      },
    ],
    edges: [
      { id: "se1", from: "s1", to: "s2" },
      { id: "se2", from: "s2", to: "s3" },
      { id: "se3", from: "s2", to: "s4" },
    ],
  },
  {
    id: "scn_shop",
    name: "Paid order to CRM",
    description: "A paid Shopify order creates a HubSpot contact and a Slack ping.",
    folderId: "fld_sales",
    status: "on",
    scheduling: { type: "on-demand" },
    createdAt: t0,
    updatedAt: t1,
    lastRunAt: t1,
    operations: 240,
    modules: [
      { id: "p1", appId: "shopify", moduleId: "watch", x: 80, y: 200, connectionId: "c_shopify", params: {} },
      {
        id: "p2",
        appId: "hubspot",
        moduleId: "contact",
        x: 300,
        y: 200,
        connectionId: "c_hubspot",
        params: { email: "{{1.email}}", name: "Shopify buyer", company: "" },
      },
      {
        id: "p3",
        appId: "slack",
        moduleId: "send",
        x: 520,
        y: 200,
        connectionId: "c_slack",
        params: { channel: "#revenue", text: "Order {{1.id}} · ${{1.total}} · {{1.email}}" },
      },
    ],
    edges: [
      { id: "pe1", from: "p1", to: "p2" },
      { id: "pe2", from: "p2", to: "p3" },
    ],
  },
];

export const seedConnections: Connection[] = [
  { id: "c_slack", appId: "slack", name: "Acme Slack", account: "acme.slack.com", status: "valid", createdAt: t0 },
  { id: "c_gmail", appId: "gmail", name: "Ops mailbox", account: "ops@acme.io", status: "valid", createdAt: t0 },
  { id: "c_sheets", appId: "sheets", name: "Revenue workbook", account: "sheets.google.com", status: "valid", createdAt: t0 },
  { id: "c_hubspot", appId: "hubspot", name: "HubSpot CRM", account: "acme.hubspot.com", status: "valid", createdAt: t0 },
  { id: "c_shopify", appId: "shopify", name: "Acme Store", account: "acme.myshopify.com", status: "valid", createdAt: t0 },
  { id: "c_asana", appId: "asana", name: "Asana", account: "acme.asana.com", status: "valid", createdAt: t0 },
];

export const seedWebhooks: Webhook[] = [
  {
    id: "wh_1",
    name: "inbound-leads",
    token: "whk_8f3a2c",
    scenarioId: "scn_leads",
    createdAt: t0,
    lastPayload: { name: "Ada Lovelace", email: "ada@analytical.io", intent: "demo" },
    lastAt: t2,
  },
];

export const seedStores: DataStore[] = [
  {
    id: "ds_leads",
    name: "leads",
    keys: ["_id", "email", "name", "intent", "_at"],
    uniqueKey: "email",
    records: [
      { _id: "rec_1", email: "ada@analytical.io", name: "Ada Lovelace", intent: "demo", _at: t2 },
      { _id: "rec_2", email: "grace@hopper.dev", name: "Grace Hopper", intent: "support", _at: t1 },
    ],
  },
];

export const seedAgents: Agent[] = [
  {
    id: "ag_1",
    name: "Support triage",
    system: "Classify inbound support mail. Extract intent, urgency, and a one-line summary.",
    model: "grok-4.5",
    tools: ["gmail", "asana", "grok"],
    createdAt: t0,
  },
  {
    id: "ag_2",
    name: "Ops brief",
    system: "Write a four-bullet morning briefing from a list of headlines. No preamble.",
    model: "grok-4.5",
    tools: ["rss", "slack", "grok"],
    createdAt: t0,
  },
];

export const seedExecutions: Execution[] = [
  {
    id: "run_seed_1",
    scenarioId: "scn_leads",
    scenarioName: "Inbound lead router",
    status: "success",
    startedAt: t2,
    finishedAt: t2,
    operations: 4,
    steps: [
      {
        moduleId: "m1",
        appId: "webhooks",
        moduleName: "Custom webhook",
        status: "success",
        input: [{ body: { email: "ada@analytical.io" } }],
        output: [{ body: { email: "ada@analytical.io", name: "Ada Lovelace", intent: "demo" } }],
        durationMs: 12,
        operations: 1,
      },
    ],
  },
];

export const seedWorkspace = (): WorkspaceData => ({
  ...emptyWorkspace(),
  slack: [
    { channel: "#sales", text: "New demo request from Ada Lovelace · ada@analytical.io", at: t2 },
    { channel: "#revenue", text: "Order gid://shopify/Order/1 · $128 · buyer@studio.io", at: t1 },
  ],
  sheets: [
    {
      sheet: "Leads",
      row: { Name: "Ada Lovelace", Email: "ada@analytical.io", Intent: "demo" },
      at: t2,
    },
  ],
  hubspot: [{ email: "buyer@studio.io", name: "Shopify buyer", at: t1 }],
});
