import { useEffect } from "react";
import { useMakeStore } from "@/lib/make/store";

export function ScenarioScheduler() {
  const tick = useMakeStore((s) => s.tickSchedules);
  useEffect(() => {
    const start = window.setTimeout(() => {
      if (!document.hidden) void tick();
    }, 1500);
    const id = window.setInterval(() => {
      if (document.hidden) return;
      void tick();
    }, 30_000);
    return () => {
      window.clearTimeout(start);
      window.clearInterval(id);
    };
  }, [tick]);
  return null;
}
