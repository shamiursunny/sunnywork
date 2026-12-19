import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AccountMenu } from "@/components/org/account-menu";
import { PaddleCheckoutButton, PaddlePortalButton } from "@/components/billing/paddle-checkout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { UserAvatar } from "@/lib/auth/gates";
import { useCurrentUser } from "@/lib/auth/use-current-user";
import { PLAN_LIMITS, toAccountPayload } from "@/lib/make/account";
import { deleteAccountData } from "@/lib/make/account-actions";
import { listMyAudit } from "@/lib/make/audit-actions";
import { listMyPrivacyRequests, submitPrivacyRequest, type PrivacyRequestType } from "@/lib/make/privacy-actions";
import { useMakeStore } from "@/lib/make/store";
import { formatNumber } from "@/lib/utils";

export const Route = createFileRoute("/org/settings")({ component: SettingsPage });

const ZONES = [
  "UTC",
  "America/New_York",
  "America/Los_Angeles",
  "Europe/London",
  "Europe/Berlin",
  "Asia/Dhaka",
  "Asia/Singapore",
  "Asia/Tokyo",
];

function SettingsPage() {
  const orgName = useMakeStore((s) => s.orgName);
  const timezone = useMakeStore((s) => s.timezone);
  const setOrgName = useMakeStore((s) => s.setOrgName);
  const setTimezone = useMakeStore((s) => s.setTimezone);
  const creditsUsed = useMakeStore((s) => s.creditsUsed);
  const creditsLimit = useMakeStore((s) => s.creditsLimit);
  const plan = useMakeStore((s) => s.plan);
  const cloudSavedAt = useMakeStore((s) => s.cloudSavedAt);
  const limits = PLAN_LIMITS[plan] ?? PLAN_LIMITS.core;
  const failureWebhook = useMakeStore((s) => s.failureWebhook);
  const setFailureWebhook = useMakeStore((s) => s.setFailureWebhook);
  const reset = useMakeStore((s) => s.reset);
  const clearWorkspace = useMakeStore((s) => s.clearWorkspace);
  const user = useCurrentUser();
  const email = user?.primaryEmail ?? "";
  const name = user?.displayName ?? email.split("@")[0] ?? "Account";
  const [activity, setActivity] = useState<{ id: string; action: string; target: string; detail: string; createdAt: string }[]>([]);
  const [privacyRequests, setPrivacyRequests] = useState<{ id: string; requestType: PrivacyRequestType; status: string; message: string; createdAt: string }[]>([]);
  const [privacySubmitting, setPrivacySubmitting] = useState(false);
  useEffect(() => {
    let live = true;
    listMyAudit()
      .then((res) => {
        if (live && res.ok) setActivity(res.entries);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    let live = true;
    listMyPrivacyRequests()
      .then((res) => {
        if (live && res.ok) setPrivacyRequests(res.requests);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);

  return (
    <div className="flex-1 p-4 md:p-8">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">Profile & settings</h1>
          <p className="mt-1 text-sm text-muted">Account, workspace, and plan.</p>
        </div>
        <AccountMenu />
      </div>

      <section className="mt-8 flex max-w-lg items-center gap-4 rounded-lg border border-border bg-surface p-6">
        <UserAvatar
          imageUrl={user?.profileImageUrl ?? null}
          label={name}
          imgClassName="size-14 rounded-full object-cover"
          fallbackClassName="grid size-14 place-items-center rounded-full bg-primary/15 text-xl font-semibold text-primary"
        />
        <div className="min-w-0">
          <p className="truncate text-lg font-semibold">{name}</p>
          <p className="truncate text-sm text-muted">{email || "No email on this session"}</p>
          <p className="mt-1 text-[11px] uppercase tracking-wider text-subtle">{limits.label} plan</p>
        </div>
      </section>

      <form
        className="mt-6 max-w-lg space-y-5 rounded-lg border border-border bg-surface p-6"
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          const next = String(data.get("org") ?? "").trim();
          if (next) setOrgName(next);
          setTimezone(String(data.get("tz") ?? "UTC"));
          const hook = String(data.get("hook") ?? "").trim();
          if (hook) {
            try {
              const url = new URL(hook);
              if (url.protocol !== "https:") throw new Error("HTTPS required");
            } catch {
              toast.error("Failure alert must be an https URL");
              return;
            }
          }
          setFailureWebhook(hook);
          toast.success("Profile saved");
        }}
      >
        <label className="block text-sm font-medium">
          Organization
          <Input name="org" className="mt-1.5" defaultValue={orgName} required />
        </label>
        <label className="block text-sm font-medium">
          Timezone
          <select
            name="tz"
            defaultValue={timezone}
            className="mt-1.5 h-10 w-full rounded-sm border border-border bg-surface px-3 text-sm"
          >
            {ZONES.map((z) => (
              <option key={z} value={z}>
                {z}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm font-medium">
          Failure alert URL
          <Input
            name="hook"
            className="mt-1.5"
            defaultValue={failureWebhook}
            placeholder="https://example.com/hooks/scenario-failed"
          />
          <span className="mt-1 block text-xs text-subtle">
            On a failed run we POST JSON to this HTTPS address. Leave empty to only keep the error in History.
          </span>
        </label>
        <div>
          <p className="text-sm font-medium">Plan</p>
          <p className="mt-1 text-sm text-muted">
            {limits.label}. {formatNumber(limits.operations)} operations and {limits.scenarios} scenarios. Pro is billed
            through Paddle. The plan changes only after Paddle sends a signed webhook. An admin suspension still blocks runs.
            {cloudSavedAt ? ` Last saved ${cloudSavedAt.slice(0, 16).replace("T", " ")} UTC.` : ""}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <PaddleCheckoutButton label={plan === "pro" ? "Update payment" : "Upgrade to Pro"} />
            <PaddlePortalButton />
          </div>
        </div>
        <div>
          <p className="text-sm font-medium">Operations this period</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">
            {formatNumber(creditsUsed)}
            <span className="text-sm font-normal text-muted"> / {formatNumber(creditsLimit)}</span>
          </p>
        </div>
        <Button type="submit">Save profile</Button>
      </form>

      <section className="mt-6 max-w-lg rounded-lg border border-border bg-surface p-6">
        <h2 className="text-sm font-medium">Privacy requests</h2>
        <p className="mt-1 text-xs leading-relaxed text-muted">
          Submit a request about personal data associated with this signed-in account. Requests are reviewed manually;
          submitting one does not itself export or erase data.
        </p>
        <form
          className="mt-4 space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (privacySubmitting) return;
            const form = e.currentTarget;
            const data = new FormData(form);
            const requestType = String(data.get("requestType") ?? "access") as PrivacyRequestType;
            const message = String(data.get("message") ?? "");
            setPrivacySubmitting(true);
            void submitPrivacyRequest({ data: { requestType, message } })
              .then(async (res) => {
                if (!res.ok) {
                  toast.error(res.error);
                  return;
                }
                toast.success("Privacy request submitted");
                form.reset();
                const latest = await listMyPrivacyRequests();
                if (latest.ok) setPrivacyRequests(latest.requests);
              })
              .catch(() => toast.error("The privacy request could not be submitted"))
              .finally(() => setPrivacySubmitting(false));
          }}
        >
          <label className="block text-sm font-medium">
            Request type
            <select name="requestType" defaultValue="access" className="mt-1.5 h-10 w-full rounded-sm border border-border bg-surface px-3 text-sm">
              <option value="access">Access to my personal data</option>
              <option value="export">Data portability / export</option>
              <option value="rectification">Correct inaccurate data</option>
              <option value="erasure">Erasure / deletion request</option>
              <option value="restriction">Restrict processing</option>
              <option value="objection">Object to processing</option>
              <option value="other">Other privacy request</option>
            </select>
          </label>
          <label className="block text-sm font-medium">
            Additional details (optional)
            <textarea name="message" maxLength={2000} rows={3} className="mt-1.5 w-full rounded-sm border border-border bg-surface px-3 py-2 text-sm" placeholder="Describe the request. Do not include passwords, API keys or other secrets." />
          </label>
          <Button type="submit" disabled={privacySubmitting}>
            {privacySubmitting ? "Submitting…" : "Submit privacy request"}
          </Button>
        </form>
        <div className="mt-5 border-t border-border pt-4">
          <p className="text-sm font-medium">Your recent requests</p>
          {privacyRequests.length === 0 ? (
            <p className="mt-2 text-xs text-muted">No privacy requests submitted from this account.</p>
          ) : (
            <ul className="mt-2 space-y-3">
              {privacyRequests.map((request) => (
                <li key={request.id} className="text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium capitalize">{request.requestType.replace("_", " ")}</span>
                    <span className="rounded border border-border px-2 py-0.5 capitalize text-muted">{request.status.replace("_", " ")}</span>
                  </div>
                  <p className="mt-1 text-muted">{request.createdAt.slice(0, 16).replace("T", " ")} UTC</p>
                </li>
              ))}
            </ul>
          )}
        </div>
        <p className="mt-4 text-xs leading-relaxed text-muted">
          Current workspace download and erase controls below are limited to the saved workspace copy. They do not
          represent complete account deletion or deletion of billing, authentication, audit, provider or backup records.
        </p>
      </section>

      <section className="mt-6 max-w-lg rounded-lg border border-border bg-surface p-6">
        <h2 className="text-sm font-medium">Recent activity</h2>
        <p className="mt-1 text-xs text-muted">Security-relevant events recorded for this account (latest 50).</p>
        {activity.length === 0 ? (
          <p className="mt-3 text-sm text-muted">No recorded activity yet.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {activity.map((entry) => (
              <li key={entry.id} className="text-sm">
                <span className="font-medium">{entry.action}</span>{" "}
                <span className="text-muted">
                  {entry.target} {entry.detail} · {entry.createdAt.slice(0, 16).replace("T", " ")}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="mt-6 flex max-w-lg flex-col gap-2">
        <Button
          variant="secondary"
          onClick={() => {
            const state = useMakeStore.getState();
            const file = {
              ...toAccountPayload(state),
              connections: state.connections,
              agents: state.agents,
            };
            const blob = new Blob([JSON.stringify(file, null, 2)], { type: "application/json" });
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = "workspace.json";
            a.click();
            URL.revokeObjectURL(url);
            toast.message("Workspace file downloaded. It includes API keys stored in this browser.");
          }}
        >
          Download a copy
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            if (!window.confirm("Replace this workspace with the sample scenarios?")) return;
            reset();
            toast.success("Workspace restored to the sample scenarios");
          }}
        >
          Reset sample workspace
        </Button>
        <Button
          variant="danger"
          onClick={() => {
            if (!window.confirm("Erase every scenario, connection, and saved copy for this account? This cannot be undone.")) return;
            void deleteAccountData()
              .then((res) => {
                if (!res.ok) {
                  toast.error("The saved copy could not be erased");
                  return;
                }
                clearWorkspace();
                toast.success("Workspace erased");
              })
              .catch(() => toast.error("The saved copy could not be erased"));
          }}
        >
          Erase workspace
        </Button>
      </div>
    </div>
  );
}
