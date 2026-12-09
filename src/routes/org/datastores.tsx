import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { uid } from "@/lib/make/ids";
import { useMakeStore } from "@/lib/make/store";

export const Route = createFileRoute("/org/datastores")({ component: DataStoresPage });

function csvCell(value: unknown) {
  const text = value == null ? "" : String(value);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function recordsToCsv(records: Record<string, unknown>[]) {
  const keys = Array.from(
    new Set(records.flatMap((r) => Object.keys(r).filter((k) => k !== "_id" && k !== "_at"))),
  );
  const lines = [keys.map(csvCell).join(",")];
  for (const record of records) lines.push(keys.map((k) => csvCell(record[k])).join(","));
  return lines.join("\n");
}

function csvToRecords(text: string): Record<string, unknown>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const src = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else quoted = false;
      } else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i += 1;
      row.push(cell);
      cell = "";
      if (row.some((part) => part !== "")) rows.push(row);
      row = [];
    } else cell += ch;
  }
  if (cell.length || row.length) {
    row.push(cell);
    if (row.some((part) => part !== "")) rows.push(row);
  }
  if (rows.length < 2) return [];
  const headers = rows[0] ?? [];
  return rows.slice(1).map((parts) => {
    const record: Record<string, unknown> = {};
    headers.forEach((header, index) => {
      if (header) record[header] = parts[index] ?? "";
    });
    return record;
  });
}

