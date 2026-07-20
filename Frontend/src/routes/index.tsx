import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  beforeLoad: () => {
    if (typeof window === "undefined") return;
    const raw = localStorage.getItem("lms_auth");
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (parsed?.role === "admin") throw redirect({ to: "/admin/dashboard" });
        if (parsed?.role === "employee") throw redirect({ to: "/dashboard" });
      } catch (e) {
        if (e && typeof e === "object" && "to" in (e as any)) throw e;
      }
    }
    throw redirect({ to: "/login" });
  },
  component: () => null,
});
