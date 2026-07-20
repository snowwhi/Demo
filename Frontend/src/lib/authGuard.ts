import { redirect } from "@tanstack/react-router";

// Client-side guard using localStorage. beforeLoad runs isomorphically,
// so we use ssr: false at route level to keep this purely client-side.
export function requireRole(role: "employee" | "admin", loginPath: string) {
  return () => {
    if (typeof window === "undefined") return;
    try {
      const raw = localStorage.getItem("lms_auth");
      if (!raw) throw redirect({ to: loginPath });
      const parsed = JSON.parse(raw);
      if (!parsed.user || parsed.role !== role) {
        throw redirect({ to: loginPath });
      }
    } catch (e) {
      if (e && typeof e === "object" && "to" in (e as any)) throw e;
      throw redirect({ to: loginPath });
    }
  };
}
