import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { adminPaymentSettings, adminSavePayment, adminTestPayment } from "@/lib/make/paddle-actions";

type PaymentView = {
  enabled: boolean;
  environment: "sandbox" | "live";
  tokenHint: string;
  priceId: string;
  secretHint: string;
  keyHint: string;
  webhookUrl: string;
  gaps: string[];
};

export function PaymentSettings() {
  const [view, setView] = useState<PaymentView | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [environment, setEnvironment] = useState<"sandbox" | "live">("sandbox");
  const [clientToken, setClientToken] = useState("");
  const [priceId, setPriceId] = useState("");
  const [webhookSecret, setWebhookSecret] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  useEffect(() => {
    void adminPaymentSettings().then((res) => {
      if (!res.ok) {
        setNote(res.error);
        return;
      }
      setView(res);
      setEnabled(res.enabled);
      setEnvironment(res.environment);
      setPriceId(res.priceId);
    }).catch(() => setNote("Could not load payment settings."));
  }, []);

  function payload() {
    return { enabled, environment, clientToken, priceId, webhookSecret, apiKey };
  }

  return (
    <section className="mt-6 rounded-lg border border-border bg-surface p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold">Payments</h2>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            Turn Paddle on when the four boxes below are filled. Sandbox uses test cards. Live charges real money.
          </p>
        </div>
        <p className={`text-sm font-medium ${enabled ? "text-success" : "text-muted"}`}>{enabled ? "Activated" : "Deactivated"}</p>
      </div>

      <label className="mt-4 flex items-center gap-2 text-sm">
        <input type="checkbox" checked={enabled} onChange={(event) => setEnabled(event.target.checked)} />
        Accept Pro payments
      </label>

      <label className="mt-4 block text-sm">
        Environment
        <select
          className="mt-1 h-10 w-full max-w-xs rounded-sm border border-border bg-bg px-3 text-sm"
          value={environment}
          onChange={(event) => setEnvironment(event.target.value === "live" ? "live" : "sandbox")}
        >
          <option value="sandbox">Sandbox — test cards, no real charge</option>
          <option value="live">Live — real charges</option>
        </select>
      </label>

      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <label className="block text-sm">
          Client-side token
          <Input className="mt-1" value={clientToken} onChange={(event) => setClientToken(event.target.value)} placeholder={view?.tokenHint || "Starts with test_ or live_"} autoComplete="off" />
        </label>
        <label className="block text-sm">
          Pro price ID
          <Input className="mt-1" value={priceId} onChange={(event) => setPriceId(event.target.value)} placeholder="pri_…" autoComplete="off" />
        </label>
        <label className="block text-sm">
          Notification secret
          <Input className="mt-1" value={webhookSecret} onChange={(event) => setWebhookSecret(event.target.value)} placeholder={view?.secretHint || "From Paddle notifications"} autoComplete="off" />
        </label>
        <label className="block text-sm">
          API key
          <Input className="mt-1" type="password" value={apiKey} onChange={(event) => setApiKey(event.target.value)} placeholder={view?.keyHint || "Server key from Paddle"} autoComplete="off" />
        </label>
      </div>
      <p className="mt-2 text-xs text-subtle">Leave a box blank to keep the value already saved. Nothing here is shown to customers.</p>

      <div className="mt-4">
        <p className="text-sm font-medium">Notification URL</p>
        <p className="mt-1 break-all text-sm text-muted">{view?.webhookUrl || "/api/paddle/webhook"}</p>
        <p className="mt-1 text-xs text-subtle">
          In Paddle, add a notification destination with this address. Include subscription created, updated, canceled, paused, and transaction completed.
        </p>
        <Button
          type="button"
          variant="outline"
          className="mt-2"
          onClick={() => {
            const url = view?.webhookUrl || "/api/paddle/webhook";
            void navigator.clipboard.writeText(url).then(
              () => toast.success("Address copied"),
              () => toast.error("Could not copy. Select the address and copy it yourself."),
            );
          }}
        >
          Copy address
        </Button>
      </div>

      {view && view.gaps.length > 0 ? (
        <ul className="mt-4 list-disc space-y-1 pl-5 text-sm text-muted">
          {view.gaps.map((gap) => (
            <li key={gap}>{gap}</li>
          ))}
        </ul>
      ) : null}
      {note ? <p className="mt-3 text-sm text-danger">{note}</p> : null}

      <div className="mt-4 flex flex-wrap gap-2">
        <Button
          type="button"
          disabled={busy}
          onClick={() => {
            setBusy(true);
            setNote("");
            void adminSavePayment({ data: payload() }).then((res) => {
              setBusy(false);
              if (!res.ok) {
                setNote(res.error);
                toast.error(res.error);
                return;
              }
              setView(res);
              setEnabled(res.enabled);
              setEnvironment(res.environment);
              setPriceId(res.priceId);
              setClientToken("");
              setWebhookSecret("");
              setApiKey("");
              setNote(res.enabled ? "Payments are on." : "Payments are off. The details were saved.");
              toast.success(res.enabled ? "Payments activated" : "Payments saved");
            }).catch(() => {
              setBusy(false);
              setNote("Could not save payment settings.");
              toast.error("Could not save payment settings.");
            });
          }}
        >
          Save
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          onClick={() => {
            setBusy(true);
            setNote("");
            void adminTestPayment({ data: payload() }).then((res) => {
              setBusy(false);
              if (!res.ok) {
                setNote(res.error);
                toast.error(res.error);
                return;
              }
              setNote(res.message);
              toast.success(res.message);
            }).catch(() => {
              setBusy(false);
              setNote("Could not reach Paddle.");
              toast.error("Could not reach Paddle.");
            });
          }}
        >
          Test connection
        </Button>
      </div>
    </section>
  );
}
