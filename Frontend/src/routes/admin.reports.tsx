import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { requireRole } from "@/lib/authGuard";
import { useAppSelector } from "@/store";
import { useMemo, useState } from "react";
import { BarChart, Bar, LineChart, Line, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";

export const Route = createFileRoute("/admin/reports")({
  ssr: false,
  beforeLoad: requireRole("admin", "/admin/login"),
  component: Reports,
});

const COLORS = ["oklch(0.63 0.19 260)", "oklch(0.72 0.18 60)", "oklch(0.7 0.15 150)", "oklch(0.6 0.22 20)", "oklch(0.55 0.2 300)"];

function Reports() {
  const leads = useAppSelector(s => s.leads.items);
  const employees = useAppSelector(s => s.employees.items);
  const [range, setRange] = useState<"week" | "month" | "all">("month");
  const [employeeId, setEmployeeId] = useState("");

  const filtered = useMemo(() => {
    const now = Date.now();
    const cutoff = range === "week" ? now - 7 * 86400000 : range === "month" ? now - 30 * 86400000 : 0;
    return leads.filter(l => new Date(l.createdAt).getTime() >= cutoff && (!employeeId || l.employeeId === employeeId));
  }, [leads, range, employeeId]);

  const overTime = useMemo(() => {
    const map = new Map<string, number>();
    filtered.forEach(l => {
      const d = l.createdAt.slice(0, 10);
      map.set(d, (map.get(d) ?? 0) + 1);
    });
    return Array.from(map.entries()).sort().map(([date, leads]) => ({ date: date.slice(5), leads }));
  }, [filtered]);

  const bySource = useMemo(() => {
    const map = new Map<string, number>();
    filtered.forEach(l => l.sources.forEach(s => map.set(s, (map.get(s) ?? 0) + 1)));
    return Array.from(map.entries()).map(([name, value]) => ({ name, value }));
  }, [filtered]);

  const hot = filtered.filter(l => l.status === "hot").length;
  const converted = filtered.filter(l => l.status === "converted").length;
  const ratio = (hot + converted) === 0 ? 0 : Math.round((converted / (hot + converted)) * 100);

  return (
    <AppShell variant="admin">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Reports</h1>
          <p className="mt-1 text-sm text-muted-foreground">Trends and breakdowns.</p>
        </div>

        <div className="flex flex-wrap gap-3 rounded-xl border border-border bg-card p-4">
          <select className="h-10 rounded-md border border-input bg-background px-2 text-sm" value={range} onChange={e => setRange(e.target.value as any)}>
            <option value="week">Last 7 days</option>
            <option value="month">Last 30 days</option>
            <option value="all">All time</option>
          </select>
          <select className="h-10 rounded-md border border-input bg-background px-2 text-sm" value={employeeId} onChange={e => setEmployeeId(e.target.value)}>
            <option value="">All employees</option>
            {employees.filter(e => e.role === "employee").map(e => <option key={e.id} value={e.id}>{e.name}</option>)}
          </select>
        </div>

        <div className="grid gap-4 sm:grid-cols-4">
          <Stat label="Total leads" value={filtered.length} />
          <Stat label="Hot" value={hot} />
          <Stat label="Converted" value={converted} />
          <Stat label="Hot→Converted %" value={`${ratio}%`} />
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-xl border border-border bg-card p-6">
            <div className="text-sm font-medium">Leads over time</div>
            <div className="mt-4 h-64">
              <ResponsiveContainer>
                <LineChart data={overTime}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                  <XAxis dataKey="date" stroke="var(--color-muted-foreground)" fontSize={12} />
                  <YAxis stroke="var(--color-muted-foreground)" fontSize={12} />
                  <Tooltip />
                  <Line type="monotone" dataKey="leads" stroke="oklch(0.63 0.19 260)" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-card p-6">
            <div className="text-sm font-medium">Source breakdown</div>
            <div className="mt-4 h-64">
              <ResponsiveContainer>
                <PieChart>
                  <Pie data={bySource} dataKey="value" nameKey="name" outerRadius={90}>
                    {bySource.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Pie>
                  <Legend />
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-6">
          <div className="text-sm font-medium">Raw numbers</div>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr><th className="py-2">Date</th><th className="py-2">Leads</th></tr>
              </thead>
              <tbody>
                {overTime.map(r => (
                  <tr key={r.date} className="border-t border-border">
                    <td className="py-2">{r.date}</td>
                    <td className="py-2">{r.leads}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppShell>
  );
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="mt-2 text-2xl font-semibold">{value}</div>
    </div>
  );
}
