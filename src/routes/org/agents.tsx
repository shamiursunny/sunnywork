import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { llmPing, grokComplete, customLlmComplete } from "@/lib/make/server-fns";
import { useMakeStore } from "@/lib/make/store";
import type { Agent } from "@/lib/make/types";
import { JarvisPanel } from "@/components/org/jarvis-panel";
import { formatRelative } from "@/lib/utils";

export const Route = createFileRoute("/org/agents")({ component: AgentsPage });

const OPENAI_URL = "https://api.openai.com/v1/chat/completions";
const GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta";
const OPENAI_MODELS = ["gpt-4o-mini", "gpt-4o", "gpt-4.1-mini", "gpt-4.1", "o4-mini"];
const GEMINI_MODELS = ["gemini-2.0-flash", "gemini-2.5-flash", "gemini-1.5-flash", "gemini-1.5-pro"];

const BUILTIN: {
  id: string;
  provider: NonNullable<Agent["provider"]>;
  name: string;
  model: string;
  url: string;
  models: string[];
}[] = [
  { id: "ag_openai", provider: "openai", name: "OpenAI", model: "gpt-4o-mini", url: OPENAI_URL, models: OPENAI_MODELS },
  { id: "ag_gemini", provider: "gemini", name: "Google Gemini", model: "gemini-2.0-flash", url: GEMINI_URL, models: GEMINI_MODELS },
];