function DataStoresPage() {
  const stores = useMakeStore((s) => s.stores);
  const workspace = useMakeStore((s) => s.workspace);
  const addStore = useMakeStore((s) => s.addStore);
  const updateStore = useMakeStore((s) => s.updateStore);
  const removeStore = useMakeStore((s) => s.removeStore);
  const [name, setName] = useState("");
  const [uniqueKey, setUniqueKey] = useState("email");
  const [open, setOpen] = useState(stores[0]?.id ?? "");
  const [draft, setDraft] = useState('{"email":"new@acme.io","name":"New lead"}');
  const [editingId, setEditingId] = useState<string | null>(null);

  const outputs = [
    { label: "Slack", items: workspace.slack.map((x) => `${x.channel} · ${x.text}`) },
    { label: "Gmail", items: workspace.gmail.map((x) => `${x.dir} · ${x.subject} → ${x.to}`) },
    { label: "Sheets", items: workspace.sheets.map((x) => `${x.sheet} · ${JSON.stringify(x.row)}`) },
    { label: "HubSpot", items: workspace.hubspot.map((x) => x.email) },
    { label: "Asana", items: workspace.asana.map((x) => `${x.project} · ${x.name}`) },
  ].filter((g) => g.items.length);

  const active = stores.find((d) => d.id === open);

  function addRecord() {
    if (!active) return;
    let rec: Record<string, unknown>;
    try {
      rec = JSON.parse(draft) as Record<string, unknown>;
    } catch {
      toast.error("Record must be JSON");
      return;
    }
    rec._id = rec._id ?? uid("rec");
    rec._at = new Date().toISOString();
    if (active.uniqueKey) {
      const k = active.uniqueKey;
      const val = rec[k];
      if (val != null && active.records.some((r) => String(r[k]) === String(val))) {
        toast.error(`Duplicate ${k}: ${String(val)}`);
        return;
      }
    }
    updateStore(active.id, {
      records: [rec, ...active.records],
      keys: Array.from(new Set([...active.keys, ...Object.keys(rec)])),
    });
    toast.success("Record added");
  }

  function startEdit(record: Record<string, unknown>) {
    setEditingId(String(record._id ?? ""));
    const copy = { ...record };
    delete copy._id;
    delete copy._at;
    setDraft(JSON.stringify(copy, null, 2));
  }

  function saveRecord() {
    if (!active || !editingId) return;
    let rec: Record<string, unknown>;
    try {
      rec = JSON.parse(draft) as Record<string, unknown>;
    } catch {
      toast.error("Record must be JSON");
      return;
    }
    rec._id = editingId;
    rec._at = new Date().toISOString();
    if (active.uniqueKey) {
      const k = active.uniqueKey;
      const val = rec[k];
      if (val != null && active.records.some((r) => String(r._id) !== editingId && String(r[k]) === String(val))) {
        toast.error(`Duplicate ${k}: ${String(val)}`);
        return;
      }
    }
    updateStore(active.id, {
      records: active.records.map((r) => (String(r._id) === editingId ? rec : r)),
      keys: Array.from(new Set([...active.keys, ...Object.keys(rec)])),
    });
    setEditingId(null);
    setDraft('{"email":"new@acme.io","name":"New lead"}');
    toast.success("Record updated");
  }

  return (
    <div className="flex-1 p-4 md:p-8">
      <h1 className="font-display text-2xl font-semibold tracking-tight">Data stores</h1>
      <p className="mt-1 text-sm text-muted">Structured records with an optional unique key, plus app writes from runs.</p>
      <form
        className="mt-6 flex flex-col gap-2 sm:flex-row"
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          const ds = addStore(name.trim(), uniqueKey.trim() || undefined);
          setOpen(ds.id);
          setName("");
          toast.success("Data store created");
        }}
      >
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Store name" className="max-w-xs" />
        <Input
          value={uniqueKey}
          onChange={(e) => setUniqueKey(e.target.value)}
          placeholder="Unique key (optional)"
          className="max-w-[200px]"
        />
        <Button type="submit">Create</Button>
      </form>
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        {stores.map((ds) => (
          <article key={ds.id} className="rounded-lg border border-border bg-surface p-4">
            <button type="button" className="flex w-full items-center justify-between" onClick={() => setOpen(ds.id)}>
              <h2 className="font-medium">{ds.name}</h2>
              <span className="text-xs text-subtle">
                {ds.records.length} records{ds.uniqueKey ? ` · unique ${ds.uniqueKey}` : ""}
              </span>
            </button>
            {open === ds.id ? (
              <div className="mt-3 space-y-3">
                <label className="block text-xs">
                  Unique key
                  <Input
                    className="mt-1"
                    value={ds.uniqueKey ?? ""}
                    placeholder="e.g. email"
                    onChange={(e) => updateStore(ds.id, { uniqueKey: e.target.value || undefined })}
                  />
                </label>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      const blob = new Blob([recordsToCsv(ds.records)], { type: "text/csv" });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement("a");
                      a.href = url;
                      a.download = `${ds.name.replace(/[^\w.-]+/g, "_")}.csv`;
                      a.click();
                      URL.revokeObjectURL(url);
                    }}
                  >
                    Export CSV
                  </Button>
                  <label className="inline-flex h-9 cursor-pointer items-center rounded-sm border border-border px-3 text-sm">
                    Import CSV
                    <input
                      type="file"
                      accept=".csv,text/csv"
                      className="sr-only"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = "";
                        if (!file) return;
                        void file.text().then((raw) => {
                          const incoming = csvToRecords(raw).map((record) => ({
                            ...record,
                            _id: uid("rec"),
                            _at: new Date().toISOString(),
                          }));
                          if (!incoming.length) {
                            toast.error("CSV needs a header row and at least one record");
                            return;
                          }
                          updateStore(ds.id, {
                            records: [...incoming, ...ds.records],
                            keys: Array.from(new Set([...ds.keys, ...Object.keys(incoming[0] ?? {})])),
                          });
                          toast.success(`Imported ${incoming.length} records`);
                        });
                      }}
                    />
                  </label>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="text-subtle">
                        {ds.keys.slice(0, 6).map((k) => (
                          <th key={k} className="px-2 py-1 font-medium">
                            {k}
                          </th>
                        ))}
                        <th className="px-2 py-1" />
                      </tr>
                    </thead>
                    <tbody>
                      {ds.records.map((r, i) => (
                        <tr key={String(r._id ?? i)} className="border-t border-border">
                          {ds.keys.slice(0, 6).map((k) => (
                            <td key={k} className="px-2 py-1.5 font-mono">
                              {String(r[k] ?? "")}
                            </td>
                          ))}
                          <td className="px-2 py-1.5">
                            <button
                              type="button"
                              className="mr-2 text-[11px] text-primary"
                              onClick={() => startEdit(r)}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              className="text-[11px] text-danger"
                              onClick={() =>
                                updateStore(ds.id, { records: ds.records.filter((_, idx) => idx !== i) })
                              }
                            >
                              Delete
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <Textarea
                  className="font-mono text-xs"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                />
                <div className="flex gap-2">
                  {editingId ? (
                    <>
                      <Button size="sm" onClick={saveRecord}>
                        Save record
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setEditingId(null);
                          setDraft('{"email":"new@acme.io","name":"New lead"}');
                        }}
                      >
                        Cancel
                      </Button>
                    </>
                  ) : (
                    <Button size="sm" onClick={addRecord}>
                      Add record
                    </Button>
                  )}
                  <Button size="sm" variant="ghost" onClick={() => removeStore(ds.id)}>
                    Delete store
                  </Button>
                </div>
              </div>
            ) : null}
          </article>
        ))}
      </div>
      {outputs.length ? (
        <section className="mt-10">
          <h2 className="font-display text-lg font-semibold">App output</h2>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {outputs.map((g) => (
              <article key={g.label} className="rounded-lg border border-border bg-surface p-4">
                <h3 className="text-sm font-medium">{g.label}</h3>
                <ul className="mt-2 space-y-1">
                  {g.items.slice(0, 8).map((item, i) => (
                    <li key={i} className="truncate text-xs text-muted">
                      {item}
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
