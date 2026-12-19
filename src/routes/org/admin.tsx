import { createFileRoute, Navigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PLAN_PRICE_CENTS } from "@/lib/make/admin";
import { adminAddInvoice, adminDesk, adminGrantAccess, adminRevokeAccess, adminUpdateClient } from "@/lib/make/admin-functions";
import { adminAuditLog } from "@/lib/make/audit-actions";
import { adminListPrivacyRequests, adminUpdatePrivacyRequest, type PrivacyRequestStatus } from "@/lib/make/privacy-actions";
import { useAdminAccess } from "@/lib/make/use-admin-access";
import type { PlanId } from "@/lib/make/account";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { formatNumber } from "@/lib/utils";
import { PaymentSettings } from "@/components/org/payment-settings";

export const Route = createFileRoute("/org/admin")({ component: AdminPage });

type Client = {
  id: string;
  name: string;
  email: string;
  createdAt: string;
  plan: PlanId;
  status: "active" | "suspended";
  company: string;
  note: string;
  scenarios: number;
  operationsUsed: number;
  operationsLimit: number;
  updatedAt: string;
  paddleStatus: string;
  adminAccess: boolean;
};

type Invoice = {
  id: string;
  userId: string;
  email: string;
  amountCents: number;
  status: "open" | "paid" | "void";
  period: string;
  note: string;
  createdAt: string;
};

type Grant = { email: string; userId: string | null; grantedBy: string; createdAt: string };
type PrivacyRequest = { id: string; userId: string; email: string; requestType: string; message: string; status: PrivacyRequestStatus; createdAt: string; updatedAt: string; reviewedAt: string | null };

type Desk = { clients: Client[]; invoices: Invoice[]; grants: Grant[]; listedMonthlyCents: number };

function money(cents: number) {
  return `$${(cents / 100).toFixed(2)}`;
}

