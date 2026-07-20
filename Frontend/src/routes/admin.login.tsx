import { createFileRoute } from "@tanstack/react-router";
import { LoginCard } from "@/components/LoginCard";

export const Route = createFileRoute("/admin/login")({
  ssr: false,
  component: () => <LoginCard variant="admin" />,
});
