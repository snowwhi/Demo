import { Link, useRouterState, useNavigate } from "@tanstack/react-router";
import { useAppDispatch, useAppSelector } from "@/store";
import { toggleTheme } from "@/store/themeSlice";
import { logout } from "@/store/authSlice";
import { markHotReviewed } from "@/store/leadsSlice";
import { Sun, Moon, Bell, LogOut, Menu, X, LayoutDashboard, ListChecks, User, Users, BarChart3, FileText, Activity } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

type NavItem = { to: string; label: string; icon: ReactNode; exact?: boolean };

const EMP_NAV: NavItem[] = [
  { to: "/dashboard", label: "New Lead", icon: <LayoutDashboard className="h-4 w-4" />, exact: true },
  { to: "/dashboard/leads", label: "My Leads", icon: <ListChecks className="h-4 w-4" /> },
  { to: "/dashboard/profile", label: "Profile", icon: <User className="h-4 w-4" /> },
];

const ADMIN_NAV: NavItem[] = [
  { to: "/admin/dashboard", label: "Overview", icon: <LayoutDashboard className="h-4 w-4" /> },
  { to: "/admin/leads", label: "All Leads", icon: <ListChecks className="h-4 w-4" /> },
  { to: "/admin/employees", label: "Employees", icon: <Users className="h-4 w-4" /> },
  { to: "/admin/reports", label: "Reports", icon: <BarChart3 className="h-4 w-4" /> },
];

export function AppShell({ variant, children }: { variant: "employee" | "admin"; children: ReactNode }) {
  const nav = variant === "admin" ? ADMIN_NAV : EMP_NAV;
  const [open, setOpen] = useState(false);
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const theme = useAppSelector(s => s.theme.theme);
  const user = useAppSelector(s => s.auth.user);
  const leads = useAppSelector(s => s.leads.items);
  const pathname = useRouterState({ select: s => s.location.pathname });

  const unreviewedHot = variant === "admin"
    ? leads.filter(l => l.status === "hot" && !l.hotReviewedByAdmin)
    : [];

  const handleLogout = () => {
    dispatch(logout());
    toast.success("Logged out");
    navigate({ to: variant === "admin" ? "/admin/login" : "/login" });
  };

  return (
    <div className="flex min-h-screen w-full bg-background text-foreground">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 shrink-0 border-r border-sidebar-border bg-sidebar transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-14 items-center justify-between border-b border-sidebar-border px-4">
          <div className="flex min-w-0 items-center gap-2">
            <div className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-primary text-primary-foreground text-[10px] font-bold">OS</div>
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold tracking-tight">OnestopCreaters</div>
              <div className="truncate text-[10px] text-muted-foreground">
                {variant === "admin" ? "Admin Console" : "Lead Desk"}
              </div>
            </div>
          </div>
          <button className="lg:hidden" onClick={() => setOpen(false)} aria-label="Close menu">
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex flex-col gap-0.5 p-3">
          {nav.map(item => {
            const isActive = item.exact ? pathname === item.to : pathname === item.to || pathname.startsWith(item.to + "/");
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setOpen(false)}
                className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors ${
                  isActive
                    ? "bg-primary text-primary-foreground"
                    : "text-sidebar-foreground hover:bg-sidebar-accent"
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="absolute bottom-0 left-0 right-0 border-t border-sidebar-border p-3 text-xs text-muted-foreground">
          Signed in as
          <div className="mt-0.5 truncate text-sm font-medium text-foreground">{user?.name ?? "—"}</div>
        </div>
      </aside>

      {open && (
        <div className="fixed inset-0 z-30 bg-black/30 lg:hidden" onClick={() => setOpen(false)} />
      )}

      {/* Main column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-border bg-background/80 px-4 backdrop-blur">
          <button className="lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu">
            <Menu className="h-5 w-5" />
          </button>
          <div className="flex-1 truncate text-sm text-muted-foreground">
            {variant === "admin" ? "Administration" : "Employee workspace"}
          </div>

          {variant === "admin" && (
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="ghost" size="icon" className="relative">
                  <Bell className="h-4 w-4" />
                  {unreviewedHot.length > 0 && (
                    <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-medium text-primary-foreground">
                      {unreviewedHot.length}
                    </span>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-80 p-0">
                <div className="border-b border-border px-3 py-2 text-xs font-medium text-muted-foreground">
                  New hot leads
                </div>
                <div className="max-h-80 overflow-y-auto">
                  {unreviewedHot.length === 0 ? (
                    <div className="p-6 text-center text-sm text-muted-foreground">No new hot leads</div>
                  ) : (
                    unreviewedHot.slice(0, 10).map(l => (
                      <Link
                        key={l.id}
                        to="/admin/leads"
                        onClick={() => dispatch(markHotReviewed(l.id))}
                        className="flex items-center justify-between gap-2 border-b border-border px-3 py-2 text-sm hover:bg-accent/10"
                      >
                        <div className="min-w-0">
                          <div className="truncate font-medium">{l.clientName}</div>
                          <div className="truncate text-xs text-muted-foreground">
                            {l.countryCode} {l.phone} · {l.sources.join(", ")}
                          </div>
                        </div>
                        <Badge variant="secondary" className="shrink-0">Hot</Badge>
                      </Link>
                    ))
                  )}
                </div>
              </PopoverContent>
            </Popover>
          )}

          <Button variant="ghost" size="icon" onClick={() => dispatch(toggleTheme())} aria-label="Toggle theme">
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>

          <Button variant="ghost" size="sm" onClick={handleLogout}>
            <LogOut className="mr-2 h-4 w-4" /> Logout
          </Button>
        </header>

        <main className="flex-1 p-4 md:p-6 lg:p-8">
          <div className="mx-auto w-full max-w-6xl">{children}</div>
        </main>
      </div>
    </div>
  );
}

export function CopyIcon({ value, label }: { value: string; label?: string }) {
  const onClick = async (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`Copied${label ? ` ${label}` : ""}`);
    } catch {
      toast.error("Copy failed");
    }
  };
  return (
    <button onClick={onClick} className="ml-1 inline-flex align-middle text-muted-foreground hover:text-primary" aria-label="Copy">
      <Activity className="h-3 w-3" style={{ display: "none" }} />
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="9" y="9" width="13" height="13" rx="2" />
        <path d="M5 15V5a2 2 0 0 1 2-2h10" />
      </svg>
    </button>
  );
}

// Convenience icons used in nav for typechecking
export const _icons = { FileText };
