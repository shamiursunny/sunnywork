import { useEffect, useState } from "react";
import { toast } from "sonner";
import { parseMaiaReply } from "@/components/builder/maia";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { maiaChat } from "@/lib/make/server-fns";
import { useMakeStore } from "@/lib/make/store";

type Line = { role: "you" | "jarvis"; text: string };

function toolNameFrom(message: string) {
  const quoted = message.match(/\b(?:named|called)\s+["“']([^"”']{1,60})["”']/i)?.[1];
  const plain = message.match(/\b(?:named|called)\s+([A-Za-z][\w -]{1,40})/i)?.[1];
  return (quoted || plain)?.trim();
}

export function JarvisPanel() {
  const tools = useMakeStore((s) => s.customTools ?? []);
  const addCustomTool = useMakeStore((s) => s.addCustomTool);
  const addAgent = useMakeStore((s) => s.addAgent);
  const createScenario = useMakeStore((s) => s.createScenario);
  const run = useMakeStore((s) => s.run);
  const runCustomTool = useMakeStore((s) => s.runCustomTool);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [lines, setLines] = useState<Line[]>([
    {
      role: "jarvis",
      text: "Describe the job. Maia builds it from this platform’s modules and runs it at once. There is no approval step. Ask Maia to save it as a tool if you want to run the same job again. A repeat continues only while this site stays open. Maia will not invent an API URL.",
    },
  ]);

  useEffect(() => {
    const state = useMakeStore.getState();
    if (!state.agents.some((agent) => agent.name === "Maia" || agent.name === "Jarvis")) {
      addAgent(
        "Maia",
        "Platform agent. Build the requested job from existing modules, run it, and save a reusable tool when asked.",
        { provider: "grok", model: "openai", tools: ["http", "browser", "datastore", "grok", "tools"] },
      );
    }
  }, [addAgent]);

  function report(exec: Awaited<ReturnType<typeof run>>, saved?: string) {
    const outcome = !exec
      ? "The job did not start."
      : exec.status === "success"
        ? `Done. ${exec.operations} operations.`
        : `Stopped: ${exec.steps.find((step) => step.status === "error")?.error || "the job failed"}`;
    setLines((list) => [...list, { role: "jarvis", text: saved ? `${outcome} ${saved}` : outcome }]);
  }

  async function send() {
    const message = input.trim();
    if (!message || busy) return;
    setInput("");
    setLines((list) => [...list, { role: "you", text: message }]);
    setBusy(true);
    try {
      const known = tools.find((tool) => message.toLowerCase().includes(tool.name.toLowerCase()));
      const reuse = known && /\b(run|use|again|repeat)\b/i.test(message) && !/\b(save|create|build|new|change)\b/i.test(message);
      if (reuse && known) {
        report(await runCustomTool(known.name), `Used the saved tool “${known.name}”.`);
        return;
      }
      const res = await maiaChat({
        data: {
          message,
          scenarioSummary: `Saved tools: ${tools.map((tool) => tool.name).join(", ") || "none"}. You are Maia, this platform’s agent. If the user asks to save a tool, include "tool" with the same modules.`,
        },
      });
      if (!res.ok) {
        setLines((list) => [...list, { role: "jarvis", text: res.error }]);
        return;
      }
      const parsed = parseMaiaReply(res.text);
      if (!parsed) {
        setLines((list) => [...list, { role: "jarvis", text: "I could not build a runnable job from that reply." }]);
        return;
      }
      const wantsSave = Boolean(parsed.tool) || /\b(save|remember|reuse)\b/i.test(message);
      const toolName = parsed.tool?.name || toolNameFrom(message) || parsed.name || "Saved tool";
      if (wantsSave) {
        addCustomTool({
          name: toolName,
          description: parsed.tool?.description || parsed.description || message.slice(0, 240),
          modules: parsed.tool?.modules.length ? parsed.tool.modules : parsed.modules,
          edges: parsed.tool?.modules.length ? parsed.tool.edges : parsed.edges,
        });
        toast.success(`Saved tool “${toolName}”`);
      }
      const scenario = createScenario({
        name: parsed.name || toolName,
        description: parsed.description || parsed.tool?.description || "",
        modules: parsed.modules,
        edges: parsed.edges,
        status: "on",
      });
      if (!scenario) {
        setLines((list) => [...list, { role: "jarvis", text: "This plan's scenario limit is reached." }]);
        return;
      }
      report(await run(scenario.id), wantsSave ? `Saved the tool “${toolName}”.` : undefined);
    } catch (err) {
      setLines((list) => [...list, { role: "jarvis", text: err instanceof Error ? err.message : "The job failed" }]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-6 rounded-lg border border-border bg-surface p-4">
      <h2 className="text-sm font-semibold">Maia</h2>
      <p className="mt-1 text-sm text-muted">
        Maia is this platform’s agent. It builds the job from these modules, runs it, and can save it as a tool in this browser.
      </p>
      <div className="mt-3 max-h-64 space-y-2 overflow-y-auto">
        {lines.map((line, index) => (
          <p key={index} className={`rounded-md px-3 py-2 text-sm ${line.role === "you" ? "bg-primary text-primary-fg" : "bg-sunken"}`}>
            {line.text}
          </p>
        ))}
      </div>
      {tools.length ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {tools.map((tool) => (
            <Button
              key={tool.id}
              type="button"
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() => {
                setBusy(true);
                void runCustomTool(tool.name)
                  .then((exec) => report(exec, `Used “${tool.name}”.`))
                  .catch((err: unknown) =>
                    setLines((list) => [...list, { role: "jarvis", text: err instanceof Error ? err.message : "The tool failed" }]),
                  )
                  .finally(() => setBusy(false));
              }}
            >
              {tool.name}
            </Button>
          ))}
        </div>
      ) : null}
      <form
        className="mt-3"
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <Textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Read https://shamiur.com/contact and save it as a tool named Contact form"
          className="min-h-20"
        />
        <Button type="submit" className="mt-2" disabled={busy}>
          {busy ? "Working" : "Do it"}
        </Button>
      </form>
    </section>
  );
}
