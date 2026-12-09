import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("size-8", className)} aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="currentColor" className="text-primary" />
      <circle cx="16" cy="16" r="5.2" fill="white" />
      <g stroke="white" strokeWidth="1.7" strokeLinecap="round">
        <path d="M16 5.2v3.1M16 23.7v3.1M5.2 16h3.1M23.7 16h3.1" />
        <path d="M8.2 8.2l2.2 2.2M21.6 21.6l2.2 2.2M23.8 8.2l-2.2 2.2M10.4 21.6l-2.2 2.2" />
      </g>
    </svg>
  );
}

export function Logo({ className, word = true }: { className?: string; word?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2 text-fg", className)}>
      <LogoMark className="size-8" />
      {word ? <span className="font-display text-base font-semibold tracking-tight sm:text-lg">SUNNYWORK</span> : null}
    </span>
  );
}
