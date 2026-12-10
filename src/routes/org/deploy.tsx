import { createFileRoute, Navigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { listCloudProjects, redeployCloud } from "@/lib/make/server-fns";
import { useAdminAccess } from "@/lib/make/use-admin-access";

export const Route = createFileRoute("/org/deploy")({ component: DeployPage });

type Project = { id: string; name: string; framework: string; updatedAt: number };

function DeployPage() {
  const { isAdmin, checking } = useAdminAccess();
  const [token, setToken] = useState("");
  const [projects, setProjects] = useState<Project[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [result, setResult] = useState("");

  if (checking) return <div className="flex-1 p-8 text-sm text-muted">Loading session…</div>;
  if (!isAdmin) return <Navigate to="/org" />;

  return (
    <div className="flex-1 p-4 md:p-8">
      <h1 className="font-display text-2xl font-semibold tracking-tight">Cloud</h1>
      <p className="mt-1 max-w-xl text-sm text-muted">
        Redeploy a Vercel project you already own. The token is sent to Vercel for this request and is not saved in the workspace.
      </p>
      <form
        className="mt-6 flex max-w-xl flex-col gap-2 sm:flex-row"
        onSubmit={(e) => {
          e.preventDefault();
          setBusy("list");
          setResult("");
          void listCloudProjects({ data: { token } }).then((res) => {
            setBusy(null);
            if (!res.ok) {
              toast.error(res.error);
              return;
            }
            setProjects(res.projects);
            toast.success(res.projects.length ? `${res.projects.length} projects` : "No projects on this token");
          }).catch(() => {
            setBusy(null);
            toast.error("Could not reach Vercel.");
          });
        }}
      >
        <Input
          type="password"
          autoComplete="off"
          value={token}
          onChange={(e) => setToken(e.target.value)}
          placeholder="Vercel token"
          className="sm:flex-1"
        />
        <Button type="submit" disabled={busy !== null}>
          {busy === "list" ? "Checking…" : "List projects"}
        </Button>
      </form>
      <div className="mt-6 max-w-xl overflow-hidden rounded-lg border border-border bg-surface">
        {projects.length === 0 ? (
          <p className="px-4 py-6 text-sm text-muted">No projects loaded.</p>
        ) : (
          projects.map((project) => (
            <div key={project.id} className="flex items-center justify-between gap-3 border-b border-border px-4 py-3 last:border-0">
              <div className="min-w-0">
                <p className="truncate font-medium">{project.name}</p>
                <p className="text-xs text-subtle">{project.framework}</p>
              </div>
              <Button
                size="sm"
                variant="secondary"
                disabled={busy !== null}
                onClick={() => {
                  setBusy(project.id);
                  setResult("");
                  void redeployCloud({ data: { token, projectId: project.id, name: project.name } }).then((res) => {
                    setBusy(null);
                    if (!res.ok) {
                      toast.error(res.error);
                      return;
                    }
                    setResult(`${res.readyState} ${res.url}`.trim());
                    toast.success("Redeploy requested");
                  }).catch(() => {
                    setBusy(null);
                    toast.error("Could not redeploy.");
                  });
                }}
              >
                {busy === project.id ? "Deploying…" : "Redeploy"}
              </Button>
            </div>
          ))
        )}
      </div>
      {result ? <p className="mt-4 text-sm">{result}</p> : null}
    </div>
  );
}
