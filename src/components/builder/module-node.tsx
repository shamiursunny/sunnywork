import { memo, type PointerEvent } from "react";
import { Plus } from "lucide-react";
import { AppIcon } from "@/components/app-icon";
import { getApp, getModule } from "@/lib/make/catalog";
import type { ModuleNode as Node, StepLog } from "@/lib/make/types";
import { cn } from "@/lib/utils";

const SIZE = 72;

export const ModuleNodeView = memo(function ModuleNodeView({
  node,
  number,
  selected,
  status,
  onSelect,
  onAdd,
  onPointerDown,
}: {
  node: Node;
  number: number;
  selected: boolean;
  status?: StepLog["status"];
  onSelect: () => void;
  onAdd: () => void;
  onPointerDown: (e: PointerEvent) => void;
}) {
  const app = getApp(node.appId);
  const mod = getModule(node.appId, node.moduleId);
  const isRouter = node.moduleId === "router";
  return (
    <div
      className="absolute flex flex-col items-center"
      style={{ left: node.x, top: node.y, width: SIZE }}
    >
      <button
        type="button"
        onPointerDown={onPointerDown}
        onClick={(e) => {
          e.stopPropagation();
          onSelect();
        }}
        className={cn(
          "relative flex size-[72px] items-center justify-center rounded-full border-2 bg-surface shadow-[var(--shadow-soft)]",
          selected ? "border-primary" : "border-surface",
          status === "running" && "ring-4 ring-primary/30",
          status === "success" && "ring-2 ring-success",
          status === "error" && "ring-2 ring-danger",
          status === "skipped" && "opacity-50",
          status === "ignored" && "ring-2 ring-warning",
          node.errorHandler === "route" && "outline outline-offset-2 outline-danger/40",
          isRouter && "rounded-[18px]",
        )}
        aria-label={mod?.name ?? node.moduleId}
      >
        <span className="absolute -left-1 -top-1 z-10 flex size-5 items-center justify-center rounded-full bg-ink text-[10px] font-medium text-primary-fg">
          {number}
        </span>
        <AppIcon appId={node.appId} size={44} />
      </button>
      <p className="mt-1.5 max-w-[120px] truncate text-center text-[11px] font-medium text-fg">
        {mod?.name ?? node.moduleId}
      </p>
      <p className="max-w-[120px] truncate text-center text-[10px] text-subtle">{app?.name}</p>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onAdd();
        }}
        className="absolute right-[-18px] top-[26px] flex size-7 items-center justify-center rounded-full border border-border bg-surface text-muted shadow-sm hover:text-fg"
        aria-label="Add module"
      >
        <Plus className="size-3.5" />
      </button>
    </div>
  );
});

export const MODULE_SIZE = SIZE;