function AgentsPage() {
  const agents = useMakeStore((s) => s.agents);
  const addAgent = useMakeStore((s) => s.addAgent);
  const upsertAgent = useMakeStore((s) => s.upsertAgent);
  const removeAgent = useMakeStore((s) => s.removeAgent);
  const [name, setName] = useState("");
  const [system, setSystem] = useState("");
  const [provider, setProvider] = useState<NonNullable<Agent["provider"]>>("grok");
  const [model, setModel] = useState("grok-4.5");
  const [baseUrl, setBaseUrl] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const custom = agents.filter((a) => a.id !== "ag_openai" && a.id !== "ag_gemini");

  return (
    <div className="flex-1 p-4 md:p-8">
      <h1 className="font-display text-2xl font-semibold tracking-tight">AI agents</h1>
      <p className="mt-1 text-sm text-muted">
        Maia is this platform’s agent. Describe a job and Maia builds it from these modules, runs it, and can save the workflow as a tool. OpenAI and Gemini use your own API key.
      </p>
      <JarvisPanel />

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <ProviderCard
          title="Maia"
          status="connected"
          hint="Included · no separate API key"
          model="openai"
          busy={busy === "grok"}
          onCheck={async () => {
            setBusy("grok");
            const res = await llmPing({ data: { provider: "grok" } });
            setBusy(null);
            if (res.ok) toast.success("Maia is ready");
            else toast.error(res.error);
          }}
        />
        {BUILTIN.map((b) => {
          const saved = agents.find((a) => a.id === b.id);
          return (
            <BuiltinCard
              key={b.id}
              spec={b}
              saved={saved}
              busy={busy === b.id}
              onBusy={setBusy}
              onSave={(patch) => {
                upsertAgent({
                  id: b.id,
                  name: b.name,
                  system: patch.system || saved?.system || "You are a concise operations agent.",
                  model: patch.model || b.model,
                  tools: saved?.tools ?? [b.provider],
                  createdAt: saved?.createdAt ?? new Date().toISOString(),
                  provider: b.provider,
                  apiKey: patch.apiKey,
                  baseUrl: b.url,
                  status: patch.status,
                  lastCheckedAt: patch.lastCheckedAt,
                });
                if (patch.status !== "error" && patch.status !== "connected") {
                  toast.success(`${b.name} saved`);
                }
              }}
            />
          );
        })}
      </div>

      <form
        className="mt-8 space-y-3 rounded-lg border border-border bg-surface p-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          if (provider !== "grok" && !apiKey.trim()) {
            toast.error("API key is required for this provider");
            return;
          }
          if (provider === "custom" && !baseUrl.trim()) {
            toast.error("API URI is required");
            return;
          }
          const extra: Partial<Agent> = {
            provider,
            model: model.trim() || (provider === "gemini" ? "gemini-2.0-flash" : provider === "openai" ? "gpt-4o-mini" : "grok-4.5"),
            baseUrl:
              provider === "openai"
                ? OPENAI_URL
                : provider === "gemini"
                  ? GEMINI_URL
                  : baseUrl.trim() || undefined,
            apiKey: apiKey.trim() || undefined,
            status: "unchecked",
          };
          addAgent(name.trim(), system.trim() || "You are a concise operations agent.", extra);
          setName("");
          setSystem("");
          setApiKey("");
          toast.success("Agent created");
        }}
      >
        <p className="text-sm font-medium">New named agent</p>
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Agent name" required />
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-xs font-medium">
            Provider
            <select
              className="mt-1 h-10 w-full rounded-sm border border-border bg-surface px-3 text-sm"
              value={provider}
              onChange={(e) => {
                const next = e.target.value as NonNullable<Agent["provider"]>;
                setProvider(next);
                setModel(
                  next === "gemini" ? "gemini-2.0-flash" : next === "openai" ? "gpt-4o-mini" : next === "grok" ? "grok-4.5" : model,
                );
                setBaseUrl(next === "openai" ? OPENAI_URL : next === "gemini" ? GEMINI_URL : "");
              }}
            >
              <option value="grok">Maia (included)</option>
              <option value="openai">OpenAI</option>
              <option value="gemini">Google Gemini</option>
              <option value="custom">Custom URI</option>
            </select>
          </label>
          <label className="block text-xs font-medium">
            Model
            {provider === "openai" || provider === "gemini" ? (
              <select
                className="mt-1 h-10 w-full rounded-sm border border-border bg-surface px-3 text-sm"
                value={model}
                onChange={(e) => setModel(e.target.value)}
              >
                {(provider === "openai" ? OPENAI_MODELS : GEMINI_MODELS).map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            ) : (
              <Input className="mt-1" value={model} onChange={(e) => setModel(e.target.value)} />
            )}
          </label>
        </div>
        {provider === "custom" ? (
          <Input value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} placeholder="https://…/v1/chat/completions" required />
        ) : null}
        {provider !== "grok" ? (
          <Input type="password" autoComplete="off" value={apiKey} onChange={(e) => setApiKey(e.target.value)} placeholder="API key" />
        ) : null}
        <Textarea value={system} onChange={(e) => setSystem(e.target.value)} placeholder="System prompt" />
        <Button type="submit">Create agent</Button>
      </form>

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {custom.map((a) => (
          <article key={a.id} className="rounded-lg border border-border bg-surface p-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-medium">{a.name}</h2>
                <p className="text-xs text-subtle">
                  {a.provider ?? "grok"} · {a.model}
                  {a.status === "connected" ? " · connected" : a.status === "error" ? " · error" : ""}
                </p>
              </div>
              <Button variant="ghost" size="sm" onClick={() => removeAgent(a.id)}>
                Delete
              </Button>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-muted">{a.system}</p>
            <AskAgent
              label={a.name}
              ask={(goal) =>
                (a.provider ?? "grok") === "grok"
                  ? grokComplete({ data: { prompt: goal, system: a.system, maxTokens: 400 } })
                  : customLlmComplete({
                      data: {
                        provider: a.provider || "custom",
                        url: a.baseUrl || "",
                        apiKey: a.apiKey || "",
                        model: a.model,
                        prompt: goal,
                        system: a.system,
                        maxTokens: 400,
                      },
                    })
              }
            />
            <p className="mt-2 text-xs text-subtle">{formatRelative(a.createdAt)}</p>
          </article>
        ))}
      </div>
    </div>
  );
}

function AskAgent({
  label,
  ask,
}: {
  label: string;
  ask: (goal: string) => Promise<{ ok: true; text: string } | { ok: false; error: string }>;
}) {
  const [goal, setGoal] = useState("");
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="mt-3 space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (!goal.trim()) return;
        setBusy(true);
        void ask(goal.trim()).then((res) => {
          setBusy(false);
          if (!res.ok) {
            toast.error(res.error);
            return;
          }
          setReply(res.text);
        }).catch(() => {
          setBusy(false);
          toast.error("The agent could not answer.");
        });
      }}
    >
      <Input value={goal} onChange={(e) => setGoal(e.target.value)} placeholder={`Ask ${label}`} />
      <Button type="submit" size="sm" variant="secondary" disabled={busy || !goal.trim()}>
        {busy ? "Asking…" : "Ask agent"}
      </Button>
      {reply ? <p className="text-sm leading-relaxed">{reply}</p> : null}
    </form>
  );
}

function StatusPill({ status }: { status?: Agent["status"] }) {
  const label = status === "connected" ? "Connected" : status === "error" ? "Error" : "Not connected";
  const cls =
    status === "connected" ? "text-success" : status === "error" ? "text-danger" : "text-subtle";
  return <span className={`text-[11px] font-medium uppercase tracking-wider ${cls}`}>{label}</span>;
}

