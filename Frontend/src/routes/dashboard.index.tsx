import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useAppDispatch, useAppSelector } from "@/store";
import { createLead, fetchMyLeads } from "@/store/leadsSlice";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { COUNTRIES } from "@/lib/countries";
import { validatePhone } from "@/lib/phone";
import type { CountryCode } from "libphonenumber-js";
import { toast } from "sonner";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import {
  Check, ChevronsUpDown, X, Plus,
  Facebook, Instagram, Linkedin, Globe, MessageCircle, Users, Sparkles,
} from "lucide-react";

export const Route = createFileRoute("/dashboard/")({
  component: NewLeadPage,
});

const SOURCES = ["Facebook", "WhatsApp", "Instagram", "LinkedIn", "Website", "Referral", "Other"] as const;
const LINK_REQUIRED = new Set(["Facebook", "Instagram", "LinkedIn", "Website"]);

export function sourceIcon(source: string, className = "h-3.5 w-3.5") {
  switch (source) {
    case "Facebook": return <Facebook className={className} />;
    case "Instagram": return <Instagram className={className} />;
    case "LinkedIn": return <Linkedin className={className} />;
    case "Website": return <Globe className={className} />;
    case "WhatsApp": return <MessageCircle className={className} />;
    case "Referral": return <Users className={className} />;
    default: return <Sparkles className={className} />;
  }
}

