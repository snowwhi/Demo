import { createFileRoute } from "@tanstack/react-router";
import { AppShell, CopyIcon } from "@/components/AppShell";
import { sourceIcon } from "@/routes/dashboard.index";
import { requireRole } from "@/lib/authGuard";
import { useAppDispatch, useAppSelector } from "@/store";
import { fetchAllLeads, updateLeadStatus, deleteLead, scheduleMeeting, reviewHotLead } from "@/store/leadsSlice";
import { fetchEmployees } from "@/store/employeesSlice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useEffect, useMemo, useState } from "react";
import type { Lead, LeadStatus } from "@/store/types";
import { toast } from "sonner";
import { Flame, CheckCircle2, Trash2, Calendar, Download } from "lucide-react";
import { LeadTimeline } from "./dashboard.leads";

export const Route = createFileRoute("/admin/leads")({
  ssr: false,
  beforeLoad: requireRole("admin", "/admin/login"),
  component: AdminLeads,
});

const TABS: Array<{ key: "all" | LeadStatus; label: string }> = [
  { key: "all", label: "All" },
  { key: "new", label: "New" },
  { key: "hot", label: "Hot" },
  { key: "converted", label: "Converted" },
];

function AdminLeads() {
  const dispatch = useAppDispatch();
  const { items: leads, loading } = useAppSelector(s => s.leads);
  const employees = useAppSelector(s => s.employees.items);

  useEffect(() => {
    dispatch(fetchAllLeads({ limit: 5000 }));
    dispatch(fetchEmployees());
  }, [dispatch]);

  const [tab, setTab] = useState<"all" | LeadStatus>("all");
  const [q, setQ] = useState("");
  const [employeeFilter, setEmployeeFilter] = useState<string>("");
  const [sourceFilter, setSourceFilter] = useState<string>("");
  const [countryFilter, setCountryFilter] = useState<string>("");
  const [dateFrom, setDateFrom] = useState<string>("");
  const [dateTo, setDateTo] = useState<string>("");
  const [detail, setDetail] = useState<Lead | null>(null);
  const [page, setPage] = useState(1);
  const perPage = 20;

  const filtered = useMemo(() => {
    return leads.filter(l => {
      if (tab !== "all" && l.status !== tab) return false;
      if (employeeFilter && l.employeeId !== Number(employeeFilter)) return false;
      if (sourceFilter && !l.sources.includes(sourceFilter)) return false;
      if (countryFilter && l.country !== countryFilter) return false;
      if (dateFrom && new Date(l.createdAt) < new Date(dateFrom)) return false;
      if (dateTo && new Date(l.createdAt) > new Date(dateTo + "T23:59:59")) return false;
      if (q) {
        const s = q.toLowerCase();
        if (!l.clientName.toLowerCase().includes(s) && !l.phone.includes(s)) return false;
      }
      return true;
    });
  }, [leads, tab, employeeFilter, sourceFilter, countryFilter, dateFrom, dateTo, q]);

  const counts = {
    all: leads.length,
    new: leads.filter(l => l.status === "new").length,
    hot: leads.filter(l => l.status === "hot").length,
    converted: leads.filter(l => l.status === "converted").length,
  };

  const paged = filtered.slice((page - 1) * perPage, page * perPage);
  const pages = Math.max(1, Math.ceil(filtered.length / perPage));

  const sources = Array.from(new Set(leads.flatMap(l => l.sources)));
  const countries = Array.from(new Set(leads.map(l => l.country)));

  const exportCsv = () => {
    const rows = [
      ["Client", "Country", "Phone", "Source", "Link", "Status", "Employee", "Created"].join(","),
      ...filtered.map(l => [
        l.clientName,
        l.country,
        `${l.countryCode}${l.phone}`,
        l.sources.join(" | "),
        l.sourceLink,
        l.status,
        employees.find(e => e.id === l.employeeId)?.name ?? "",
        l.createdAt,
      ].map(v => `"${String(v).replace(/"/g, '""')}"`).join(",")),
    ].join("\n");
    const url = URL.createObjectURL(new Blob([rows], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url; a.download = `leads-${Date.now()}.csv`; a.click();
    URL.revokeObjectURL(url);
    toast.success("CSV exported");
  };

  return (
    <AppShell variant="admin">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">All leads</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {loading ? "Loading leads…" : `${filtered.length} matching · ${leads.length} total`}
            </p>
          </div>
          <Button variant="outline" onClick={exportCsv} disabled={loading}><Download className="mr-2 h-4 w-4" /> Export CSV</Button>
        </div>

        <div className="flex flex-wrap gap-2">
          {TABS.map(t => (
            <button
              key={t.key}
              onClick={() => { setTab(t.key); setPage(1); }}
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition-colors ${
                tab === t.key ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:bg-accent/10"
              }`}
            >
              {t.label}
              <span className={`rounded-full px-1.5 text-xs ${tab === t.key ? "bg-primary-foreground/20" : "bg-muted"}`}>{counts[t.key]}</span>
            </button>
          ))}
        </div>

        <div className="grid gap-3 rounded-xl border border-border bg-card p-4 sm:grid-cols-2 lg:grid-cols-6">
          <Input placeholder="Search name or phone" value={q} onChange={e => { setQ(e.target.value); setPage(1); }} className="lg:col-span-2" />
          <select className="h-10 rounded-md border border-input bg-background px-2 text-sm" value={employeeFilter} onChange={e => { setEmployeeFilter(e.target.value); setPage(1); }}>
            <option value="">All employees</option>
            {employees.filter(e => e.role === "employee").map(e => <option key={e.id} value={e.id}>{e.name}</option>)}
          </select>
          <select className="h-10 rounded-md border border-input bg-background px-2 text-sm" value={sourceFilter} onChange={e => { setSourceFilter(e.target.value); setPage(1); }}>
            <option value="">All sources</option>
            {sources.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
          <select className="h-10 rounded-md border border-input bg-background px-2 text-sm" value={countryFilter} onChange={e => { setCountryFilter(e.target.value); setPage(1); }}>
            <option value="">All countries</option>
            {countries.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 sm:col-span-2 lg:col-span-1">
            <label className="flex flex-col gap-1 text-[10px] uppercase tracking-wide text-muted-foreground">
              From
              <Input type="date" value={dateFrom} onChange={e => { setDateFrom(e.target.value); setPage(1); }} className="min-w-0" />
            </label>
            <label className="flex flex-col gap-1 text-[10px] uppercase tracking-wide text-muted-foreground">
              To
              <Input type="date" value={dateTo} onChange={e => { setDateTo(e.target.value); setPage(1); }} className="min-w-0" />
            </label>
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-3 py-3">Client</th>
                <th className="px-3 py-3">Phone</th>
                <th className="px-3 py-3">Source</th>
                <th className="px-3 py-3">Employee</th>
                <th className="px-3 py-3">Date</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading && leads.length === 0 ? (
                Array.from({ length: 8 }).map((_, i) => (
                  <tr key={i} className="border-t border-border">
                    <td className="px-3 py-3"><Skeleton className="h-4 w-28" /></td>
                    <td className="px-3 py-3"><Skeleton className="h-4 w-24" /></td>
                    <td className="px-3 py-3"><Skeleton className="h-5 w-16 rounded-md" /></td>
                    <td className="px-3 py-3"><Skeleton className="h-4 w-20" /></td>
                    <td className="px-3 py-3"><Skeleton className="h-4 w-20" /></td>
                    <td className="px-3 py-3"><Skeleton className="h-5 w-16 rounded-full" /></td>
                    <td className="px-3 py-3 text-right"><Skeleton className="ml-auto h-8 w-24" /></td>
                  </tr>
                ))
              ) : (
                <>
                  {paged.map(l => {
                    const emp = employees.find(e => e.id === l.employeeId);
                    return (
                      <tr key={l.id} onClick={() => { setDetail(l); if (l.status === "hot" && !l.hotReviewedByAdmin) dispatch(reviewHotLead(l.id)); }} className="cursor-pointer border-t border-border hover:bg-accent/5">
                        <td className="px-3 py-3">
                          <div className="font-medium flex items-center gap-2">
                            {l.clientName}
                            {l.status === "hot" && !l.hotReviewedByAdmin && (
                              <span className="h-2 w-2 rounded-full bg-primary" title="New Hot Lead" />
                            )}
                          </div>
                          {l.meetingDate && <div className="mt-0.5 inline-flex items-center gap-1 text-xs text-primary"><Calendar className="h-3 w-3" /> {new Date(l.meetingDate).toLocaleDateString()}</div>}
                        </td>
                        <td className="px-3 py-3 text-muted-foreground">
                          {l.countryCode} {l.phone}
                          <CopyIcon value={`${l.countryCode}${l.phone}`} label="phone" />
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex flex-wrap gap-1">
                            {l.sources.map(s => (
                              <span key={s} className="inline-flex items-center gap-1 rounded-md bg-muted px-1.5 py-0.5 text-xs">
                                {sourceIcon(s, "h-3 w-3")}{s}
                              </span>
                            ))}
                          </div>
                          {l.sourceLink && <CopyIcon value={l.sourceLink} label="link" />}
                        </td>
                        <td className="px-3 py-3 text-muted-foreground">{emp?.name ?? "—"}</td>
                        <td className="px-3 py-3 text-muted-foreground">{new Date(l.createdAt).toLocaleDateString()}</td>
                        <td className="px-3 py-3">
                          {l.status === "hot" ? <Badge className="bg-primary">Hot</Badge>
                            : l.status === "converted" ? <Badge variant="secondary">Converted</Badge>
                            : <Badge variant="outline">New</Badge>}
                        </td>
                        <td className="px-3 py-3 text-right" onClick={e => e.stopPropagation()}>
                          <div className="flex justify-end gap-1">
                            <Button size="sm" variant="ghost" onClick={() => dispatch(updateLeadStatus({ id: l.id, status: l.status === "hot" ? "new" : "hot" }))}>
                              <Flame className={`h-4 w-4 ${l.status === "hot" ? "text-primary" : ""}`} />
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => dispatch(updateLeadStatus({ id: l.id, status: "converted" }))}>
                              <CheckCircle2 className="h-4 w-4" />
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => {
                              const d = prompt("Meeting date/time (YYYY-MM-DDTHH:MM)", new Date(Date.now() + 86400000).toISOString().slice(0, 16));
                              if (d) { dispatch(scheduleMeeting({ id: l.id, date: new Date(d).toISOString() })); toast.success("Meeting scheduled"); }
                            }}>
                              <Calendar className="h-4 w-4" />
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => { 
                              if (confirm("Are you sure you want to delete this lead?")) {
                                dispatch(deleteLead(l.id)); 
                                toast.success("Lead deleted"); 
                              }
                            }}>
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {!loading && paged.length === 0 && (
                    <tr><td colSpan={7} className="px-3 py-12 text-center text-sm text-muted-foreground">No leads match your filters.</td></tr>
                  )}
                </>
              )}
            </tbody>
          </table>
        </div>

        {pages > 1 && (
          <div className="flex items-center justify-between text-sm">
            <div className="text-muted-foreground">Page {page} of {pages}</div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage(p => p - 1)}>Previous</Button>
              <Button variant="outline" size="sm" disabled={page === pages} onClick={() => setPage(p => p + 1)}>Next</Button>
            </div>
          </div>
        )}
      </div>

      <LeadTimeline lead={detail} onClose={() => setDetail(null)} />
    </AppShell>
  );
}
