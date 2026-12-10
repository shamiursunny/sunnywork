import { useEffect, useState, type ReactNode } from "react";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { cacheBelongsTo } from "@/lib/make/cache-owner";
import { useMakeStore } from "@/lib/make/store";

export function ClientGate({ children }: { children: ReactNode }) {
  const { user, isPending } = useCurrentUserState();
  const cacheOwnerId = useMakeStore((s) => s.cacheOwnerId);
  const userId = user?.id;
  const isDevFallback = user?.isDevFallback ?? false;
  const [persistReady, setPersistReady] = useState(() => useMakeStore.persist.hasHydrated());
  const setHydrated = useMakeStore((s) => s.setHydrated);

  useEffect(() => {
    if (persistReady) {
      setHydrated(true);
      return;
    }
    const persist = useMakeStore.persist;
    const finish = () => {
      setPersistReady(true);
      setHydrated(true);
    };
    if (persist.hasHydrated()) finish();
    else {
      const unsub = persist.onFinishHydration(finish);
      void persist.rehydrate();
      return unsub;
    }
  }, [persistReady, setHydrated]);

  useEffect(() => {
    if (!persistReady || isPending || !userId) return;
    if (!useMakeStore.persist.hasHydrated()) return;
    const state = useMakeStore.getState();
    if (!cacheBelongsTo(state.cacheOwnerId, userId, isDevFallback)) state.resetForUser(userId);
    else if (state.cacheOwnerId !== userId) state.tagCacheOwner(userId);
    setHydrated(true);
  }, [persistReady, isPending, userId, isDevFallback, cacheOwnerId, setHydrated]);

  const ownerOk = user ? cacheBelongsTo(cacheOwnerId, user.id, user.isDevFallback) : false;
  if (!persistReady || isPending || !user || !ownerOk) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-bg text-sm text-muted">
        Loading workspace…
      </div>
    );
  }
  return children;
}
