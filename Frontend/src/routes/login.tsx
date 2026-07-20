import { createFileRoute } from "@tanstack/react-router";
import { LoginCard } from "@/components/LoginCard";

export const Route = createFileRoute("/login")({
  ssr: false,
  component: () => <LoginCard variant="employee" />,
});
