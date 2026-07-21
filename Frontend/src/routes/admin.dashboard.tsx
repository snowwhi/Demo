import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { requireRole } from "@/lib/authGuard";
import { useAppSelector, useAppDispatch } from "@/store";
import { fetchDashboardStats, fetchLeadsByStatus, fetchLeadsByEmployee, fetchUpcomingMeetings } from "@/store/dashboardSlice";
import { PieChart, Pie, Cell, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Legend } from "recharts";
import { useEffect, useState } from "react";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";

export const Route = createFileRoute("/admin/dashboard")({
  ssr: false,
  beforeLoad: requireRole("admin", "/admin/login"),
  component: AdminDashboard,
});

const COLORS = ["oklch(0.63 0.19 260)", "oklch(0.72 0.18 60)", "oklch(0.7 0.15 150)", "oklch(0.6 0.22 20)"];

function AdminDashboard() {
  const dispatch = useAppDispatch();
  const { stats, leadsByStatus, leadsByEmployee, upcomingMeetings, loading } = useAppSelector(s => s.dashboard);
  
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  useEffect(() => {
    dispatch(fetchDashboardStats({ dateFrom, dateTo }));
    dispatch(fetchLeadsByStatus({ dateFrom, dateTo }));
    dispatch(fetchLeadsByEmployee({ dateFrom, dateTo }));
    dispatch(fetchUpcomingMeetings());
  }, [dispatch, dateFrom, dateTo]);

  const statusData = leadsByStatus.map(s => ({ name: s.status, value: s.count }));

  const perEmployee = leadsByEmployee.map(e => ({
    name: e.employeeName ? e.employeeName.split(" ")[0] : "—",
    leads: e.leadCount,
  }));

  return (
    <AppShell variant="admin">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Overview</h1>
            <p className="mt-1 text-sm text-muted-foreground">Live snapshot across the team.</p>
          </div>
          <div className="flex gap-2">
            <div className="flex flex-col gap-1">
              <label className="text-xs text-muted-foreground">From</label>
              <Input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} className="h-8 text-sm" />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs text-muted-foreground">To</label>
              <Input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} className="h-8 text-sm" />
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <Stat label="Total Leads" value={stats?.totalLeads ?? 0} loading={loading} />
          <Stat label="New Leads" value={stats?.newLeads ?? 0} loading={loading} />
          <Stat label="Hot Leads" value={stats?.hotLeads ?? 0} accent loading={loading} />
          <Stat label="Converted" value={stats?.convertedLeads ?? 0} loading={loading} />
          <Stat label="Active Employees" value={stats?.activeEmployees ?? 0} loading={loading} />
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-xl border border-border bg-card p-6">
            <div className="text-sm font-medium">Leads by status</div>
            <div className="mt-4 h-64">
              {loading && !statusData.length ? (
                <div className="flex h-full flex-col items-center justify-center gap-3">
                  <Skeleton className="h-32 w-32 rounded-full" />
                  <div className="flex gap-3">
                    <Skeleton className="h-4 w-16" />
                    <Skeleton className="h-4 w-16" />
                    <Skeleton className="h-4 w-16" />
                  </div>
                </div>
              ) : (
                <ResponsiveContainer>
                  <PieChart>
                    <Pie data={statusData} dataKey="value" nameKey="name" innerRadius={50} outerRadius={90}>
                      {statusData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                    </Pie>
                    <Legend />
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-border bg-card p-6">
            <div className="text-sm font-medium">Leads per employee</div>
            <div className="mt-4 h-64">
              {loading && !perEmployee.length ? (
                <div className="flex h-full flex-col justify-end gap-2 px-4">
                  {[80, 55, 70, 40, 65].map((h, i) => (
                    <div key={i} className="flex items-end gap-2">
                      <Skeleton className="w-8 rounded-sm" style={{ height: `${h}%` }} />
                    </div>
                  ))}
                  <div className="flex gap-2 pt-1">
                    {[1,2,3,4,5].map(i => <Skeleton key={i} className="h-3 w-8" />)}
                  </div>
                </div>
              ) : (
                <ResponsiveContainer>
                  <BarChart data={perEmployee}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                    <XAxis dataKey="name" stroke="var(--color-muted-foreground)" fontSize={12} />
                    <YAxis stroke="var(--color-muted-foreground)" fontSize={12} allowDecimals={false} />
                    <Tooltip />
                    <Bar dataKey="leads" fill="oklch(0.63 0.19 260)" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-6">
          <div className="text-sm font-medium">Upcoming meetings (next 7 days)</div>
          {loading && upcomingMeetings.length === 0 ? (
            <ul className="mt-3 divide-y divide-border">
              {[1, 2, 3].map(i => (
                <li key={i} className="flex items-center justify-between py-3">
                  <div className="space-y-1.5">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-3 w-48" />
                  </div>
                  <Skeleton className="h-3 w-24" />
                </li>
              ))}
            </ul>
          ) : upcomingMeetings.length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">No meetings scheduled.</p>
          ) : (
            <ul className="mt-3 divide-y divide-border">
              {upcomingMeetings.map(l => (
                <li key={l.id} className="flex items-center justify-between py-2 text-sm">
                  <div>
                    <div className="font-medium">{l.clientName}</div>
                    <div className="text-xs text-muted-foreground">{l.countryCode} {l.phone} · {l.sources.join(", ")}</div>
                  </div>
                  <Link to="/admin/leads" className="text-xs text-primary hover:underline">
                    {new Date(l.meetingDate!).toLocaleString()}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </AppShell>
  );
}

function Stat({ label, value, accent, loading }: { label: string; value: number; accent?: boolean; loading?: boolean }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
      {loading && value === 0 ? (
        <Skeleton className="mt-2 h-8 w-16" />
      ) : (
        <div className={`mt-2 text-3xl font-semibold ${accent ? "text-primary" : ""}`}>
          {value}
        </div>
      )}
    </div>
  );
}
