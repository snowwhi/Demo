import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { requireRole } from "@/lib/authGuard";
import { useAppSelector } from "@/store";
import { Skeleton } from "@/components/ui/skeleton";
import { Info, ArrowLeft } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

export const Route = createFileRoute("/admin/employees/$id/activity")({
  ssr: false,
  beforeLoad: requireRole("admin", "/admin/login"),
  component: EmployeeActivity,
});

function EmployeeActivity() {
  const { id } = Route.useParams();
  const employees = useAppSelector(s => s.employees.items);
  const employeesLoading = useAppSelector(s => s.employees.loading);
  const sessions = useAppSelector(s => s.activity.sessions);
  const leads = useAppSelector(s => s.leads.items);
  const leadsLoading = useAppSelector(s => s.leads.loading);
  const emp = employees.find(e => e.id === id);

  const isLoading = employeesLoading || leadsLoading;

  if (!emp && !employeesLoading) {
    return <AppShell variant="admin"><p>Employee not found.</p></AppShell>;
  }

  const empSessions = emp
    ? sessions.filter(s => s.employeeId === id).sort((a, b) => b.date.localeCompare(a.date))
    : [];
  const byDate = new Map<string, typeof empSessions>();
  empSessions.forEach(s => {
    const arr = byDate.get(s.date) ?? [];
    arr.push(s);
    byDate.set(s.date, arr);
  });

  const empLeadsByDate = (d: string) =>
    leads.filter(l => l.employeeId === id && l.createdAt.slice(0, 10) === d).length;

  return (
    <AppShell variant="admin">
      <div className="space-y-6">
        <Link to="/admin/employees" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary">
          <ArrowLeft className="h-3 w-3" /> Back to employees
        </Link>

        <div className="flex items-start justify-between gap-4">
          <div>
            {isLoading && !emp ? (
              <>
                <Skeleton className="h-7 w-40" />
                <Skeleton className="mt-2 h-4 w-52" />
              </>
            ) : (
              <>
                <h1 className="text-2xl font-semibold tracking-tight">{emp?.name}</h1>
                <p className="mt-1 text-sm text-muted-foreground">{emp?.email}</p>
              </>
            )}
          </div>
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <button className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-3 py-1.5 text-xs text-muted-foreground">
                  <Info className="h-3 w-3" /> In-tab activity
                </button>
              </TooltipTrigger>
              <TooltipContent className="max-w-xs">
                Times below reflect activity within this browser app only.
                They can't capture time spent outside this tab.
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>

        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Sessions</th>
                <th className="px-4 py-3">Active</th>
                <th className="px-4 py-3">Idle</th>
                <th className="px-4 py-3">Leads submitted</th>
                <th className="px-4 py-3">Details</th>
              </tr>
            </thead>
            <tbody>
              {isLoading && byDate.size === 0 ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="border-t border-border">
                    <td className="px-4 py-3"><Skeleton className="h-4 w-20" /></td>
                    <td className="px-4 py-3"><Skeleton className="h-4 w-6" /></td>
                    <td className="px-4 py-3"><Skeleton className="h-4 w-14" /></td>
                    <td className="px-4 py-3"><Skeleton className="h-4 w-14" /></td>
                    <td className="px-4 py-3"><Skeleton className="h-4 w-6" /></td>
                    <td className="px-4 py-3"><Skeleton className="h-4 w-32" /></td>
                  </tr>
                ))
              ) : (
                Array.from(byDate.entries()).map(([date, list]) => {
                  const active = list.reduce((s, x) => s + x.activeMinutes, 0);
                  const idle = list.reduce((s, x) => s + x.idleMinutes, 0);
                  return (
                    <tr key={date} className="border-t border-border align-top">
                      <td className="px-4 py-3 font-medium">{date}</td>
                      <td className="px-4 py-3">{list.length}</td>
                      <td className="px-4 py-3">{Math.floor(active / 60)}h {active % 60}m</td>
                      <td className="px-4 py-3 text-muted-foreground">{Math.floor(idle / 60)}h {idle % 60}m</td>
                      <td className="px-4 py-3">{empLeadsByDate(date)}</td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        {list.map(s => (
                          <div key={s.id}>
                            {new Date(s.loginTime).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                            {" → "}
                            {s.logoutTime ? new Date(s.logoutTime).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "active"}
                          </div>
                        ))}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
