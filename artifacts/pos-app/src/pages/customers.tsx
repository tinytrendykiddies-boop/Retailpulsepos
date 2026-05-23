import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Loader2, Plus, Pencil, Trash2, Users, UserCheck, Star, UserPlus } from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
const QK = ["customers"];

function fmt(v: number) {
  return `₦${v.toLocaleString("en-NG", { minimumFractionDigits: 2 })}`;
}

const EMPTY_FORM = { name: "", email: "", phone: "", address: "", notes: "", discountRate: "" };

export default function Customers() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState("");

  useEffect(() => {
    if (window.location.search.includes("add=1")) setIsOpen(true);
  }, []);

  const { data: customers, isLoading } = useQuery({
    queryKey: [...QK, search],
    queryFn: async () => {
      const p = search ? `?search=${encodeURIComponent(search)}` : "";
      const res = await fetch(`${BASE}/api/customers${p}`, { credentials: "include" });
      return res.json() as Promise<any[]>;
    },
  });

  const upsert = useMutation({
    mutationFn: async (data: typeof form) => {
      const url = editId ? `${BASE}/api/customers/${editId}` : `${BASE}/api/customers`;
      const method = editId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ ...data, discountRate: Number(data.discountRate || 0) }),
      });
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: QK });
      setIsOpen(false);
      setEditId(null);
      setForm(EMPTY_FORM);
    },
    onError: () => setFormError("Failed to save customer."),
  });

  const del = useMutation({
    mutationFn: async (id: number) => {
      await fetch(`${BASE}/api/customers/${id}`, { method: "DELETE", credentials: "include" });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: QK }),
  });

  const openEdit = (c: any) => {
    setForm({ name: c.name, email: c.email ?? "", phone: c.phone ?? "", address: c.address ?? "", notes: c.notes ?? "", discountRate: String(c.discountRate) });
    setEditId(c.id);
    setIsOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    if (!form.name.trim()) { setFormError("Name is required"); return; }
    upsert.mutate(form);
  };

  const total = customers?.length ?? 0;
  const withDiscount = customers?.filter((c: any) => c.discountRate > 0).length ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Customers</h1>
          <p className="text-muted-foreground mt-1">Manage your customer base and loyalty settings.</p>
        </div>
        <Button onClick={() => { setEditId(null); setForm(EMPTY_FORM); setIsOpen(true); }} className="gap-2">
          <Plus className="w-4 h-4" /> Add Customer
        </Button>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <Card className="border-l-4 border-l-blue-500">
          <CardContent className="pt-4">
            <div className="flex items-center justify-between mb-1">
              <span className="text-sm text-muted-foreground">Total Customers</span>
              <Users className="w-4 h-4 text-blue-500" />
            </div>
            <div className="text-2xl font-bold">{total}</div>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-emerald-500">
          <CardContent className="pt-4">
            <div className="flex items-center justify-between mb-1">
              <span className="text-sm text-muted-foreground">With Discount</span>
              <Star className="w-4 h-4 text-emerald-500" />
            </div>
            <div className="text-2xl font-bold">{withDiscount}</div>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-purple-500">
          <CardContent className="pt-4">
            <div className="flex items-center justify-between mb-1">
              <span className="text-sm text-muted-foreground">Active This Month</span>
              <UserCheck className="w-4 h-4 text-purple-500" />
            </div>
            <div className="text-2xl font-bold">{total}</div>
          </CardContent>
        </Card>
      </div>

      <div className="flex items-center gap-3">
        <Input placeholder="Search customers..." value={search} onChange={e => setSearch(e.target.value)} className="max-w-xs" />
        {search && <Button variant="ghost" size="sm" onClick={() => setSearch("")}>Clear</Button>}
      </div>

      <div className="border rounded-md">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Phone</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Discount</TableHead>
              <TableHead>Loyalty Pts</TableHead>
              <TableHead className="w-[100px]" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={6} className="text-center py-8"><Loader2 className="w-6 h-6 animate-spin mx-auto" /></TableCell></TableRow>
            ) : !customers?.length ? (
              <TableRow>
                <TableCell colSpan={6} className="py-16">
                  <div className="flex flex-col items-center gap-3 text-center">
                    <div className="w-12 h-12 rounded-xl bg-muted flex items-center justify-center">
                      <Users className="w-6 h-6 text-muted-foreground/50" />
                    </div>
                    <div>
                      <p className="font-semibold">No customers yet</p>
                      <p className="text-sm text-muted-foreground mt-0.5">Add customers to track credit sales, loyalty points, and send them SMS.</p>
                    </div>
                    <Button size="sm" className="gap-2 mt-1" onClick={() => { setEditId(null); setForm(EMPTY_FORM); setIsOpen(true); }}>
                      <UserPlus className="w-4 h-4" /> Add First Customer
                    </Button>
                    <p className="text-xs text-muted-foreground/60">💡 Add a phone number to reach them via Bulk SMS</p>
                  </div>
                </TableCell>
              </TableRow>
            ) : customers.map((c: any) => (
              <TableRow key={c.id}>
                <TableCell className="font-medium">{c.name}</TableCell>
                <TableCell className="text-muted-foreground">{c.phone || "—"}</TableCell>
                <TableCell className="text-muted-foreground text-sm">{c.email || "—"}</TableCell>
                <TableCell>
                  {c.discountRate > 0
                    ? <Badge variant="secondary" className="text-emerald-700 bg-emerald-50">{c.discountRate}% off</Badge>
                    : <span className="text-muted-foreground">—</span>}
                </TableCell>
                <TableCell>
                  {c.loyaltyPoints > 0
                    ? <Badge variant="outline"><Star className="w-3 h-3 mr-1 inline" />{c.loyaltyPoints} pts</Badge>
                    : <span className="text-muted-foreground">—</span>}
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-1">
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(c)}><Pencil className="w-3.5 h-3.5" /></Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => del.mutate(c.id)}><Trash2 className="w-3.5 h-3.5" /></Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <Dialog open={isOpen} onOpenChange={o => { setIsOpen(o); if (!o) { setEditId(null); setForm(EMPTY_FORM); } }}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>{editId ? "Edit Customer" : "Add Customer"}</DialogTitle></DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="text-sm font-medium">Full Name</label>
              <Input value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} className="mt-1" placeholder="e.g. Chidi Okonkwo" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium">Phone</label>
                <Input value={form.phone} onChange={e => setForm(p => ({ ...p, phone: e.target.value }))} className="mt-1" placeholder="080..." />
              </div>
              <div>
                <label className="text-sm font-medium">Email</label>
                <Input type="email" value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} className="mt-1" placeholder="optional" />
              </div>
              <div>
                <label className="text-sm font-medium">Discount Rate (%)</label>
                <Input type="number" step="0.5" min="0" max="100" value={form.discountRate} onChange={e => setForm(p => ({ ...p, discountRate: e.target.value }))} className="mt-1" placeholder="0" />
              </div>
            </div>
            <div>
              <label className="text-sm font-medium">Address</label>
              <Input value={form.address} onChange={e => setForm(p => ({ ...p, address: e.target.value }))} className="mt-1" placeholder="optional" />
            </div>
            <div>
              <label className="text-sm font-medium">Notes</label>
              <Input value={form.notes} onChange={e => setForm(p => ({ ...p, notes: e.target.value }))} className="mt-1" placeholder="optional" />
            </div>
            {formError && <p className="text-sm text-destructive bg-destructive/10 px-3 py-2 rounded">{formError}</p>}
            <Button type="submit" className="w-full" disabled={upsert.isPending}>
              {upsert.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              {editId ? "Save Changes" : "Add Customer"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
