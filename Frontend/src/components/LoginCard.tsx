import { useState } from "react";
import { useNavigate, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAppDispatch, useAppSelector } from "@/store";
import { loginSuccess } from "@/store/authSlice";
import { toggleTheme } from "@/store/themeSlice";
import { MOCK_EMPLOYEES, DEMO_CREDENTIALS } from "@/lib/mockData";
import { toast } from "sonner";
import { Sun, Moon } from "lucide-react";

interface Props {
  variant: "employee" | "admin";
}

export function LoginCard({ variant }: Props) {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const theme = useAppSelector(s => s.theme.theme);
  const demo = DEMO_CREDENTIALS[variant];
  const [email, setEmail] = useState(demo.email);
  const [password, setPassword] = useState(demo.password);
  const [loading, setLoading] = useState(false);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setTimeout(() => {
      const user = MOCK_EMPLOYEES.find(u => u.email.toLowerCase() === email.trim().toLowerCase());
      if (!user) { toast.error("Account not found"); setLoading(false); return; }
      if (user.role !== variant) { toast.error(`This is the ${variant} login. Use the other page.`); setLoading(false); return; }
      if (user.status !== "active") { toast.error("Account inactive. Contact admin."); setLoading(false); return; }
      if (password.length < 4) { toast.error("Invalid credentials"); setLoading(false); return; }
      dispatch(loginSuccess({ user }));
      toast.success(`Welcome, ${user.name}`);
      navigate({ to: variant === "admin" ? "/admin/dashboard" : "/dashboard" });
    }, 400);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <button
        onClick={() => dispatch(toggleTheme())}
        className="absolute right-4 top-4 rounded-md p-2 text-muted-foreground hover:bg-muted"
        aria-label="Toggle theme"
      >
        {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
      </button>

      <div className="w-full max-w-sm rounded-xl border border-border bg-card p-8 shadow-sm">
        <div className="mb-6 flex items-center gap-2">
          <div className="grid h-9 w-9 place-items-center rounded-md bg-primary text-sm font-bold text-primary-foreground">L</div>
          <div>
            <div className="text-sm font-semibold">Lead & Attendance</div>
            <div className="text-xs text-muted-foreground">
              {variant === "admin" ? "Admin sign-in" : "Employee sign-in"}
            </div>
          </div>
        </div>

        <h1 className="text-xl font-semibold tracking-tight">
          {variant === "admin" ? "Administrator login" : "Employee login"}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {variant === "admin"
            ? "Access dashboards, reports and employee activity."
            : "Log leads and track your work day."}
        </p>

        <form onSubmit={submit} className="mt-6 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" required />
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="password">Password</Label>
              <button type="button" onClick={() => toast.info("Password reset link would be emailed.")} className="text-xs text-primary hover:underline">
                Forgot password?
              </button>
            </div>
            <Input id="password" type="password" value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" required />
          </div>

          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? "Signing in…" : "Sign in"}
          </Button>
        </form>

        <div className="mt-4 rounded-md border border-dashed border-border bg-muted/50 p-3 text-xs text-muted-foreground">
          <div className="font-medium text-foreground">Demo credentials</div>
          <div className="mt-1">{demo.email}</div>
          <div>{demo.password}</div>
        </div>

        <div className="mt-6 text-center text-xs text-muted-foreground">
          {variant === "admin" ? (
            <>Not an admin? <Link to="/login" className="text-primary hover:underline">Employee sign-in</Link></>
          ) : (
            <>Admin? <Link to="/admin/login" className="text-primary hover:underline">Admin sign-in</Link></>
          )}
        </div>
      </div>
    </div>
  );
}
