import { useEffect, useState, type ReactNode } from "react";
import { useMakeStore } from "@/lib/make/store";

export function ClientGate({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(() => useMakeStore.persist.hasHydrated());
  const setHydrated = useMakeStore((s) => s.setHydrated);
  useEffect(() => {
    if (ready) {
      setHydrated(true);
      return;
    }
    const persist = useMakeStore.persist;
    const finish = () => {
      setHydrated(true);
      setReady(true);
    };
    if (persist.hasHydrated()) finish();
    else {
      const unsub = persist.onFinishHydration(finish);
      void persist.rehydrate();
      return unsub;
    }
  }, [ready, setHydrated]);
  if (!ready) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-bg text-sm text-muted">
        Loading workspace…
      </div>
    );
  }
  return children;
}
