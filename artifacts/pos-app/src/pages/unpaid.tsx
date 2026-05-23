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
import { Loader2, ChevronDown, ChevronRight, Phone, AlertTriangle, Wallet, Users, CheckCircle2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

interface UnpaidSale {
  id: number;
  receiptNumber: string;
  totalAmount: number;
  amountPaid: number;
  balance: number;
  date: string;
  notes: string | null;
}

interface UnpaidCustomer {
  customerId: number;
  customerName: string;
  customerPhone: string | null;
  totalBalance: number;
  sales: UnpaidSale[];
}

export default function Unpaid() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [expandedIds, setExpandedIds] = useState<Set<number>>(new Set());
  const [payDialog, setPayDialog] = useState<{ sale: UnpaidSale; customerName: string } | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [paying, setPaying] = useState(false);

  const { data: unpaid = [], isLoading } = useQuery<UnpaidCustomer[]>({
    queryKey: ["customers-unpaid"],
    queryFn: async () => {
      const res = await fetch(`${BASE}/api/customers/unpaid`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load");
      return res.json();
    },
  });

  const totalOwed = unpaid.reduce((s, c) => s + c.totalBalance, 0);
  const totalCustomers = unpaid.length;
  const totalSales = unpaid.reduce((s, c) => s + c.sales.length, 0);

  function toggleExpand(id: number) {
    setExpandedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function openPay(sale: UnpaidSale, customerName: string) {
    setPayDialog({ sale, customerName });
    setPayAmount(String(sale.balance));
  }

  async function handlePay() {
    if (!payDialog || !payAmount || Number(payAmount) <= 0) return;
    setPaying(true);
    try {
      const res = await fetch(`${BASE}/api/sales/${payDialog.sale.id}/payment`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ amount: Number(payAmount) }),
      });
      let result: any = {};
      try { result = await res.json(); } catch {}
      if (!res.ok) {
        toast({ title: "Payment failed", description: result.error || "Please try again.", variant: "destructive" });
        return;
      }
      toast({ title: "Payment recorded", description: `₦${Number(payAmount).toLocaleString()} received for ${payDialog.sale.receiptNumber}` });
      queryClient.invalidateQueries({ queryKey: ["customers-unpaid"] });
      setPayDialog(null);
      setPayAmount("");
    } catch {
      toast({ title: "Network error", description: "Could not reach server.", variant: "destructive" });
    } finally {
      setPaying(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Unpaid Balances</h1>
        <p className="text-muted-foreground mt-1">Customers who bought on credit and still owe a balance.</p>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-5 flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-destructive/10 flex items-center justify-center flex-shrink-0">
              <Wallet className="w-5 h-5 text-destructive" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Total Owed</p>
              <p className="text-2xl font-bold text-destructive">{formatCurrency(totalOwed)}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5 flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-orange-100 flex items-center justify-center flex-shrink-0">
              <Users className="w-5 h-5 text-orange-600" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Customers</p>
              <p className="text-2xl font-bold">{totalCustomers}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5 flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-yellow-100 flex items-center justify-center flex-shrink-0">
              <AlertTriangle className="w-5 h-5 text-yellow-600" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Unpaid Sales</p>
              <p className="text-2xl font-bold">{totalSales}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Customer list */}
      {isLoading ? (
        <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div>
      ) : unpaid.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto mb-3" />
            <p className="font-semibold text-lg">All clear!</p>
            <p className="text-sm text-muted-foreground mt-1">No outstanding balances. All credit sales have been paid.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {unpaid.map(customer => {
            const isOpen = expandedIds.has(customer.customerId);
            return (
              <Collapsible key={customer.customerId} open={isOpen} onOpenChange={() => toggleExpand(customer.customerId)}>
                <Card className="overflow-hidden">
                  <CollapsibleTrigger asChild>
                    <button className="w-full text-left">
                      <CardHeader className="py-4 hover:bg-muted/30 transition-colors">
                        <div className="flex items-center justify-between gap-4">
                          <div className="flex items-center gap-3 min-w-0">
                            {isOpen ? <ChevronDown className="w-4 h-4 flex-shrink-0 text-muted-foreground" /> : <ChevronRight className="w-4 h-4 flex-shrink-0 text-muted-foreground" />}
                            <div className="min-w-0">
                              <p className="font-semibold truncate">{customer.customerName}</p>
                              {customer.customerPhone && (
                                <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                                  <Phone className="w-3 h-3" />{customer.customerPhone}
                                </p>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-4 flex-shrink-0">
                            <Badge variant="outline" className="text-xs">{customer.sales.length} sale{customer.sales.length !== 1 ? "s" : ""}</Badge>
                            <p className="font-bold text-destructive text-right">{formatCurrency(customer.totalBalance)}</p>
                          </div>
                        </div>
                      </CardHeader>
                    </button>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <CardContent className="pt-0 pb-3 px-3">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Receipt</TableHead>
                            <TableHead>Date</TableHead>
                            <TableHead className="text-right">Total</TableHead>
                            <TableHead className="text-right">Paid</TableHead>
                            <TableHead className="text-right">Balance</TableHead>
                            <TableHead />
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {customer.sales.map(sale => (
                            <TableRow key={sale.id}>
                              <TableCell className="font-mono text-xs">{sale.receiptNumber}</TableCell>
                              <TableCell className="text-xs text-muted-foreground">
                                {new Date(sale.date).toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" })}
                              </TableCell>
                              <TableCell className="text-right text-sm">{formatCurrency(sale.totalAmount)}</TableCell>
                              <TableCell className="text-right text-sm text-emerald-600">{formatCurrency(sale.amountPaid)}</TableCell>
                              <TableCell className="text-right text-sm font-semibold text-destructive">{formatCurrency(sale.balance)}</TableCell>
                              <TableCell className="text-right">
                                <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => openPay(sale, customer.customerName)}>
                                  Record Payment
                                </Button>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </CardContent>
                  </CollapsibleContent>
                </Card>
              </Collapsible>
            );
          })}
        </div>
      )}

      {/* Record Payment Dialog */}
      <Dialog open={!!payDialog} onOpenChange={open => { if (!open) { setPayDialog(null); setPayAmount(""); } }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Record Payment</DialogTitle>
          </DialogHeader>
          {payDialog && (
            <div className="space-y-4">
              <div className="bg-muted/50 rounded-lg p-3 space-y-1 text-sm">
                <div className="flex justify-between"><span className="text-muted-foreground">Customer</span><span className="font-medium">{payDialog.customerName}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Receipt</span><span className="font-mono text-xs">{payDialog.sale.receiptNumber}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Balance owed</span><span className="font-bold text-destructive">{formatCurrency(payDialog.sale.balance)}</span></div>
              </div>
              <div>
                <label className="text-sm font-medium">Amount received (₦)</label>
                <Input
                  type="number"
                  min="1"
                  max={payDialog.sale.balance}
                  step="0.01"
                  value={payAmount}
                  onChange={e => setPayAmount(e.target.value)}
                  className="mt-1"
                  autoFocus
                />
                <p className="text-xs text-muted-foreground mt-1">Maximum: {formatCurrency(payDialog.sale.balance)}</p>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => { setPayDialog(null); setPayAmount(""); }}>Cancel</Button>
            <Button onClick={handlePay} disabled={paying || !payAmount || Number(payAmount) <= 0}>
              {paying ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              Confirm Payment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
