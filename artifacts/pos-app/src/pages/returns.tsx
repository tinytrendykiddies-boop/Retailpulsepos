import { useState } from "react";
import { useListReturns, useCreateReturn, useListSales, getListReturnsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, Plus } from "lucide-react";
import { format } from "date-fns";

export default function Returns() {
  const queryClient = useQueryClient();
  const { data: returns, isLoading } = useListReturns();
  const { data: sales } = useListSales();
  const createReturn = useCreateReturn();

  const [isOpen, setIsOpen] = useState(false);
  const [saleId, setSaleId] = useState("");
  const [type, setType] = useState("refund");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");

  const handleSubmit = () => {
    if (!saleId || !amount || !reason) return;
    createReturn.mutate({
      data: { saleId: Number(saleId), type, amount: Number(amount), reason, notes: notes || undefined }
    }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListReturnsQueryKey() });
        setIsOpen(false);
        setSaleId(""); setType("refund"); setAmount(""); setReason(""); setNotes("");
      }
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Returns</h1>
          <p className="text-muted-foreground mt-1">Process customer refunds and exchanges.</p>
        </div>
        <Dialog open={isOpen} onOpenChange={setIsOpen}>
          <DialogTrigger asChild>
            <Button><Plus className="w-4 h-4 mr-2" /> Process Return</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Process Return / Refund</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium">Sale / Receipt</label>
                <Select value={saleId} onValueChange={setSaleId}>
                  <SelectTrigger><SelectValue placeholder="Select sale" /></SelectTrigger>
                  <SelectContent>
                    {[...(sales || [])].reverse().map(s => (
                      <SelectItem key={s.id} value={String(s.id)}>{s.receiptNumber} — ${s.totalAmount.toFixed(2)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium">Type</label>
                  <Select value={type} onValueChange={setType}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="refund">Refund</SelectItem>
                      <SelectItem value="exchange">Exchange</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-sm font-medium">Amount ($)</label>
                  <Input type="number" step="0.01" value={amount} onChange={e => setAmount(e.target.value)} />
                </div>
              </div>
              <div>
                <label className="text-sm font-medium">Reason</label>
                <Input value={reason} onChange={e => setReason(e.target.value)} placeholder="e.g. Defective product, Wrong item..." />
              </div>
              <div>
                <label className="text-sm font-medium">Notes (optional)</label>
                <Input value={notes} onChange={e => setNotes(e.target.value)} />
              </div>
              <Button className="w-full" onClick={handleSubmit} disabled={createReturn.isPending || !saleId || !amount || !reason}>
                {createReturn.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                Process Return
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
              <TableHead>Receipt #</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Reason</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Date</TableHead>
              <TableHead className="text-right">Amount</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={6} className="text-center py-8"><Loader2 className="w-6 h-6 animate-spin mx-auto" /></TableCell></TableRow>
            ) : returns?.length === 0 ? (
              <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">No returns processed</TableCell></TableRow>
            ) : [...(returns || [])].reverse().map(r => (
              <TableRow key={r.id}>
                <TableCell className="font-mono text-sm">{r.receiptNumber}</TableCell>
                <TableCell><Badge variant={r.type === "refund" ? "destructive" : "secondary"}>{r.type}</Badge></TableCell>
                <TableCell>{r.reason}</TableCell>
                <TableCell><Badge variant="outline">{r.status}</Badge></TableCell>
                <TableCell>{format(new Date(r.createdAt), "MMM d, yyyy")}</TableCell>
                <TableCell className="text-right font-medium text-destructive">-${Number(r.amount).toFixed(2)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        </div>
      </div>
    </div>
  );
}
