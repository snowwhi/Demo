import { createFileRoute, Outlet } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { requireRole } from "@/lib/authGuard";

export const Route = createFileRoute("/dashboard")({
  ssr: false,
  beforeLoad: requireRole("employee", "/login"),
  component: () => (
    <AppShell variant="employee">
      <Outlet />
    </AppShell>
  ),
});
