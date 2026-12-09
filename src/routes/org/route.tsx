import { createFileRoute } from "@tanstack/react-router";
import { OrgShell } from "@/components/org/shell";

export const Route = createFileRoute("/org")({
  component: OrgShell,
});
