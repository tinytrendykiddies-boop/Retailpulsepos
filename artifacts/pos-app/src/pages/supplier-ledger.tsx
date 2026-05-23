import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { formatCurrency } from "@/lib/currency";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Loader2, ChevronDown, ChevronRight, Phone, AlertTriangle, Wallet, Store, CheckCircle2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

interface UnpaidPurchase {
  id: number;
  orderNumber: string;
  totalAmount: number;
  amountPaid: number;
  balance: number;
  status: string;
  date: string;
  notes: string | null;
}

interface UnpaidSupplier {
  supplierId: number;
  supplierName: string;
  supplierPhone: string | null;
  totalOwed: number;
  purchases: UnpaidPurchase[];
}

export default function SupplierLedger() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [expandedIds, setExpandedIds] = useState<Set<number>>(new Set());
  const [payDialog, setPayDialog] = useState<{ purchase: UnpaidPurchase; supplierName: string } | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [paying, setPaying] = useState(false);

  const { data: suppliers = [], isLoading } = useQuery<UnpaidSupplier[]>({
    queryKey: ["supplier-ledger"],
    queryFn: async () => {
      const res = await fetch(`${BASE}/api/purchases/supplier-ledger`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load");
      return res.json();
    },
  });

  const totalOwed = suppliers.reduce((s, c) => s + c.totalOwed, 0);
  const totalSuppliers = suppliers.length;
  const totalPurchases = suppliers.reduce((s, c) => s + c.purchases.length, 0);

  function toggleExpand(id: number) {
    setExpandedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  async function handlePay() {
    if (!payDialog) return;
    const amount = Number(payAmount);
    if (!amount || amount <= 0) {
      toast({ title: "Enter a valid amount", variant: "destructive" });
      return;
    }
    if (amount > payDialog.purchase.balance) {
      toast({ title: "Amount exceeds balance", variant: "destructive" });
      return;
    }
    setPaying(true);
    try {
      const res = await fetch(`${BASE}/api/purchases/${payDialog.purchase.id}/pay`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ amount }),
      });
      if (!res.ok) throw new Error("Failed");
      await queryClient.invalidateQueries({ queryKey: ["supplier-ledger"] });
      toast({ title: "Payment recorded", description: `${formatCurrency(amount)} paid to ${payDialog.supplierName}` });
      setPayDialog(null);
      setPayAmount("");
    } catch {
      toast({ title: "Failed to record payment", variant: "destructive" });
    } finally {
      setPaying(false);
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Supplier Ledger</h1>
        <p className="text-muted-foreground text-sm mt-1">Suppliers you owe money to from credit purchases.</p>
      </div>

      {suppliers.length === 0 ? (
        <div className="text-center py-20 text-muted-foreground">
          <CheckCircle2 className="w-12 h-12 mx-auto mb-3 text-emerald-500" />
          <p className="font-medium text-lg">All clear!</p>
          <p className="text-sm">No outstanding balances with any supplier.</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-4">
            <Card>
              <CardHeader className="pb-1 pt-4 px-4">
                <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Total Owed</CardTitle>
              </CardHeader>
              <CardContent className="px-4 pb-4">
                <p className="text-2xl font-bold text-red-600">{formatCurrency(totalOwed)}</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-1 pt-4 px-4">
                <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Suppliers</CardTitle>
              </CardHeader>
              <CardContent className="px-4 pb-4">
                <p className="text-2xl font-bold">{totalSuppliers}</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-1 pt-4 px-4">
                <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Unpaid Orders</CardTitle>
              </CardHeader>
              <CardContent className="px-4 pb-4">
                <p className="text-2xl font-bold">{totalPurchases}</p>
              </CardContent>
            </Card>
          </div>

          <div className="space-y-3">
            {suppliers.map(supplier => (
              <Collapsible
                key={supplier.supplierId}
                open={expandedIds.has(supplier.supplierId)}
                onOpenChange={() => toggleExpand(supplier.supplierId)}
              >
                <div className="bg-card border rounded-xl overflow-hidden">
                  <CollapsibleTrigger asChild>
                    <div className="flex items-center justify-between px-5 py-4 cursor-pointer hover:bg-muted/30 transition-colors">
                      <div className="flex items-center gap-3">
                        {expandedIds.has(supplier.supplierId)
                          ? <ChevronDown className="w-4 h-4 text-muted-foreground" />
                          : <ChevronRight className="w-4 h-4 text-muted-foreground" />}
                        <div className="w-9 h-9 rounded-full bg-orange-100 flex items-center justify-center">
                          <Store className="w-4 h-4 text-orange-600" />
                        </div>
                        <div>
                          <p className="font-semibold">{supplier.supplierName}</p>
                          {supplier.supplierPhone && (
                            <p className="text-xs text-muted-foreground flex items-center gap-1">
                              <Phone className="w-3 h-3" /> {supplier.supplierPhone}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-red-600">{formatCurrency(supplier.totalOwed)}</p>
                        <p className="text-xs text-muted-foreground">{supplier.purchases.length} order{supplier.purchases.length > 1 ? "s" : ""}</p>
                      </div>
                    </div>
                  </CollapsibleTrigger>

                  <CollapsibleContent>
                    <div className="border-t">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Order #</TableHead>
                            <TableHead>Date</TableHead>
                            <TableHead className="text-right">Total</TableHead>
                            <TableHead className="text-right">Paid</TableHead>
                            <TableHead className="text-right">Balance</TableHead>
                            <TableHead />
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {supplier.purchases.map(purchase => (
                            <TableRow key={purchase.id}>
                              <TableCell className="font-mono text-xs">{purchase.orderNumber}</TableCell>
                              <TableCell className="text-sm text-muted-foreground">
                                {new Date(purchase.date).toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" })}
                              </TableCell>
                              <TableCell className="text-right">{formatCurrency(purchase.totalAmount)}</TableCell>
                              <TableCell className="text-right text-emerald-600">{formatCurrency(purchase.amountPaid)}</TableCell>
                              <TableCell className="text-right font-semibold text-red-600">{formatCurrency(purchase.balance)}</TableCell>
                              <TableCell className="text-right">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="gap-1.5"
                                  onClick={() => { setPayDialog({ purchase, supplierName: supplier.supplierName }); setPayAmount(String(purchase.balance)); }}
                                >
                                  <Wallet className="w-3.5 h-3.5" /> Pay
                                </Button>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  </CollapsibleContent>
                </div>
              </Collapsible>
            ))}
          </div>
        </>
      )}

      <Dialog open={!!payDialog} onOpenChange={open => { if (!open) { setPayDialog(null); setPayAmount(""); } }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Pay {payDialog?.supplierName}</DialogTitle>
          </DialogHeader>
          {payDialog && (
            <div className="space-y-4 py-2">
              <div className="bg-muted rounded-lg p-3 space-y-1 text-sm">
                <div className="flex justify-between"><span className="text-muted-foreground">Order</span><span className="font-mono">{payDialog.purchase.orderNumber}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Total</span><span>{formatCurrency(payDialog.purchase.totalAmount)}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Already Paid</span><span className="text-emerald-600">{formatCurrency(payDialog.purchase.amountPaid)}</span></div>
                <div className="flex justify-between font-semibold"><span>Outstanding</span><span className="text-red-600">{formatCurrency(payDialog.purchase.balance)}</span></div>
              </div>
              <div>
                <label className="text-sm font-medium block mb-1">Amount to Pay (₦)</label>
                <Input
                  type="number"
                  min="1"
                  max={payDialog.purchase.balance}
                  value={payAmount}
                  onChange={e => setPayAmount(e.target.value)}
                  placeholder="0.00"
                />
              </div>
              {Number(payAmount) > 0 && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <AlertTriangle className="w-4 h-4 text-amber-500" />
                  Remaining after payment: {formatCurrency(payDialog.purchase.balance - Number(payAmount))}
                </div>
              )}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => { setPayDialog(null); setPayAmount(""); }}>Cancel</Button>
            <Button onClick={handlePay} disabled={paying}>
              {paying && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
              Record Payment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
