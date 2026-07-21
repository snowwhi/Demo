import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useAppDispatch, useAppSelector } from "@/store";
import { updateLeadStatus, deleteLead } from "@/store/leadsSlice";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CopyIcon } from "@/components/AppShell";
import { sourceIcon } from "@/routes/dashboard.index";
import { toast } from "sonner";
import type { Lead, LeadStatus } from "@/store/types";
import { Flame, CheckCircle2, Trash2 } from "lucide-react";

export const Route = createFileRoute("/dashboard/leads")({
  component: MyLeads,
});

const TABS: Array<{ key: "all" | LeadStatus; label: string }> = [
  { key: "all", label: "All" },
  { key: "new", label: "New" },
  { key: "hot", label: "Hot" },
  { key: "converted", label: "Converted" },
];

function sameDay(a: string) {
  return new Date(a).toDateString() === new Date().toDateString();
}

function MyLeads() {
  const dispatch = useAppDispatch();
  const user = useAppSelector(s => s.auth.user);
  const allLeads = useAppSelector(s => s.leads.items);
  const loading = useAppSelector(s => s.leads.loading);
  const [tab, setTab] = useState<"all" | LeadStatus>("all");
  const [detail, setDetail] = useState<Lead | null>(null);

  const mine = useMemo(() => allLeads.filter(l => l.employeeId === user?.id), [allLeads, user]);
  const counts = {
    all: mine.length,
    new: mine.filter(l => l.status === "new").length,
    hot: mine.filter(l => l.status === "hot").length,
    converted: mine.filter(l => l.status === "converted").length,
  };
  const filtered = tab === "all" ? mine : mine.filter(l => l.status === tab);
  const today = mine.filter(l => sameDay(l.createdAt)).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">My leads</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {loading ? (
            <Skeleton className="inline-block h-4 w-32" />
          ) : (
            <>{today} submitted today · {mine.length} total</>
          )}
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {TABS.map(t => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition-colors ${
              tab === t.key
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card hover:bg-accent/10"
            }`}
          >
            {t.label}
            <span className={`rounded-full px-1.5 text-xs ${tab === t.key ? "bg-primary-foreground/20" : "bg-muted"}`}>
              {counts[t.key]}
            </span>
          </button>
        ))}
      </div>

      {loading && mine.length === 0 ? (
        <>
          {/* Desktop skeleton */}
          <div className="hidden overflow-hidden rounded-xl border border-border md:block">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Client</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3">Source</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i} className="border-t border-border">
                    <td className="px-4 py-3"><Skeleton className="h-4 w-28" /></td>
                    <td className="px-4 py-3"><Skeleton className="h-4 w-24" /></td>
                    <td className="px-4 py-3"><Skeleton className="h-5 w-16 rounded-md" /></td>
                    <td className="px-4 py-3"><Skeleton className="h-4 w-28" /></td>
                    <td className="px-4 py-3"><Skeleton className="h-5 w-16 rounded-full" /></td>
                    <td className="px-4 py-3 text-right"><Skeleton className="ml-auto h-8 w-20" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {/* Mobile skeleton */}
          <div className="space-y-3 md:hidden">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="rounded-xl border border-border bg-card p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 space-y-2">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-3 w-48" />
                  </div>
                  <Skeleton className="h-5 w-14 rounded-full" />
                </div>
                <Skeleton className="mt-2 h-3 w-36" />
              </div>
            ))}
          </div>
        </>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-12 text-center text-sm text-muted-foreground">
          No leads to show. Submit one from the New lead page.
        </div>
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden overflow-hidden rounded-xl border border-border md:block">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Client</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3">Source</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(l => {
                  const editable = sameDay(l.createdAt);
                  return (
                    <tr key={l.id} onClick={() => setDetail(l)} className="cursor-pointer border-t border-border hover:bg-accent/5">
                      <td className="px-4 py-3 font-medium">{l.clientName}</td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {l.countryCode} {l.phone}
                        <CopyIcon value={`${l.countryCode}${l.phone}`} label="phone" />
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {l.sources.map(s => (
                            <span key={s} className="inline-flex items-center gap-1 rounded-md bg-muted px-1.5 py-0.5 text-xs">
                              {sourceIcon(s, "h-3 w-3")}{s}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{new Date(l.createdAt).toLocaleString()}</td>
                      <td className="px-4 py-3"><StatusBadge status={l.status} /></td>
                      <td className="px-4 py-3 text-right" onClick={e => e.stopPropagation()}>
                        {editable ? (
                          <div className="flex justify-end gap-1">
                            <Button size="sm" variant="ghost" onClick={async () => {
                              const newStatus = l.status === "hot" ? "new" : "hot";
                              try {
                                await dispatch(updateLeadStatus({ id: l.id, status: newStatus })).unwrap();
                                toast.success(l.status === "hot" ? "Unflagged" : "Marked as hot");
                              } catch {
                                toast.error("Failed to update status");
                              }
                            }}>
                              <Flame className={`h-4 w-4 ${l.status === "hot" ? "text-primary" : ""}`} />
                            </Button>
                            <Button size="sm" variant="ghost" onClick={async () => {
                              try {
                                await dispatch(updateLeadStatus({ id: l.id, status: "converted" })).unwrap();
                                toast.success("Marked converted");
                              } catch {
                                toast.error("Failed to update status");
                              }
                            }}>
                              <CheckCircle2 className="h-4 w-4" />
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => {
                              dispatch(deleteLead(l.id));
                              toast.success("Lead deleted");
                            }}>
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">Editing locked — contact admin</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="space-y-3 md:hidden">
            {filtered.map(l => (
              <div key={l.id} onClick={() => setDetail(l)} className="cursor-pointer rounded-xl border border-border bg-card p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate font-medium">{l.clientName}</div>
                    <div className="truncate text-xs text-muted-foreground">{l.countryCode} {l.phone} · {l.sources.join(", ")}</div>
                  </div>
                  <StatusBadge status={l.status} />
                </div>
                <div className="mt-2 text-xs text-muted-foreground">{new Date(l.createdAt).toLocaleString()}</div>
              </div>
            ))}
          </div>
        </>
      )}

      <LeadTimeline lead={detail} onClose={() => setDetail(null)} />
    </div>
  );
}

function StatusBadge({ status }: { status: LeadStatus }) {
  if (status === "hot") return <Badge className="bg-primary">Hot</Badge>;
  if (status === "converted") return <Badge variant="secondary">Converted</Badge>;
  return <Badge variant="outline">New</Badge>;
}

export function LeadTimeline({ lead, onClose }: { lead: Lead | null; onClose: () => void }) {
  return (
    <Dialog open={!!lead} onOpenChange={o => !o && onClose()}>
      <DialogContent className="max-w-lg">
        {lead && (
          <>
            <DialogHeader>
              <DialogTitle>{lead.clientName}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <Row label="Phone">{lead.countryCode} {lead.phone}</Row>
                <Row label="Country">{lead.country}</Row>
                <Row label="Sources">
                  <div className="flex flex-wrap gap-1">
                    {lead.sources.map(s => (
                      <span key={s} className="inline-flex items-center gap-1 rounded-md bg-muted px-1.5 py-0.5 text-xs">
                        {sourceIcon(s, "h-3 w-3")}{s}
                      </span>
                    ))}
                  </div>
                </Row>
                <Row label="Status">{lead.status}</Row>
                {lead.sourceLink && <Row label="Link"><a href={lead.sourceLink} className="text-primary hover:underline" target="_blank" rel="noreferrer">{lead.sourceLink}</a></Row>}
                {lead.meetingDate && <Row label="Meeting">{new Date(lead.meetingDate).toLocaleString()}</Row>}
              </div>
              {lead.notes && (
                <div>
                  <div className="text-xs font-medium text-muted-foreground">Notes</div>
                  <p className="mt-1 text-sm">{lead.notes}</p>
                </div>
              )}
              <div>
                <div className="mb-2 text-xs font-medium text-muted-foreground">Timeline</div>
                <ol className="relative space-y-3 border-l border-border pl-4">
                  <li>
                    <div className="absolute -left-1.5 h-3 w-3 rounded-full bg-primary" />
                    <div className="text-xs text-muted-foreground">{new Date(lead.createdAt).toLocaleString()}</div>
                    <div>Lead submitted</div>
                  </li>
                  {lead.editHistory.map((h, i) => (
                    <li key={i}>
                      <div className="absolute -left-1.5 h-3 w-3 rounded-full bg-muted-foreground" />
                      <div className="text-xs text-muted-foreground">{new Date(h.at).toLocaleString()}</div>
                      <div>{h.byName} changed {h.field}: {h.from} → {h.to}</div>
                    </li>
                  ))}
                  {lead.status === "hot" && (
                    <li>
                      <div className="absolute -left-1.5 h-3 w-3 rounded-full bg-primary" />
                      <div>Flagged as hot</div>
                    </li>
                  )}
                  {lead.status === "converted" && (
                    <li>
                      <div className="absolute -left-1.5 h-3 w-3 rounded-full bg-primary" />
                      <div>Marked converted</div>
                    </li>
                  )}
                  {lead.meetingDate && (
                    <li>
                      <div className="absolute -left-1.5 h-3 w-3 rounded-full bg-primary" />
                      <div>Meeting scheduled for {new Date(lead.meetingDate).toLocaleString()}</div>
                    </li>
                  )}
                </ol>
              </div>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="text-xs font-medium text-muted-foreground">{label}</div>
      <div className="mt-0.5">{children}</div>
    </div>
  );
}
