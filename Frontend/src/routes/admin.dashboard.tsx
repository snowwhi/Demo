import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { requireRole } from "@/lib/authGuard";
import { useAppSelector } from "@/store";
import { PieChart, Pie, Cell, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Legend } from "recharts";
import { useMemo } from "react";

export const Route = createFileRoute("/admin/dashboard")({
  ssr: false,
  beforeLoad: requireRole("admin", "/admin/login"),
  component: AdminDashboard,
});

const COLORS = ["oklch(0.63 0.19 260)", "oklch(0.72 0.18 60)", "oklch(0.7 0.15 150)", "oklch(0.6 0.22 20)"];

function AdminDashboard() {
  const leads = useAppSelector(s => s.leads.items);
  const employees = useAppSelector(s => s.employees.items);
  const sessions = useAppSelector(s => s.activity.sessions);

  const today = new Date().toDateString();
  const thisMonth = new Date().getMonth();

  const stats = useMemo(() => ({
    today: leads.filter(l => new Date(l.createdAt).toDateString() === today).length,
    month: leads.filter(l => new Date(l.createdAt).getMonth() === thisMonth).length,
    hot: leads.filter(l => l.status === "hot").length,
    converted: leads.filter(l => l.status === "converted").length,
    active: new Set(sessions.filter(s => s.date === new Date().toISOString().slice(0, 10)).map(s => s.employeeId)).size,
  }), [leads, sessions, today, thisMonth]);

  const statusData = [
    { name: "New", value: leads.filter(l => l.status === "new").length },
    { name: "Hot", value: leads.filter(l => l.status === "hot").length },
    { name: "Converted", value: leads.filter(l => l.status === "converted").length },
  ];

  const perEmployee = employees.filter(e => e.role === "employee").map(e => ({
    name: e.name.split(" ")[0],
    leads: leads.filter(l => l.employeeId === e.id).length,
  }));

  const upcoming = leads
    .filter(l => l.meetingDate && new Date(l.meetingDate) >= new Date() && new Date(l.meetingDate).getTime() < Date.now() + 7 * 86400000)
    .sort((a, b) => new Date(a.meetingDate!).getTime() - new Date(b.meetingDate!).getTime());

  return (
    <AppShell variant="admin">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Overview</h1>
          <p className="mt-1 text-sm text-muted-foreground">Live snapshot across the team.</p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <Stat label="Leads today" value={stats.today} />
          <Stat label="Leads this month" value={stats.month} />
          <Stat label="Hot leads" value={stats.hot} accent />
          <Stat label="Converted" value={stats.converted} />
          <Stat label="Active employees today" value={stats.active} />
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-xl border border-border bg-card p-6">
            <div className="text-sm font-medium">Leads by status</div>
            <div className="mt-4 h-64">
              <ResponsiveContainer>
                <PieChart>
                  <Pie data={statusData} dataKey="value" nameKey="name" innerRadius={50} outerRadius={90}>
                    {statusData.map((_, i) => <Cell key={i} fill={COLORS[i]} />)}
                  </Pie>
                  <Legend />
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-card p-6">
            <div className="text-sm font-medium">Leads per employee</div>
            <div className="mt-4 h-64">
              <ResponsiveContainer>
                <BarChart data={perEmployee}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                  <XAxis dataKey="name" stroke="var(--color-muted-foreground)" fontSize={12} />
                  <YAxis stroke="var(--color-muted-foreground)" fontSize={12} />
                  <Tooltip />
                  <Bar dataKey="leads" fill="oklch(0.63 0.19 260)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-6">
          <div className="text-sm font-medium">Upcoming meetings (next 7 days)</div>
          {upcoming.length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">No meetings scheduled.</p>
          ) : (
            <ul className="mt-3 divide-y divide-border">
              {upcoming.map(l => (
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

function Stat({ label, value, accent }: { label: string; value: number; accent?: boolean }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className={`mt-2 text-3xl font-semibold ${accent ? "text-primary" : ""}`}>{value}</div>
    </div>
  );
}
