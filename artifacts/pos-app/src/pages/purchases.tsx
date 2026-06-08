import { useState } from "react";
import { useListPurchases, useUpdatePurchase, useListSuppliers, useListProducts, getListPurchasesQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Loader2, Plus, Trash2, CheckCircle, Package, PenLine, Truck, ChevronsUpDown, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { useMutation } from "@tanstack/react-query";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

const STATUS_VARIANTS: Record<string, "default" | "secondary" | "outline" | "destructive"> = {
  pending: "secondary",
  received: "default",
  cancelled: "destructive",
};

type ItemMode = "existing" | "custom";
type PurchaseItem = {
  mode: ItemMode;
  productId: number;
  productName: string;
  quantity: number;
  unitCost: number;
};

export default function Purchases() {
  const queryClient = useQueryClient();
  const { data: purchases, isLoading } = useListPurchases();
  const { data: suppliers } = useListSuppliers();
  const { data: products } = useListProducts();
  const updatePurchase = useUpdatePurchase();

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [supplierId, setSupplierId] = useState("");
  const [items, setItems] = useState<PurchaseItem[]>([]);
  const [expectedDate, setExpectedDate] = useState("");
  const [notes, setNotes] = useState("");
  const [openCombobox, setOpenCombobox] = useState<number | null>(null);

  const createPurchaseMutation = useMutation({
    mutationFn: async (payload: any) => {
      const res = await fetch(`${BASE}/api/purchases`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error("Failed to create purchase");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: getListPurchasesQueryKey() });
      setIsCreateOpen(false);
      setSupplierId(""); setItems([]); setExpectedDate(""); setNotes("");
    },
  });

  const addItem = (mode: ItemMode = "existing") => {
    setItems(prev => [...prev, { mode, productId: 0, productName: "", quantity: 1, unitCost: 0 }]);
  };

  const updateItem = (idx: number, updates: Partial<PurchaseItem>) => {
    setItems(prev => prev.map((item, i) => {
      if (i !== idx) return item;
      const merged = { ...item, ...updates };
      // If selecting existing product, auto-fill name and cost
      if (updates.productId !== undefined && updates.productId > 0) {
        const p = products?.find(p => p.id === updates.productId);
        if (p) merged.productName = p.name;
        merged.unitCost = Number((products?.find(p => p.id === updates.productId) as any)?.costPrice ?? 0);
      }
      return merged;
    }));
  };

  const removeItem = (idx: number) => setItems(prev => prev.filter((_, i) => i !== idx));

  const total = items.reduce((s, i) => s + i.quantity * i.unitCost, 0);

  const isValid = supplierId && items.length > 0 && items.every(i => {
    if (i.mode === "custom") return i.productName.trim().length > 0;
    return i.productId > 0;
  });

  const handleSubmit = () => {
    if (!isValid) return;
    createPurchaseMutation.mutate({
      supplierId: Number(supplierId),
      items: items.map(i => ({
        productId: i.mode === "existing" ? i.productId : 0,
        customProductName: i.mode === "custom" ? i.productName : undefined,
        quantity: i.quantity,
        unitCost: i.unitCost,
      })),
      notes: notes || undefined,
      expectedDate: expectedDate || undefined,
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
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader><DialogTitle>Create Purchase Order</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium">Supplier</label>
                  <Select value={supplierId} onValueChange={setSupplierId}>
                    <SelectTrigger className="mt-1"><SelectValue placeholder="Select supplier" /></SelectTrigger>
                    <SelectContent>
                      {suppliers?.map(s => <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-sm font-medium">Expected Date</label>
                  <Input type="date" value={expectedDate} onChange={e => setExpectedDate(e.target.value)} className="mt-1" />
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium">Items</label>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={() => addItem("existing")} className="gap-1 h-7 text-xs">
                      <Package className="w-3 h-3" /> From Inventory
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => addItem("custom")} className="gap-1 h-7 text-xs">
                      <PenLine className="w-3 h-3" /> New Product
                    </Button>
                  </div>
                </div>

                {items.length === 0 && (
                  <div className="text-center py-4 text-sm text-muted-foreground border-2 border-dashed rounded-lg">
                    Add items from your inventory, or type in a new product name
                  </div>
                )}

                {items.map((item, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-end p-2 rounded-lg bg-muted/30 border">
                    <div className="col-span-5">
                      {item.mode === "existing" ? (
                        <>
                          <label className="text-xs text-muted-foreground">Product (from inventory)</label>
                          <Popover open={openCombobox === idx} onOpenChange={o => setOpenCombobox(o ? idx : null)}>
                            <PopoverTrigger asChild>
                              <Button
                                variant="outline"
                                role="combobox"
                                className="w-full h-8 text-sm mt-0.5 justify-between font-normal"
                              >
                                <span className="truncate">
                                  {item.productId
                                    ? products?.find(p => p.id === item.productId)?.name ?? "Select product"
                                    : "Select product"}
                                </span>
                                <ChevronsUpDown className="ml-1 h-3.5 w-3.5 shrink-0 opacity-50" />
                              </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-[260px] p-0" align="start">
                              <Command>
                                <CommandInput placeholder="Search products..." className="h-8" />
                                <CommandList>
                                  <CommandEmpty>No products found.</CommandEmpty>
                                  <CommandGroup>
                                    {products?.map(p => (
                                      <CommandItem
                                        key={p.id}
                                        value={p.name}
                                        onSelect={() => {
                                          updateItem(idx, { productId: p.id });
                                          setOpenCombobox(null);
                                        }}
                                      >
                                        <Check className={cn("mr-2 h-3.5 w-3.5", item.productId === p.id ? "opacity-100" : "opacity-0")} />
                                        {p.name}
                                      </CommandItem>
                                    ))}
                                  </CommandGroup>
                                </CommandList>
                              </Command>
                            </PopoverContent>
                          </Popover>
                        </>
                      ) : (
                        <>
                          <label className="text-xs text-muted-foreground">Product name (new)</label>
                          <Input
                            placeholder="e.g. Indomie Noodles x48"
                            value={item.productName}
                            onChange={e => updateItem(idx, { productName: e.target.value })}
                            className="h-8 text-sm mt-0.5"
                          />
                        </>
                      )}
                    </div>
                    <div className="col-span-2">
                      <label className="text-xs text-muted-foreground">Qty</label>
                      <Input
                        type="number" min="1"
                        value={item.quantity}
                        onChange={e => updateItem(idx, { quantity: Number(e.target.value) })}
                        className="h-8 text-sm mt-0.5"
                      />
                    </div>
                    <div className="col-span-3">
                      <label className="text-xs text-muted-foreground">Unit Cost (₦)</label>
                      <Input
                        type="number" step="0.01" min="0"
                        placeholder="0.00"
                        value={item.unitCost === 0 ? "" : item.unitCost}
                        onChange={e => updateItem(idx, { unitCost: Number(e.target.value) || 0 })}
                        className="h-8 text-sm mt-0.5"
                      />
                    </div>
                    <div className="col-span-1 text-sm font-medium text-right pb-1">
                      ₦{(item.quantity * item.unitCost).toLocaleString("en-NG", { minimumFractionDigits: 0 })}
                    </div>
                    <div className="col-span-1 pb-1">
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => removeItem(idx)}>
                        <Trash2 className="w-3 h-3" />
                      </Button>
                    </div>
                  </div>
                ))}

                {items.length > 0 && (
                  <div className="text-right text-sm font-bold border-t pt-2">
                    Total: <span className="text-primary text-base">₦{total.toLocaleString("en-NG", { minimumFractionDigits: 2 })}</span>
                  </div>
                )}
              </div>

              <div>
                <label className="text-sm font-medium">Notes</label>
                <Input value={notes} onChange={e => setNotes(e.target.value)} placeholder="Optional notes..." className="mt-1" />
              </div>

              <Button
                className="w-full"
                onClick={handleSubmit}
                disabled={createPurchaseMutation.isPending || !isValid}
              >
                {createPurchaseMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                Create Purchase Order
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="border rounded-md overflow-hidden">
        <div className="overflow-y-auto max-h-[600px]">
        <Table>
          <TableHeader className="sticky top-0 bg-background z-10">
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
              <TableRow>
                <TableCell colSpan={6} className="py-16">
                  <div className="flex flex-col items-center gap-3 text-center">
                    <div className="w-12 h-12 rounded-xl bg-muted flex items-center justify-center">
                      <Truck className="w-6 h-6 text-muted-foreground/50" />
                    </div>
                    <div>
                      <p className="font-semibold">No purchase orders yet</p>
                      <p className="text-sm text-muted-foreground mt-0.5">Create a purchase order to track stock coming in from suppliers.</p>
                    </div>
                    <Button size="sm" className="gap-2 mt-1" onClick={() => setIsCreateOpen(true)}>
                      <Plus className="w-4 h-4" /> Create First Purchase Order
                    </Button>
                    <p className="text-xs text-muted-foreground/60">💡 Add your suppliers first so you can select them here</p>
                  </div>
                </TableCell>
              </TableRow>
            ) : [...(purchases || [])].reverse().map(p => (
              <TableRow key={p.id}>
                <TableCell className="font-mono text-sm">{p.orderNumber}</TableCell>
                <TableCell className="font-medium">{p.supplierName}</TableCell>
                <TableCell>{p.expectedDate ? format(new Date(p.expectedDate), "MMM d, yyyy") : "—"}</TableCell>
                <TableCell><Badge variant={STATUS_VARIANTS[p.status] || "outline"}>{p.status}</Badge></TableCell>
                <TableCell className="text-right font-medium">
                  ₦{Number(p.totalAmount).toLocaleString("en-NG", { minimumFractionDigits: 2 })}
                </TableCell>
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
    </div>
  );
}
