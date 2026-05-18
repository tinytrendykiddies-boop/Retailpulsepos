import { useState } from "react";
import { useListSales, useGetSale, getListSalesQueryKey } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { Link } from "wouter";
import { Loader2, PlusCircle, Receipt } from "lucide-react";
import { format } from "date-fns";

function SaleDetailModal({ saleId, onClose }: { saleId: number; onClose: () => void }) {
  const { data: sale, isLoading } = useGetSale(saleId, { query: { enabled: !!saleId, queryKey: ["sale", saleId] } });

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Receipt {sale?.receiptNumber}</DialogTitle>
        </DialogHeader>
        {isLoading ? (
          <div className="flex items-center justify-center py-8"><Loader2 className="w-6 h-6 animate-spin" /></div>
        ) : sale ? (
          <div className="space-y-4">
            <div className="flex justify-between text-sm text-muted-foreground">
              <span>{format(new Date(sale.createdAt), "MMM d, yyyy h:mm a")}</span>
              <span>{sale.staffName || "No staff assigned"}</span>
            </div>
            <Separator />
            <div className="space-y-2">
              {sale.items?.map((item, i) => (
                <div key={i} className="flex justify-between text-sm">
                  <span>{item.productName} x{item.quantity}</span>
                  <span>₦{item.total.toFixed(2)}</span>
                </div>
              ))}
            </div>
            <Separator />
            <div className="space-y-1 text-sm">
              {(sale.discount ?? 0) > 0 && <div className="flex justify-between"><span>Discount</span><span>-₦{(sale.discount ?? 0).toFixed(2)}</span></div>}
              {(sale.tax ?? 0) > 0 && <div className="flex justify-between"><span>Tax</span><span>+₦{(sale.tax ?? 0).toFixed(2)}</span></div>}
              <div className="flex justify-between font-bold text-base pt-1">
                <span>Total</span>
                <span>₦{sale.totalAmount.toFixed(2)}</span>
              </div>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Payment</span>
              <Badge variant="secondary">{sale.paymentMethod}</Badge>
            </div>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

export default function Sales() {
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const { data: sales, isLoading } = useListSales({
    startDate: startDate || undefined,
    endDate: endDate || undefined,
  });

  const paymentBadge: Record<string, "default" | "secondary" | "outline"> = {
    cash: "default",
    card: "secondary",
    transfer: "outline",
  };

  return (
    <div className="space-y-6">
      {selectedId && <SaleDetailModal saleId={selectedId} onClose={() => setSelectedId(null)} />}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Sales</h1>
          <p className="text-muted-foreground mt-1">View your transaction history.</p>
        </div>
        <Link href="/sales/new">
          <Button><PlusCircle className="w-4 h-4 mr-2" /> New Sale</Button>
        </Link>
      </div>

      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2">
          <label className="text-sm font-medium text-muted-foreground">From</label>
          <Input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="w-40" />
        </div>
        <div className="flex items-center gap-2">
          <label className="text-sm font-medium text-muted-foreground">To</label>
          <Input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="w-40" />
        </div>
        {(startDate || endDate) && (
          <Button variant="ghost" onClick={() => { setStartDate(""); setEndDate(""); }}>Clear</Button>
        )}
      </div>

      <div className="border rounded-md">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Receipt #</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Cashier</TableHead>
              <TableHead>Payment</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Total</TableHead>
              <TableHead className="w-[80px]">Receipt</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={7} className="text-center py-8"><Loader2 className="w-6 h-6 animate-spin mx-auto" /></TableCell></TableRow>
            ) : sales?.length === 0 ? (
              <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">No sales recorded yet</TableCell></TableRow>
            ) : [...(sales || [])].reverse().map(s => (
              <TableRow key={s.id} className="cursor-pointer" onClick={() => setSelectedId(s.id)}>
                <TableCell className="font-mono text-sm">{s.receiptNumber}</TableCell>
                <TableCell>{format(new Date(s.createdAt), "MMM d, yyyy h:mm a")}</TableCell>
                <TableCell>{s.staffName || "—"}</TableCell>
                <TableCell><Badge variant={paymentBadge[s.paymentMethod] || "outline"}>{s.paymentMethod}</Badge></TableCell>
                <TableCell><Badge variant={s.status === "completed" ? "default" : "secondary"}>{s.status}</Badge></TableCell>
                <TableCell className="text-right font-medium">₦{s.totalAmount.toFixed(2)}</TableCell>
                <TableCell>
                  <Button variant="ghost" size="icon" onClick={e => { e.stopPropagation(); setSelectedId(s.id); }}>
                    <Receipt className="w-4 h-4" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
