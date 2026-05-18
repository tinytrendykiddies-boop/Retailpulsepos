import { useState } from "react";
import { useListPurchases, useCreatePurchase, useUpdatePurchase, useListSuppliers, useListProducts, getListPurchasesQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, Plus, Trash2, CheckCircle } from "lucide-react";
import { format } from "date-fns";

const STATUS_VARIANTS: Record<string, "default" | "secondary" | "outline" | "destructive"> = {
  pending: "secondary",
  received: "default",
  cancelled: "destructive",
};

type PurchaseItem = { productId: number; productName: string; quantity: number; unitCost: number };

export default function Purchases() {
  const queryClient = useQueryClient();
  const { data: purchases, isLoading } = useListPurchases();
  const { data: suppliers } = useListSuppliers();
  const { data: products } = useListProducts();
  const createPurchase = useCreatePurchase();
  const updatePurchase = useUpdatePurchase();

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [supplierId, setSupplierId] = useState("");
  const [items, setItems] = useState<PurchaseItem[]>([]);
  const [expectedDate, setExpectedDate] = useState("");
  const [notes, setNotes] = useState("");

  const addItem = () => {
    setItems(prev => [...prev, { productId: 0, productName: "", quantity: 1, unitCost: 0 }]);
  };

  const updateItem = (idx: number, key: keyof PurchaseItem, value: any) => {
    setItems(prev => prev.map((item, i) => {
      if (i !== idx) return item;
      if (key === "productId") {
        const p = products?.find(p => p.id === Number(value));
        return { ...item, productId: Number(value), productName: p?.name || "", unitCost: Number(p?.costPrice ?? 0) };
      }
      return { ...item, [key]: value };
    }));
  };

  const removeItem = (idx: number) => setItems(prev => prev.filter((_, i) => i !== idx));

  const total = items.reduce((s, i) => s + i.quantity * i.unitCost, 0);

  const handleSubmit = () => {
    if (!supplierId || items.length === 0 || items.some(i => !i.productId)) return;
    createPurchase.mutate({
      data: {
        supplierId: Number(supplierId),
        items: items.map(i => ({ productId: i.productId, quantity: i.quantity, unitCost: i.unitCost })),
        notes: notes || undefined,
        expectedDate: expectedDate || undefined,
      }
    }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListPurchasesQueryKey() });
        setIsCreateOpen(false);
        setSupplierId(""); setItems([]); setExpectedDate(""); setNotes("");
      }
    });
  };

  const markReceived = (id: number) => {
    updatePurchase.mutate({ id, data: { status: "received" } }, {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: getListPurchasesQueryKey() })
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Purchases</h1>
          <p className="text-muted-foreground mt-1">Track incoming stock from suppliers.</p>
        </div>
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogTrigger asChild>
            <Button><Plus className="w-4 h-4 mr-2" /> New Order</Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader><DialogTitle>Create Purchase Order</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium">Supplier</label>
                  <Select value={supplierId} onValueChange={setSupplierId}>
                    <SelectTrigger><SelectValue placeholder="Select supplier" /></SelectTrigger>
                    <SelectContent>{suppliers?.map(s => <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-sm font-medium">Expected Date</label>
                  <Input type="date" value={expectedDate} onChange={e => setExpectedDate(e.target.value)} />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium">Items</label>
                  <Button variant="outline" size="sm" onClick={addItem}><Plus className="w-3 h-3 mr-1" /> Add Item</Button>
                </div>
                {items.map((item, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-end">
                    <div className="col-span-5">
                      <Select value={item.productId ? String(item.productId) : ""} onValueChange={v => updateItem(idx, "productId", v)}>
                        <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Product" /></SelectTrigger>
                        <SelectContent>{products?.map(p => <SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>)}</SelectContent>
                      </Select>
                    </div>
                    <div className="col-span-2">
                      <Input type="number" placeholder="Qty" value={item.quantity} onChange={e => updateItem(idx, "quantity", Number(e.target.value))} className="h-8 text-sm" />
                    </div>
                    <div className="col-span-3">
                      <Input type="number" placeholder="Unit cost" step="0.01" value={item.unitCost} onChange={e => updateItem(idx, "unitCost", Number(e.target.value))} className="h-8 text-sm" />
                    </div>
                    <div className="col-span-1 text-sm text-muted-foreground">${(item.quantity * item.unitCost).toFixed(0)}</div>
                    <div className="col-span-1">
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => removeItem(idx)}><Trash2 className="w-3 h-3" /></Button>
                    </div>
                  </div>
                ))}
                {items.length > 0 && (
                  <div className="text-right text-sm font-bold">Total: ${total.toFixed(2)}</div>
                )}
              </div>

              <div>
                <label className="text-sm font-medium">Notes</label>
                <Input value={notes} onChange={e => setNotes(e.target.value)} placeholder="Optional notes..." />
              </div>

              <Button className="w-full" onClick={handleSubmit} disabled={createPurchase.isPending || !supplierId || items.length === 0}>
                {createPurchase.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                Create Purchase Order
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="border rounded-md">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Order #</TableHead>
              <TableHead>Supplier</TableHead>
              <TableHead>Expected</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Total</TableHead>
              <TableHead className="w-[120px]">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={6} className="text-center py-8"><Loader2 className="w-6 h-6 animate-spin mx-auto" /></TableCell></TableRow>
            ) : purchases?.length === 0 ? (
              <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">No purchase orders yet</TableCell></TableRow>
            ) : [...(purchases || [])].reverse().map(p => (
              <TableRow key={p.id}>
                <TableCell className="font-mono text-sm">{p.orderNumber}</TableCell>
                <TableCell className="font-medium">{p.supplierName}</TableCell>
                <TableCell>{p.expectedDate ? format(new Date(p.expectedDate), "MMM d, yyyy") : "—"}</TableCell>
                <TableCell><Badge variant={STATUS_VARIANTS[p.status] || "outline"}>{p.status}</Badge></TableCell>
                <TableCell className="text-right font-medium">${p.totalAmount.toFixed(2)}</TableCell>
                <TableCell>
                  {p.status === "pending" && (
                    <Button variant="outline" size="sm" onClick={() => markReceived(p.id)} disabled={updatePurchase.isPending}>
                      <CheckCircle className="w-3 h-3 mr-1" /> Received
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