function ProviderCard({
  title,
  status,
  hint,
  model,
  busy,
  onCheck,
}: {
  title: string;
  status: Agent["status"];
  hint: string;
  model: string;
  busy: boolean;
  onCheck: () => void;
}) {
  return (
    <article className="rounded-lg border border-border bg-surface p-4">
      <div className="flex items-start justify-between gap-2">
        <h2 className="font-medium">{title}</h2>
        <StatusPill status={status} />
      </div>
      <p className="mt-1 text-xs text-subtle">{model}</p>
      <p className="mt-3 text-sm text-muted">{hint}</p>
      <AskAgent label={title} ask={(goal) => grokComplete({ data: { prompt: goal, system: "You are a concise operations agent.", maxTokens: 400 } })} />
      <Button size="sm" variant="secondary" className="mt-4" disabled={busy} onClick={onCheck}>
        {busy ? "Checking…" : "Check API"}
      </Button>
    </article>
  );
}

function BuiltinCard({
  spec,
  saved,
  busy,
  onBusy,
  onSave,
}: {
  spec: (typeof BUILTIN)[number];
  saved?: Agent;
  busy: boolean;
  onBusy: (id: string | null) => void;
  onSave: (patch: Partial<Agent>) => void;
}) {
  const [key, setKey] = useState(saved?.apiKey ?? "");
  const [model, setModel] = useState(saved?.model || spec.model);
  const [system, setSystem] = useState(saved?.system ?? "");
  return (
    <article className="rounded-lg border border-border bg-surface p-4">
      <div className="flex items-start justify-between gap-2">
        <h2 className="font-medium">{spec.name}</h2>
        <StatusPill status={saved?.status} />
      </div>
      <p className="mt-1 truncate text-[11px] text-subtle">{spec.url}</p>
      <label className="mt-3 block text-xs font-medium">
        Model
        <select
          className="mt-1 h-10 w-full rounded-sm border border-border bg-surface px-3 text-sm"
          value={model}
          onChange={(e) => setModel(e.target.value)}
        >
          {spec.models.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      </label>
      <label className="mt-3 block text-xs font-medium">
        API key
        <Input
          className="mt-1"
          type="password"
          autoComplete="off"
          value={key}
          onChange={(e) => setKey(e.target.value)}
          placeholder={spec.provider === "openai" ? "sk-…" : "Gemini API key"}
        />
      </label>
      <Textarea
        className="mt-3"
        value={system}
        onChange={(e) => setSystem(e.target.value)}
        placeholder="Optional system prompt"
      />
      <div className="mt-4 flex gap-2">
        <Button
          size="sm"
          variant="secondary"
          disabled={busy || !key.trim()}
          onClick={() => {
            void (async () => {
              onBusy(spec.id);
              const res = await llmPing({
                data: { provider: spec.provider, url: spec.url, apiKey: key, model },
              });
              onBusy(null);
              if (res.ok) {
                onSave({
                  apiKey: key.trim(),
                  model,
                  system: system.trim(),
                  baseUrl: spec.url,
                  provider: spec.provider,
                  status: "connected",
                  lastCheckedAt: new Date().toISOString(),
                });
                toast.success(`${spec.name} connected`);
              } else {
                onSave({
                  apiKey: key.trim(),
                  model,
                  system: system.trim(),
                  baseUrl: spec.url,
                  provider: spec.provider,
                  status: "error",
                  lastCheckedAt: new Date().toISOString(),
                });
                toast.error(res.error);
              }
            })();
          }}
        >
          {busy ? "Checking…" : "Check API"}
        </Button>
        <Button
          size="sm"
          disabled={!key.trim()}
          onClick={() =>
            onSave({
              apiKey: key.trim(),
              model,
              system: system.trim(),
              baseUrl: spec.url,
              provider: spec.provider,
              status: saved?.status ?? "unchecked",
            })
          }
        >
          Save
        </Button>
      </div>
      {key.trim() ? (
        <AskAgent
          label={spec.name}
          ask={(goal) =>
            customLlmComplete({
              data: {
                provider: spec.provider,
                url: spec.url,
                apiKey: key.trim(),
                model,
                prompt: goal,
                system: system.trim() || "You are a concise operations agent.",
                maxTokens: 400,
              },
            })
          }
        />
      ) : null}
    </article>
  );
}
