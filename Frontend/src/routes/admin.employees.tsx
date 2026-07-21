import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { requireRole } from "@/lib/authGuard";
import { useAppDispatch, useAppSelector } from "@/store";
import { fetchEmployees, createEmployee, updateEmployeeStatus, forceLogoutEmployee } from "@/store/employeesSlice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { UserPlus, LogOut } from "lucide-react";

export const Route = createFileRoute("/admin/employees")({
  ssr: false,
  beforeLoad: requireRole("admin", "/admin/login"),
  component: EmployeesPage,
});

function EmployeesPage() {
  const dispatch = useAppDispatch();
  const { items: employees, loading } = useAppSelector(s => s.employees);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");

  useEffect(() => {
    dispatch(fetchEmployees());
  }, [dispatch]);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return toast.error("Name and email required");
    if (!password || password.length < 8) return toast.error("Password must be at least 8 characters");
    try {
      await dispatch(createEmployee({ name: name.trim(), email: email.trim(), phone: phone.trim(), password })).unwrap();
      toast.success("Employee added");
      setOpen(false);
      setName(""); setEmail(""); setPhone(""); setPassword("");
    } catch (err: any) {
      toast.error(typeof err === "string" ? err : "Failed to create employee");
    }
  };

  return (
    <AppShell variant="admin">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Employees</h1>
            <p className="mt-1 text-sm text-muted-foreground">Manage employee accounts.</p>
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button><UserPlus className="mr-2 h-4 w-4" /> Add employee</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>New employee</DialogTitle></DialogHeader>
              <form onSubmit={create} className="space-y-4">
                <div className="space-y-1.5"><Label>Name</Label><Input value={name} onChange={e => setName(e.target.value)} /></div>
                <div className="space-y-1.5"><Label>Email</Label><Input type="email" value={email} onChange={e => setEmail(e.target.value)} /></div>
                <div className="space-y-1.5"><Label>Phone</Label><Input value={phone} onChange={e => setPhone(e.target.value)} /></div>
                <div className="space-y-1.5"><Label>Password</Label><Input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Min. 8 characters" /></div>
                <div className="flex justify-end"><Button type="submit">Create</Button></div>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Joined</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading && employees.length === 0 ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="border-t border-border">
                    <td className="px-4 py-3"><Skeleton className="h-4 w-28" /></td>
                    <td className="px-4 py-3"><Skeleton className="h-4 w-40" /></td>
                    <td className="px-4 py-3"><Skeleton className="h-5 w-16 rounded-full" /></td>
                    <td className="px-4 py-3"><Skeleton className="h-4 w-20" /></td>
                    <td className="px-4 py-3 text-right"><Skeleton className="ml-auto h-8 w-32" /></td>
                  </tr>
                ))
              ) : (
                employees.filter(e => e.role === "employee").map(emp => (
                  <tr key={emp.id} className="border-t border-border">
                    <td className="px-4 py-3">
                      <Link to="/admin/employees/$id/activity" params={{ id: emp.id }} className="font-medium hover:text-primary">{emp.name}</Link>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{emp.email}</td>
                    <td className="px-4 py-3">
                      {emp.status === "active" ? <Badge>Active</Badge> : <Badge variant="outline">Inactive</Badge>}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{emp.joinedAt}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex justify-end gap-2">
                        <Button size="sm" variant="ghost" onClick={async () => {
                          try {
                            await dispatch(forceLogoutEmployee(emp.id)).unwrap();
                            toast.success(`${emp.name} force-logged out`);
                          } catch {
                            toast.error("Force logout failed");
                          }
                        }}>
                          <LogOut className="mr-1 h-3 w-3" /> Force logout
                        </Button>
                        {emp.status === "active" ? (
                          <Button size="sm" variant="outline" onClick={async () => {
                            try {
                              await dispatch(updateEmployeeStatus({ id: emp.id, status: "inactive" })).unwrap();
                              toast.success("Deactivated");
                            } catch { toast.error("Failed to deactivate"); }
                          }}>Deactivate</Button>
                        ) : (
                          <Button size="sm" variant="outline" onClick={async () => {
                            try {
                              await dispatch(updateEmployeeStatus({ id: emp.id, status: "active" })).unwrap();
                              toast.success("Activated");
                            } catch { toast.error("Failed to activate"); }
                          }}>Activate</Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
