import { useState, useEffect } from "react";
import { useNavigate, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAppDispatch, useAppSelector } from "@/store";
import { loginEmployee, loginAdmin, clearError } from "@/store/authSlice";
import { toggleTheme } from "@/store/themeSlice";
import { toast } from "sonner";
import { Sun, Moon, AlertCircle, Eye, EyeOff } from "lucide-react";

interface Props {
  variant: "employee" | "admin";
}

export function LoginCard({ variant }: Props) {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const theme = useAppSelector(s => s.theme.theme);
  const { loading, error, sessionConflict } = useAppSelector(s => s.auth);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    dispatch(clearError());
  }, [variant, dispatch]);

  const submit = async (e: React.FormEvent, forceLogin = false) => {
    e.preventDefault();
    if (password.length < 4) { toast.error("Password must be at least 4 characters"); return; }

    const action = variant === "admin"
      ? loginAdmin({ email: email.trim(), password })
      : loginEmployee({ email: email.trim(), password, forceLogin });

    const resultAction = await dispatch(action);

    if (loginEmployee.fulfilled.match(resultAction) || loginAdmin.fulfilled.match(resultAction)) {
      toast.success(`Welcome back`);
      navigate({ to: variant === "admin" ? "/admin/dashboard" : "/dashboard" });
    }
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

        {error && !sessionConflict && (
          <div className="mt-4 flex items-center gap-2 rounded-md bg-destructive/15 p-3 text-sm text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <p>{error}</p>
          </div>
        )}

        {sessionConflict && (
          <div className="mt-4 rounded-md border border-destructive bg-destructive/5 p-4 text-sm">
            <div className="flex items-center gap-2 text-destructive font-semibold mb-2">
              <AlertCircle className="h-4 w-4" /> Session Conflict
            </div>
            <p className="text-muted-foreground mb-4">
              You are already logged in on another device. Would you like to log out of the other device and log in here?
            </p>
            <Button
              type="button"
              variant="destructive"
              className="w-full"
              disabled={loading}
              onClick={(e) => submit(e, true)}
            >
              {loading ? "Logging in..." : "Force Login Here"}
            </Button>
          </div>
        )}

        {!sessionConflict && (
          <form onSubmit={(e) => submit(e, false)} className="mt-6 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" required />
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">Password</Label>
                <Link to="/forgot-password" search={{ email: email }} className="text-xs text-primary hover:underline">
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(v => !v)}
                  tabIndex={-1}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground hover:text-primary"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? "Signing in…" : "Sign in"}
            </Button>
          </form>
        )}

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