function NewLeadPage() {
  const dispatch = useAppDispatch();
  const user = useAppSelector(s => s.auth.user);
  const leads = useAppSelector(s => s.leads.items);
  const employees = useAppSelector(s => s.employees.items);

  const [clientName, setClientName] = useState("");
  const [countryCode, setCountryCode] = useState<CountryCode>("US");
  const [phone, setPhone] = useState("");
  const [sources, setSources] = useState<string[]>([]);
  const [otherSource, setOtherSource] = useState("");
  const [sourceLink, setSourceLink] = useState("");
  const [notes, setNotes] = useState("");
  const [screenshotFile, setScreenshotFile] = useState<File | null>(null);
  const [meetingDate, setMeetingDate] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [countryOpen, setCountryOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // This page relies on s.leads.items for the duplicate-phone check and
  // today's-count display, so make sure the employee's own leads are loaded.
  useEffect(() => {
    dispatch(fetchMyLeads(undefined));
  }, [dispatch]);

  const selectedCountry = useMemo(() => COUNTRIES.find(c => c.code === countryCode) ?? COUNTRIES[0], [countryCode]);
  const loading = useAppSelector(s => s.leads.loading);
  const todaysLeads = leads.filter(l => l.employeeId === user?.id && new Date(l.createdAt).toDateString() === new Date().toDateString());

  const toggleSource = (s: string) => {
    setSources(prev => prev.includes(s) ? prev.filter(x => x !== s) : [...prev, s]);
  };
  const removeSource = (s: string) => setSources(prev => prev.filter(x => x !== s));

  const linkNeeded = sources.some(s => LINK_REQUIRED.has(s));

  const validateAll = () => {
    const e: Record<string, string> = {};
    if (!clientName.trim() || /^[\d\s]+$/.test(clientName)) e.clientName = "Enter a real client name";
    if (!selectedCountry) e.country = "Select a country";
    const p = validatePhone(phone, countryCode);
    if (!p.valid) e.phone = `Not a valid ${selectedCountry.name} number`;
    if (sources.length === 0) e.sources = "Add at least one lead source";
    if (sources.includes("Other") && !otherSource.trim()) e.sources = "Specify the 'Other' source";
    if (linkNeeded && !sourceLink.trim()) e.sourceLink = "Link or profile ID required for this source";
    if (meetingDate && isNaN(new Date(meetingDate).getTime())) e.meetingDate = "Invalid date";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const reset = () => {
    setClientName(""); setPhone(""); setSources([]); setOtherSource("");
    setSourceLink(""); setNotes(""); setScreenshotFile(null); setMeetingDate(""); setErrors({});
    const fileInput = document.getElementById("screenshot") as HTMLInputElement | null;
    if (fileInput) fileInput.value = "";
    setTimeout(() => document.getElementById("clientName")?.focus(), 0);
  };

  const buildFormData = (effectiveSources: string[]) => {
    const fd = new FormData();
    fd.append("clientName", clientName.trim());
    fd.append("country", selectedCountry.name);
    fd.append("countryCode", selectedCountry.callingCode);
    fd.append("phone", phone.replace(/\D/g, ""));
    effectiveSources.forEach(s => fd.append("sources", s));
    if (sourceLink.trim()) fd.append("sourceLink", sourceLink.trim());
    if (notes.trim()) fd.append("notes", notes.trim());
    if (meetingDate) fd.append("meetingDate", new Date(meetingDate).toISOString());
    if (screenshotFile) fd.append("screenshot", screenshotFile);
    return fd;
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateAll() || !user) return;

    const dupe = leads.find(l => l.countryCode === selectedCountry.callingCode && l.phone.replace(/\D/g, "") === phone.replace(/\D/g, ""));
    const effectiveSources = sources.map(s => s === "Other" ? otherSource.trim() : s).filter(Boolean);

    const doSubmit = async () => {
      setSubmitting(true);
      try {
        await dispatch(createLead(buildFormData(effectiveSources))).unwrap();
        toast.success("Lead submitted");
        reset();
      } catch (err: any) {
        toast.error(typeof err === "string" ? err : "Failed to submit lead");
      } finally {
        setSubmitting(false);
      }
    };

    if (dupe) {
      const emp = employees.find(x => x.id === dupe.employeeId)?.name ?? "another employee";
      const when = new Date(dupe.createdAt).toLocaleDateString();
      toast.warning(`Number already exists (${emp} · ${when})`, {
        action: { label: "Submit anyway", onClick: doSubmit },
      });
      return;
    }
    doSubmit();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">New lead</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {loading ? (
            <Skeleton className="inline-block h-4 w-40" />
          ) : (
            <>You've submitted <span className="font-medium text-foreground">{todaysLeads.length}</span> {todaysLeads.length === 1 ? "lead" : "leads"} today.</>
          )}
        </p>
      </div>

      <form onSubmit={submit} className="space-y-6 rounded-xl border border-border bg-card p-4 sm:p-6">
        <div className="space-y-1.5">
          <Label htmlFor="clientName">Client name *</Label>
          <Input id="clientName" value={clientName} onChange={e => setClientName(e.target.value)} onBlur={validateAll} autoFocus />
          {errors.clientName && <p className="text-xs text-destructive">{errors.clientName}</p>}
        </div>

        <div className="space-y-1.5">
          <Label>Country *</Label>
          <Popover open={countryOpen} onOpenChange={setCountryOpen}>
            <PopoverTrigger asChild>
              <Button type="button" variant="outline" role="combobox" className="w-full justify-between font-normal">
                <span className="flex min-w-0 items-center gap-2 truncate">
                  <span className="text-base leading-none">{selectedCountry?.flag}</span>
                  <span className="truncate">
                    {selectedCountry ? `${selectedCountry.name} (${selectedCountry.callingCode})` : "Select country"}
                  </span>
                </span>
                <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
              <Command>
                <CommandInput placeholder="Search country..." />
                <CommandList>
                  <CommandEmpty>No country found.</CommandEmpty>
                  <CommandGroup>
                    {COUNTRIES.map(c => (
                      <CommandItem
                        key={c.code}
                        value={`${c.name} ${c.callingCode}`}
                        onSelect={() => { setCountryCode(c.code); setCountryOpen(false); }}
                      >
                        <Check className={`mr-2 h-4 w-4 ${countryCode === c.code ? "opacity-100" : "opacity-0"}`} />
                        <span className="mr-2 text-base leading-none">{c.flag}</span>
                        {c.name} <span className="ml-auto text-muted-foreground">{c.callingCode}</span>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
        </div>

        <div className="grid gap-4 sm:grid-cols-[120px_1fr]">
          <div className="space-y-1.5">
            <Label>Country code</Label>
            <Input readOnly value={selectedCountry?.callingCode ?? ""} className="bg-muted" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="phone">Phone number *</Label>
            <Input
              id="phone"
              inputMode="tel"
              placeholder="Local number"
              value={phone}
              onChange={e => setPhone(e.target.value)}
              onBlur={validateAll}
            />
            {errors.phone && <p className="text-xs text-destructive">{errors.phone}</p>}
          </div>
        </div>

        <div className="space-y-2">
          <Label>Lead sources * <span className="font-normal text-muted-foreground">(pick one or more)</span></Label>
          <div className="flex flex-wrap gap-2">
            {SOURCES.map(s => {
              const active = sources.includes(s);
              return (
                <button
                  type="button"
                  key={s}
                  onClick={() => toggleSource(s)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs transition-colors ${
                    active
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card hover:bg-accent/10"
                  }`}
                >
                  {sourceIcon(s)}
                  {s}
                  {active ? <Check className="h-3 w-3" /> : <Plus className="h-3 w-3 opacity-60" />}
                </button>
              );
            })}
          </div>
          {sources.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {sources.map(s => (
                <span key={s} className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-1 text-xs">
                  {sourceIcon(s, "h-3 w-3")}
                  {s === "Other" && otherSource ? otherSource : s}
                  <button type="button" onClick={() => removeSource(s)} className="text-muted-foreground hover:text-destructive" aria-label={`Remove ${s}`}>
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
          {errors.sources && <p className="text-xs text-destructive">{errors.sources}</p>}
        </div>

        {sources.includes("Other") && (
          <div className="space-y-1.5">
            <Label htmlFor="otherSource">Specify 'Other' source *</Label>
            <Input id="otherSource" value={otherSource} onChange={e => setOtherSource(e.target.value)} onBlur={validateAll} />
          </div>
        )}

        {linkNeeded && (
          <div className="space-y-1.5">
            <Label htmlFor="sourceLink">Source link / profile ID *</Label>
            <Input id="sourceLink" value={sourceLink} onChange={e => setSourceLink(e.target.value)} onBlur={validateAll} />
            {errors.sourceLink && <p className="text-xs text-destructive">{errors.sourceLink}</p>}
          </div>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="meetingDate">Expected meeting date &amp; time</Label>
          <Input
            id="meetingDate"
            type="datetime-local"
            value={meetingDate}
            onChange={e => setMeetingDate(e.target.value)}
            onBlur={validateAll}
          />
          <p className="text-xs text-muted-foreground">Optional — leave empty if no meeting is scheduled yet.</p>
          {errors.meetingDate && <p className="text-xs text-destructive">{errors.meetingDate}</p>}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="screenshot">Screenshot of conversation</Label>
          <Input
            id="screenshot"
            type="file"
            accept="image/*"
            onChange={e => setScreenshotFile(e.target.files?.[0] ?? null)}
          />
          {screenshotFile && <p className="text-xs text-muted-foreground">Selected: {screenshotFile.name}</p>}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="notes">Notes / remarks</Label>
          <Textarea id="notes" rows={4} value={notes} onChange={e => setNotes(e.target.value)} />
        </div>

        <div className="flex justify-end">
          <Button type="submit" size="lg" disabled={submitting}>{submitting ? "Submitting…" : "Submit lead"}</Button>
        </div>
      </form>
    </div>
  );
}