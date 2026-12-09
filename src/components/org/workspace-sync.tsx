import { useEffect } from "react";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { mergeSecrets, toAccountPayload, type AccountPayload } from "@/lib/make/account";
import { loadAccount, saveAccount } from "@/lib/make/account-actions";
import { useMakeStore } from "@/lib/make/store";

const WATCH = [
  "orgName",
  "timezone",
  "folders",
  "scenarios",
  "connections",
  "webhooks",
  "stores",
  "agents",
  "customTools",
  "executions",
  "audit",
  "workspace",
  "creditsUsed",
  "creditsPeriod",
  "failureWebhook",
] as const;

export function WorkspaceSync() {
  const { user, isPending } = useCurrentUserState();
  const userId = user?.id;

  useEffect(() => {
    if (isPending || !userId) return;
    let cancel = false;
    let applying = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const save = () => {
      const payload = JSON.stringify(toAccountPayload(useMakeStore.getState()));
      void saveAccount({ data: { payload } }).then((res) => {
        if (cancel || !res.ok) return;
        applying = true;
        useMakeStore.setState({
          plan: res.plan,
          creditsLimit: res.operations,
          cloudSavedAt: res.savedAt,
          touchedAt: res.savedAt,
        });
        applying = false;
      }).catch(() => undefined);
    };

    void loadAccount().then((res) => {
      if (cancel || !res.ok) return;
      useMakeStore.setState({
        billingStatus: res.billingStatus,
        plan: res.plan,
        creditsLimit: res.operations,
      });
      const local = useMakeStore.getState();
      let stored: AccountPayload | null = null;
      if (res.payload) {
        try {
          stored = JSON.parse(res.payload) as AccountPayload;
        } catch {
          stored = null;
        }
      }
      if (stored && res.savedAt > (local.touchedAt || "")) {
        const merged = mergeSecrets(stored, local);
        const period = new Date().toISOString().slice(0, 7);
        applying = true;
        useMakeStore.setState({
          orgName: merged.orgName,
          timezone: merged.timezone,
          folders: merged.folders,
          scenarios: merged.scenarios,
          connections: merged.connections,
          webhooks: merged.webhooks,
          stores: merged.stores,
          agents: merged.agents,
          customTools: merged.customTools,
          executions: merged.executions,
          audit: merged.audit ?? [],
          workspace: merged.workspace,
          creditsUsed: (merged.creditsPeriod || period) === period ? merged.creditsUsed : 0,
          creditsPeriod: period,
          failureWebhook: merged.failureWebhook,
          plan: res.plan,
          creditsLimit: res.operations,
          billingStatus: res.billingStatus,
          cloudSavedAt: res.savedAt,
          touchedAt: res.savedAt,
        });
        applying = false;
        return;
      }
      save();
    }).catch(() => undefined);

    const unsub = useMakeStore.subscribe((state, prev) => {
      if (applying) return;
      if (!WATCH.some((key) => state[key] !== prev[key])) return;
      if (timer) clearTimeout(timer);
      timer = setTimeout(save, 1200);
    });

    return () => {
      cancel = true;
      if (timer) clearTimeout(timer);
      unsub();
    };
  }, [isPending, userId]);

  return null;
}
