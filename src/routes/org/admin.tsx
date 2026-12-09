import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { isAdminEmail, PLAN_PRICE_CENTS } from "@/lib/make/admin";
import { adminAddInvoice, adminDesk, adminUpdateClient } from "@/lib/make/admin-functions";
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

type Desk = { clients: Client[]; invoices: Invoice[]; listedMonthlyCents: number };

function money(cents: number) {
  return `$${(cents / 100).toFixed(2)}`;
}

function AdminPage() {
  const { user, isPending } = useCurrentUserState();
  const allowed = isAdminEmail(user?.primaryEmail);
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

  if (isPending) return <div className="p-8 text-sm text-muted">Loading session…</div>;
  if (!allowed) {
    return (
      <div className="p-4 md:p-8">
        <h1 className="font-display text-2xl font-semibold tracking-tight">Admin</h1>
        <p className="mt-2 max-w-xl text-sm text-muted">
          Clients and billing are limited to the signed-in account shamiur.sunny@gmail.com. This session is{" "}
          {user?.primaryEmail || "not signed in with an email"}.
        </p>
      </div>
    );
  }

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
