import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { requireRole } from "@/lib/authGuard";
import { useAppDispatch, useAppSelector } from "@/store";
import { addEmployee, activate, deactivate } from "@/store/employeesSlice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useState } from "react";
import { toast } from "sonner";
import type { Employee } from "@/store/types";
import { UserPlus, LogOut } from "lucide-react";

export const Route = createFileRoute("/admin/employees")({
  ssr: false,
  beforeLoad: requireRole("admin", "/admin/login"),
  component: EmployeesPage,
});

function EmployeesPage() {
  const dispatch = useAppDispatch();
  const employees = useAppSelector(s => s.employees.items);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");

  const create = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return toast.error("Name and email required");
    const emp: Employee = {
      id: `e${Date.now()}`,
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim(),
      role: "employee",
      status: "active",
      joinedAt: new Date().toISOString().slice(0, 10),
    };
    dispatch(addEmployee(emp));
    toast.success("Employee added");
    setOpen(false);
    setName(""); setEmail(""); setPhone("");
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
              {employees.filter(e => e.role === "employee").map(emp => (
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
                      <Button size="sm" variant="ghost" onClick={() => toast.success(`${emp.name} force-logged out`)}>
                        <LogOut className="mr-1 h-3 w-3" /> Force logout
                      </Button>
                      {emp.status === "active" ? (
                        <Button size="sm" variant="outline" onClick={() => { dispatch(deactivate(emp.id)); toast.success("Deactivated"); }}>Deactivate</Button>
                      ) : (
                        <Button size="sm" variant="outline" onClick={() => { dispatch(activate(emp.id)); toast.success("Activated"); }}>Activate</Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
