import { createFileRoute, Navigate } from "@tanstack/react-router";

export const Route = createFileRoute("/org/rollout")({ component: RolloutPage });

function RolloutPage() {
  return <Navigate to="/org" />;
}
