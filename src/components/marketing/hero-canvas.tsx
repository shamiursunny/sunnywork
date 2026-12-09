import { AppIcon } from "@/components/app-icon";

const NODES = [
  { id: "a", app: "webhooks", x: 40, y: 88, label: "Webhook" },
  { id: "b", app: "flow", x: 200, y: 88, label: "Router" },
  { id: "c", app: "slack", x: 360, y: 28, label: "Slack" },
  { id: "d", app: "gmail", x: 360, y: 88, label: "Gmail" },
  { id: "e", app: "sheets", x: 360, y: 148, label: "Sheets" },
];

function path(a: (typeof NODES)[number], b: (typeof NODES)[number]) {
  const x1 = a.x + 56;
  const y1 = a.y + 28;
  const x2 = b.x;
  const y2 = b.y + 28;
  const c = Math.max(40, (x2 - x1) * 0.5);
  return `M ${x1} ${y1} C ${x1 + c} ${y1}, ${x2 - c} ${y2}, ${x2} ${y2}`;
}

export function HeroCanvas() {
  return (
    <div className="relative overflow-hidden rounded-xl border border-border bg-canvas shadow-[var(--shadow-lift)]">
      <div className="canvas-dots absolute inset-0" />
      <div className="relative aspect-[16/10] min-h-[280px] w-full sm:aspect-[16/9]">
        <svg className="absolute inset-0 size-full" viewBox="0 0 520 220" fill="none">
          {[
            path(NODES[0], NODES[1]),
            path(NODES[1], NODES[2]),
            path(NODES[1], NODES[3]),
            path(NODES[1], NODES[4]),
          ].map((d) => (
            <path
              key={d}
              d={d}
              stroke="color-mix(in oklab, var(--color-fg) 28%, transparent)"
              strokeWidth="2"
              strokeDasharray="5 6"
            />
          ))}
        </svg>
        {NODES.map((n, i) => (
          <div
            key={n.id}
            className="absolute flex flex-col items-center"
            style={{ left: `${(n.x / 520) * 100}%`, top: `${(n.y / 220) * 100}%` }}
          >
            <div className="relative">
              <span className="absolute -left-1 -top-1 z-10 flex size-5 items-center justify-center rounded-full bg-ink text-[10px] font-medium text-primary-fg">
                {i + 1}
              </span>
              <div className="flex size-14 items-center justify-center rounded-full border-2 border-surface bg-surface shadow-[var(--shadow-soft)]">
                <AppIcon appId={n.app} size={40} />
              </div>
            </div>
            <span className="mt-1.5 text-[11px] font-medium text-muted">{n.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