function AdminPage() {
  const { isPending } = useCurrentUserState();
  const { isAdmin: allowed, isSuperAdmin, checking } = useAdminAccess();
  const [grantEmail, setGrantEmail] = useState("");
  const [auditEntries, setAuditEntries] = useState<{ id: string; actorEmail: string; action: string; target: string; detail: string; createdAt: string }[]>([]);
  const [privacyRequests, setPrivacyRequests] = useState<PrivacyRequest[]>([]);
  const [privacyBusyId, setPrivacyBusyId] = useState<string | null>(null);
  const [desk, setDesk] = useState<Desk | null>(null);
  const [error, setError] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [company, setCompany] = useState("");
  const [note, setNote] = useState("");
  const [plan, setPlan] = useState<PlanId>("core");
  const [status, setStatus] = useState<"active" | "suspended">("active");
  const [amount, setAmount] = useState("29.00");
  const [period, setPeriod] = useState(new Date().toISOString().slice(0, 7));
  const [invoiceStatus, setInvoiceStatus] = useState<"open" | "paid" | "void">("open");
  const [invoiceNote, setInvoiceNote] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!allowed) return;
    void adminDesk().then((res) => {
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setDesk(res);
      setSelectedId((current) => current ?? res.clients[0]?.id ?? null);
    }).catch(() => setError("Could not load clients."));
  }, [allowed]);

  useEffect(() => {
    if (!allowed) return;
    void adminAuditLog()
      .then((res) => {
        if (res.ok) setAuditEntries(res.entries);
      })
      .catch(() => {});
  }, [allowed]);

  useEffect(() => {
    if (!allowed) return;
    void adminListPrivacyRequests()
      .then((res) => {
        if (res.ok) setPrivacyRequests(res.requests);
      })
      .catch(() => setError("Could not load privacy requests."));
  }, [allowed]);

  const selected = desk?.clients.find((client) => client.id === selectedId) ?? null;

  useEffect(() => {
    if (!selected) return;
    setCompany(selected.company);
    setNote(selected.note);
    setPlan(selected.plan);
    setStatus(selected.status);
  }, [selected]);

  function apply(next: Desk) {
    setDesk(next);
  }

  if (isPending || checking) return <div className="p-8 text-sm text-muted">Loading session…</div>;
  if (!allowed) return <Navigate to="/org" />;

  const openCents = (desk?.invoices ?? []).filter((row) => row.status === "open").reduce((sum, row) => sum + row.amountCents, 0);

  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-4 md:p-8">
      <h1 className="font-display text-2xl font-semibold tracking-tight">Clients and billing</h1>
      <p className="mt-1 max-w-2xl text-sm text-muted">
        Signed-in accounts, the plan that sets their allowance, and the invoice ledger. Paddle payments are turned on or off in
        the panel below. A suspended client cannot run scenarios.
      </p>
      {error ? <p className="mt-4 text-sm text-danger">{error}</p> : null}
      <PaymentSettings />

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        <div className="rounded-lg border border-border bg-surface px-4 py-3">
          <p className="text-xs uppercase tracking-wider text-subtle">Clients</p>
          <p className="mt-1 font-display text-2xl font-semibold">{formatNumber(desk?.clients.length ?? 0)}</p>
        </div>
        <div className="rounded-lg border border-border bg-surface px-4 py-3">
          <p className="text-xs uppercase tracking-wider text-subtle">Listed Pro / month</p>
          <p className="mt-1 font-display text-2xl font-semibold">{money(desk?.listedMonthlyCents ?? 0)}</p>
        </div>
        <div className="rounded-lg border border-border bg-surface px-4 py-3">
          <p className="text-xs uppercase tracking-wider text-subtle">Open invoices</p>
          <p className="mt-1 font-display text-2xl font-semibold">{money(openCents)}</p>
        </div>
      </div>

      {isSuperAdmin ? (
        <section className="mt-8 rounded-lg border border-border bg-surface p-4">
          <h2 className="font-medium">Admin dashboard access</h2>
          <p className="mt-1 text-sm text-muted">
            Only the super admin account (shamiur.sunny@gmail.com) can grant or revoke admin access. A granted account
            can use this dashboard and payment settings, but cannot grant access to anyone else.
          </p>
          <form
            className="mt-3 flex flex-wrap gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              setBusy(true);
              void adminGrantAccess({ data: { email: grantEmail } }).then((res) => {
                setBusy(false);
                if (!res.ok) {
                  toast.error(res.error);
                  return;
                }
                setDesk((prev) => (prev ? { ...prev, grants: res.grants } : prev));
                setGrantEmail("");
                toast.success("Admin access granted");
              }).catch(() => {
                setBusy(false);
                toast.error("Could not grant admin access.");
              });
            }}
          >
            <Input
              value={grantEmail}
              onChange={(event) => setGrantEmail(event.target.value)}
              placeholder="Email to grant admin access"
              aria-label="Email to grant admin access"
              className="max-w-xs flex-1"
            />
            <Button type="submit" disabled={busy || !grantEmail.trim()}>
              Grant admin access
            </Button>
          </form>
          <ul className="mt-3 space-y-2">
            {(desk?.grants ?? []).map((grant) => (
              <li key={grant.email} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border px-3 py-2 text-sm">
                <span>
                  {grant.email}
                  <span className="text-subtle"> · granted by {grant.grantedBy}</span>
                </span>
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy}
                  onClick={() => {
                    setBusy(true);
                    void adminRevokeAccess({ data: { email: grant.email } }).then((res) => {
                      setBusy(false);
                      if (!res.ok) {
                        toast.error(res.error);
                        return;
                      }
                      setDesk((prev) => (prev ? { ...prev, grants: res.grants } : prev));
                      toast.success("Admin access revoked");
                    }).catch(() => {
                      setBusy(false);
                      toast.error("Could not revoke admin access.");
                    });
                  }}
                >
                  Revoke
                </Button>
              </li>
            ))}
            {desk && desk.grants.length === 0 ? <li className="text-sm text-muted">No granted admins. Only the super admin account has access.</li> : null}
          </ul>
        </section>
      ) : null}

      <section className="mt-8 rounded-lg border border-border bg-surface p-4">
        <h2 className="font-medium">Audit log</h2>
        <p className="mt-1 text-sm text-muted">Latest admin, payment, API key, and webhook events across all accounts.</p>
        {auditEntries.length === 0 ? (
          <p className="mt-3 text-sm text-muted">No recorded events yet.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {auditEntries.map((entry) => (
              <li key={entry.id} className="text-sm">
                <span className="font-medium">{entry.action}</span>{" "}
                <span className="text-muted">
                  by {entry.actorEmail || "system"} · {entry.target} {entry.detail} · {entry.createdAt.slice(0, 16).replace("T", " ")}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-8 rounded-lg border border-border bg-surface p-4">
        <h2 className="font-medium">Privacy request review</h2>
        <p className="mt-1 text-sm text-muted">
          Review requests submitted by signed-in users. Status changes are recorded for internal tracking; this panel does not send a response to the requester or perform an export or deletion.
        </p>
        {privacyRequests.length === 0 ? (
          <p className="mt-3 text-sm text-muted">No privacy requests are currently recorded.</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {privacyRequests.map((request) => (
              <li key={request.id} className="rounded-md border border-border p-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-medium capitalize">{request.requestType.replace("_", " ")}</p>
                    <p className="text-xs text-muted">{request.email} · {request.createdAt.slice(0, 16).replace("T", " ")} UTC</p>
                  </div>
                  <span className="rounded border border-border px-2 py-0.5 text-xs capitalize">{request.status.replace("_", " ")}</span>
                </div>
                {request.message ? <p className="mt-2 whitespace-pre-wrap text-sm text-muted">{request.message}</p> : null}
                {request.reviewedAt ? <p className="mt-2 text-xs text-subtle">Last reviewed {request.reviewedAt.slice(0, 16).replace("T", " ")} UTC</p> : null}
                <div className="mt-3 flex flex-wrap gap-2">
                  {(["in_review", "fulfilled", "declined"] as const).map((nextStatus) => (
                    <Button
                      key={nextStatus}
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={privacyBusyId === request.id || request.status === nextStatus}
                      onClick={() => {
                        setPrivacyBusyId(request.id);
                        void adminUpdatePrivacyRequest({ data: { requestId: request.id, status: nextStatus } })
                          .then(async (res) => {
                            if (!res.ok) {
                              toast.error(res.error);
                              return;
                            }
                            toast.success("Privacy request status updated");
                            const latest = await adminListPrivacyRequests();
                            if (latest.ok) setPrivacyRequests(latest.requests);
                          })
                          .catch(() => toast.error("Could not update the privacy request"))
                          .finally(() => setPrivacyBusyId(null));
                      }}
                    >
                      {nextStatus === "in_review" ? "Mark in review" : nextStatus === "fulfilled" ? "Mark fulfilled" : "Decline"}
                    </Button>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-sunken text-xs uppercase tracking-wider text-subtle">
              <tr>
                <th className="px-3 py-2 font-medium">Client</th>
                <th className="px-3 py-2 font-medium">Plan</th>
                <th className="px-3 py-2 font-medium">Status</th>
                <th className="px-3 py-2 font-medium">Scenarios</th>
                <th className="px-3 py-2 font-medium">Ops</th>
              </tr>
            </thead>
            <tbody>
              {(desk?.clients ?? []).map((client) => (
                <tr
                  key={client.id}
                  className={`cursor-pointer border-t border-border ${selectedId === client.id ? "bg-sunken" : ""}`}
                  onClick={() => setSelectedId(client.id)}
                >
                  <td className="px-3 py-2">
                    <p className="font-medium">{client.name}</p>
                    <p className="text-xs text-subtle">{client.email}</p>
                  </td>
                  <td className="px-3 py-2">{client.plan === "pro" ? "Pro" : "Free"}</td>
                  <td className="px-3 py-2">{client.status}</td>
                  <td className="px-3 py-2">{client.scenarios}</td>
                  <td className="px-3 py-2">
                    {formatNumber(client.operationsUsed)} / {formatNumber(client.operationsLimit)}
                  </td>
                </tr>
              ))}
              {desk && desk.clients.length === 0 ? (
                <tr>
                  <td className="px-3 py-6 text-muted" colSpan={5}>
                    No accounts yet. A client appears after they sign in.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>

        {selected ? (
          <aside className="space-y-4 rounded-lg border border-border bg-surface p-4">
            <div>
              <p className="font-medium">{selected.name}</p>
              <p className="text-xs text-subtle">{selected.email}</p>
              {selected.paddleStatus ? <p className="mt-1 text-xs text-muted">Paddle: {selected.paddleStatus}</p> : null}
              {selected.adminAccess ? <p className="mt-1 text-xs text-muted">Admin dashboard access: granted</p> : null}
            </div>
            <label className="block text-sm">
              Company
              <Input className="mt-1" value={company} onChange={(event) => setCompany(event.target.value)} />
            </label>
            <label className="block text-sm">
              Plan
              <select
                className="mt-1 h-10 w-full rounded-sm border border-border bg-bg px-3 text-sm"
                value={plan}
                onChange={(event) => setPlan(event.target.value === "pro" ? "pro" : "core")}
              >
                <option value="core">Free · {money(PLAN_PRICE_CENTS.core)} · 1,000 ops · 10 scenarios</option>
                <option value="pro">Pro · {money(PLAN_PRICE_CENTS.pro)} / month · 100,000 ops · 500 scenarios</option>
              </select>
            </label>
            <label className="block text-sm">
              Account status
              <select
                className="mt-1 h-10 w-full rounded-sm border border-border bg-bg px-3 text-sm"
                value={status}
                onChange={(event) => setStatus(event.target.value === "suspended" ? "suspended" : "active")}
              >
                <option value="active">Active</option>
                <option value="suspended">Suspended</option>
              </select>
            </label>
            <label className="block text-sm">
              Internal note
              <textarea
                className="mt-1 min-h-20 w-full rounded-md border border-border bg-bg px-3 py-2 text-sm outline-none"
                value={note}
                onChange={(event) => setNote(event.target.value)}
              />
            </label>
            <Button
              type="button"
              disabled={busy}
              onClick={() => {
                setBusy(true);
                void adminUpdateClient({ data: { userId: selected.id, plan, status, company, note } }).then((res) => {
                  setBusy(false);
                  if (!res.ok) {
                    toast.error(res.error);
                    return;
                  }
                  apply(res);
                  toast.success("Client saved");
                }).catch(() => {
                  setBusy(false);
                  toast.error("Could not save the client.");
                });
              }}
            >
              Save client
            </Button>
            <form
              className="space-y-2 border-t border-border pt-4"
              onSubmit={(event) => {
                event.preventDefault();
                const cents = Math.round(Number(amount) * 100);
                setBusy(true);
                void adminAddInvoice({
                  data: { userId: selected.id, amountCents: cents, status: invoiceStatus, period, note: invoiceNote },
                }).then((res) => {
                  setBusy(false);
                  if (!res.ok) {
                    toast.error(res.error);
                    return;
                  }
                  apply(res);
                  setInvoiceNote("");
                  toast.success("Invoice recorded");
                }).catch(() => {
                  setBusy(false);
                  toast.error("Could not record the invoice.");
                });
              }}
            >
              <p className="text-sm font-medium">Record an invoice</p>
              <Input value={amount} onChange={(event) => setAmount(event.target.value)} inputMode="decimal" aria-label="Amount in dollars" />
              <Input value={period} onChange={(event) => setPeriod(event.target.value)} aria-label="Period YYYY-MM" />
              <select
                className="h-10 w-full rounded-sm border border-border bg-bg px-3 text-sm"
                value={invoiceStatus}
                onChange={(event) => setInvoiceStatus(event.target.value === "paid" || event.target.value === "void" ? event.target.value : "open")}
              >
                <option value="open">Open</option>
                <option value="paid">Paid</option>
                <option value="void">Void</option>
              </select>
              <Input value={invoiceNote} onChange={(event) => setInvoiceNote(event.target.value)} placeholder="Note" />
              <Button type="submit" variant="outline" disabled={busy}>
                Add invoice
              </Button>
            </form>
          </aside>
        ) : null}
      </div>

      <section className="mt-8 pb-8">
        <h2 className="text-sm font-medium">Invoices</h2>
        <ul className="mt-3 space-y-2">
          {(desk?.invoices ?? []).map((invoice) => (
            <li key={invoice.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border px-3 py-2 text-sm">
              <span>
                {invoice.email} · {invoice.period} · {invoice.status}
                {invoice.note ? <span className="text-subtle"> · {invoice.note}</span> : null}
              </span>
              <span className="font-medium">{money(invoice.amountCents)}</span>
            </li>
          ))}
          {desk && desk.invoices.length === 0 ? <li className="text-sm text-muted">No invoices recorded.</li> : null}
        </ul>
      </section>
    </div>
  );
}
