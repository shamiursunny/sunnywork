import { useState } from "react";
import { AppIcon } from "@/components/app-icon";
import { MAPPING_FUNCTIONS } from "@/lib/make/functions";
import { getApp, getModule } from "@/lib/make/catalog";
import { objectToFields, tokenFor, type FieldLeaf } from "@/lib/make/schema";
import type { ModuleNode } from "@/lib/make/types";
import { cn } from "@/lib/utils";

function Leaves({
  leaves,
  moduleNumber,
  onPick,
}: {
  leaves: FieldLeaf[];
  moduleNumber: number;
  onPick: (token: string) => void;
}) {
  return (
    <ul className="space-y-0.5 pl-2">
      {leaves.map((leaf) => (
        <li key={leaf.path}>
          <button
            type="button"
            onClick={() => onPick(tokenFor(moduleNumber, leaf.path))}
            className="flex w-full items-center justify-between gap-2 rounded-sm px-2 py-1 text-left hover:bg-sunken"
          >
            <span className="truncate font-mono text-[11px]">{leaf.key}</span>
            <span className="shrink-0 text-[10px] text-subtle">
              {leaf.type} · {leaf.preview}
            </span>
          </button>
          {leaf.children?.length ? <Leaves leaves={leaf.children} moduleNumber={moduleNumber} onPick={onPick} /> : null}
        </li>
      ))}
    </ul>
  );
}

export function MapperPanel({
  modules,
  numbers,
  outputs,
  onPick,
}: {
  modules: ModuleNode[];
  numbers: Record<string, number>;
  outputs: Record<string, unknown>;
  onPick: (token: string) => void;
}) {
  const [open, setOpen] = useState<string | null>(modules.at(-1)?.id ?? null);
  const [tab, setTab] = useState<"fields" | "functions">("fields");

  return (
    <div className="rounded-md border border-border bg-sunken/40">
      <div className="flex border-b border-border">
        <button
          type="button"
          className={cn("flex-1 py-2 text-xs font-medium", tab === "fields" ? "bg-surface text-fg" : "text-muted")}
          onClick={() => setTab("fields")}
        >
          Fields
        </button>
        <button
          type="button"
          className={cn("flex-1 py-2 text-xs font-medium", tab === "functions" ? "bg-surface text-fg" : "text-muted")}
          onClick={() => setTab("functions")}
        >
          Functions
        </button>
      </div>
      {tab === "functions" ? (
        <div className="max-h-56 space-y-1 overflow-y-auto p-2">
          {MAPPING_FUNCTIONS.map((fn) => (
            <button
              key={fn.name}
              type="button"
              onClick={() => onPick(`{{${fn.sample}}}`)}
              className="block w-full rounded-sm px-2 py-1.5 text-left hover:bg-surface"
            >
              <span className="font-mono text-[11px] font-medium">{fn.name}()</span>
              <span className="block text-[10px] text-subtle">{fn.help}</span>
            </button>
          ))}
        </div>
      ) : (
        <div className="max-h-56 overflow-y-auto p-1">
          {modules.length === 0 ? (
            <p className="p-3 text-[11px] text-subtle">Run once or determine data structure to see fields.</p>
          ) : (
            modules.map((node) => {
              const n = numbers[node.id] ?? 0;
              const sample = outputs[node.id] ?? node.dataStructure ?? getModule(node.appId, node.moduleId)?.sample;
              const leaves = objectToFields(sample);
              const expanded = open === node.id;
              return (
                <div key={node.id} className="mb-1">
                  <button
                    type="button"
                    onClick={() => setOpen(expanded ? null : node.id)}
                    className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 hover:bg-surface"
                  >
                    <AppIcon appId={node.appId} size={18} />
                    <span className="truncate text-xs font-medium">
                      {n}. {getModule(node.appId, node.moduleId)?.name}
                    </span>
                    <span className="ml-auto text-[10px] text-subtle">{getApp(node.appId)?.name}</span>
                  </button>
                  {expanded ? (
                    <div className="pb-1">
                      <button
                        type="button"
                        className="mx-2 mb-1 rounded-sm bg-surface px-2 py-1 font-mono text-[11px] text-muted hover:text-fg"
                        onClick={() => onPick(tokenFor(n, ""))}
                      >
                        {`{{${n}}}`} whole bundle
                      </button>
                      <Leaves leaves={leaves} moduleNumber={n} onPick={onPick} />
                    </div>
                  ) : null}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
