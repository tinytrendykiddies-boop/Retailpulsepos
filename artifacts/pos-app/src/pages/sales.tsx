import { useState } from "react";
import { useListSales, useGetSale, useUpdateSale, useDeleteSale, getListSalesQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/context/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { Label } from "@/components/ui/label";
import { Link } from "wouter";
import { Loader2, PlusCircle, Receipt, Download, Printer, Share2, ShoppingCart, MessageCircle, Eye, Pencil, Trash2, AlertTriangle } from "lucide-react";
import { format } from "date-fns";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

function buildReceiptPDF(sale: any, storeName: string, address: string, phone: string, footer: string): jsPDF {
  const itemCount = sale.items?.length ?? 0;
  const extras = (Number(sale.discount) > 0 ? 1 : 0) + (Number(sale.tax) > 0 ? 1 : 0) + (Number(sale.balance ?? 0) > 0 ? 1 : 0);
  const estimatedHeight = 75 + (address ? 5 : 0) + (phone ? 5 : 0) + (sale.staffName ? 5 : 0) + itemCount * 6.5 + extras * 5.5 + 20;

  const W = 80;
  const cx = W / 2;
  const doc = new jsPDF({ unit: "mm", format: [W, estimatedHeight], orientation: "portrait" });

  let y = 9;
  const lh = 5;
  const lhSm = 4;

  const normal = (sz = 9) => { doc.setFont("Courier", "normal"); doc.setFontSize(sz); };
  const bold = (sz = 9) => { doc.setFont("Courier", "bold"); doc.setFontSize(sz); };
  const center = (t: string, yy: number) => doc.text(t, cx, yy, { align: "center" });
  const left = (t: string, yy: number) => doc.text(t, 4, yy);
  const right = (t: string, yy: number) => doc.text(t, W - 4, yy, { align: "right" });
  const row = (l: string, r: string, yy: number) => { left(l, yy); right(r, yy); };
  const dash = (yy: number) => {
    doc.setDrawColor(160);
    doc.setLineDashPattern([1.5, 1.5], 0);
    doc.line(4, yy, W - 4, yy);
    doc.setLineDashPattern([], 0);
  };
  const fmt = (n: number) => `NGN ${n.toFixed(2)}`;

  bold(13); center(storeName.toUpperCase(), y); y += lh + 1;
  if (address) { normal(8); center(address.replace(/\n/g, ", "), y); y += lhSm; }
  if (phone) { normal(8); center(`Tel: ${phone}`, y); y += lhSm; }
  normal(8);
  center(`Receipt #${sale.receiptNumber}`, y); y += lhSm;
  center(format(new Date(sale.createdAt), "MMM d, yyyy  h:mm a"), y); y += lhSm;
  if (sale.staffName) { center(`Served by: ${sale.staffName}`, y); y += lhSm; }

  y += 1; dash(y); y += lh;

  for (const item of sale.items ?? []) {
    normal(9);
    const name = `${item.productName} x${item.quantity}`;
    row(name, fmt(Number(item.total)), y); y += lh;
  }

  dash(y); y += lh;

  if (Number(sale.discount ?? 0) > 0) {
    normal(9); row("Discount", `-${fmt(Number(sale.discount))}`, y); y += lh;
  }
  if (Number(sale.tax ?? 0) > 0) {
    normal(9); row("Tax", `+${fmt(Number(sale.tax))}`, y); y += lh;
  }

  bold(11); row("TOTAL", fmt(Number(sale.totalAmount)), y); y += lh + 1;

  normal(8);
  row("Payment", (sale.paymentMethod ?? "").charAt(0).toUpperCase() + (sale.paymentMethod ?? "").slice(1), y); y += lhSm;
  if (Number(sale.amountPaid ?? 0) > 0) {
    row("Paid", fmt(Number(sale.amountPaid)), y); y += lhSm;
  }
  if (Number(sale.balance ?? 0) > 0) {
    row("Balance Due", fmt(Number(sale.balance)), y); y += lhSm;
  }

  dash(y); y += lh;

  normal(8);
  center(footer || "Thank you for your patronage!", y); y += lhSm;
  center("Powered by RetailPulse", y);

  return doc;
}

function SaleDetailModal({ saleId, onClose }: { saleId: number; onClose: () => void }) {
  const { data: sale, isLoading } = useGetSale(saleId, { query: { enabled: !!saleId, queryKey: ["sale", saleId] } });
  const { store } = useAuth();
  const [sharing, setSharing] = useState(false);

  const storeName = store?.name ?? "RetailPulse";
  const address = store?.address ?? "";
  const phone = store?.phone ?? "";
  const footer = store?.receiptFooter ?? "Thank you for your patronage!";

  const printReceipt = () => {
    if (!sale) return;
    const logoUrl = store?.logoUrl ? `${window.location.origin}${BASE}/api/storage${store.logoUrl}` : "";
    const w = window.open("", "_blank", "width=420,height=700");
    if (!w) return;
    w.document.write(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Receipt ${sale.receiptNumber}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: 'Courier New', monospace; font-size: 13px; background: #fff; color: #000; max-width: 320px; margin: 0 auto; padding: 24px 16px; }
    .center { text-align: center; }
    .logo { max-width: 80px; max-height: 80px; object-fit: contain; margin: 0 auto 8px; display: block; }
    .store-name { font-size: 18px; font-weight: bold; letter-spacing: 1px; margin-bottom: 2px; }
    .store-detail { font-size: 11px; color: #555; margin-bottom: 2px; }
    .receipt-no { font-size: 11px; color: #666; margin-bottom: 4px; }
    .date { font-size: 11px; color: #555; }
    .divider { border: none; border-top: 1px dashed #999; margin: 10px 0; }
    .items { margin: 8px 0; }
    .item { display: flex; justify-content: space-between; margin-bottom: 5px; }
    .item-name { flex: 1; padding-right: 8px; }
    .summary { margin-top: 4px; }
    .summary-row { display: flex; justify-content: space-between; margin-bottom: 3px; font-size: 12px; }
    .total-row { display: flex; justify-content: space-between; font-weight: bold; font-size: 15px; margin-top: 6px; padding-top: 6px; border-top: 1px solid #000; }
    .payment { display: flex; justify-content: space-between; margin-top: 8px; font-size: 12px; color: #444; }
    .footer { text-align: center; margin-top: 16px; font-size: 11px; color: #777; }
    @media print { .no-print { display: none !important; } }
  </style>
</head>
<body>
  <div class="center">
    ${logoUrl ? `<img src="${logoUrl}" class="logo" alt="logo" crossorigin="anonymous" />` : ""}
    <div class="store-name">${storeName.toUpperCase()}</div>
    ${address ? `<div class="store-detail">${address.replace(/\n/g, ", ")}</div>` : ""}
    ${phone ? `<div class="store-detail">Tel: ${phone}</div>` : ""}
    <div class="receipt-no" style="margin-top:6px;">Receipt #${sale.receiptNumber}</div>
    <div class="date">${format(new Date(sale.createdAt), "MMM d, yyyy  h:mm a")}</div>
    ${sale.staffName ? `<div class="date">Served by: ${sale.staffName}</div>` : ""}
  </div>
  <hr class="divider" />
  <div class="items">
    ${(sale.items ?? []).map(item => `
      <div class="item">
        <span class="item-name">${item.productName} x${item.quantity}</span>
        <span>&#x20A6;${Number(item.total).toFixed(2)}</span>
      </div>
    `).join("")}
  </div>
  <hr class="divider" />
  <div class="summary">
    ${(sale.discount ?? 0) > 0 ? `<div class="summary-row"><span>Discount</span><span>-&#x20A6;${Number(sale.discount ?? 0).toFixed(2)}</span></div>` : ""}
    ${(sale.tax ?? 0) > 0 ? `<div class="summary-row"><span>Tax</span><span>+&#x20A6;${Number(sale.tax ?? 0).toFixed(2)}</span></div>` : ""}
    <div class="total-row"><span>TOTAL</span><span>&#x20A6;${Number(sale.totalAmount).toFixed(2)}</span></div>
  </div>
  <div class="payment"><span>Payment Method</span><span style="text-transform:capitalize;">${sale.paymentMethod}</span></div>
  ${Number(sale.balance ?? 0) > 0 ? `<div class="payment"><span>Balance Due</span><span>&#x20A6;${Number(sale.balance).toFixed(2)}</span></div>` : ""}
  <hr class="divider" />
  <div class="footer">${footer}<br />Powered by RetailPulse</div>
  <br />
  <div class="no-print" style="text-align:center;margin-top:12px;">
    <button onclick="window.print();window.close();" style="padding:8px 20px;background:#000;color:#fff;border:none;border-radius:4px;cursor:pointer;font-size:13px;">🖨 Print Receipt</button>
  </div>
</body>
</html>`);
    w.document.close();
    setTimeout(() => w.print(), 600);
  };

  const handleDownload = () => {
    if (!sale) return;
    const doc = buildReceiptPDF(sale, storeName, address, phone, footer);
    doc.save(`receipt-${sale.receiptNumber}.pdf`);
  };

  const handleShare = async () => {
    if (!sale || sharing) return;
    setSharing(true);
    try {
      const doc = buildReceiptPDF(sale, storeName, address, phone, footer);
      const blob = doc.output("blob");
      const file = new File([blob], `receipt-${sale.receiptNumber}.pdf`, { type: "application/pdf" });

      if (typeof navigator.share === "function" && navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: `Receipt ${sale.receiptNumber}`,
          text: `${storeName} — ${format(new Date(sale.createdAt), "MMM d, yyyy")}`,
        });
      } else {
        const total = `NGN ${Number(sale.totalAmount).toFixed(2)}`;
        const text = `*Receipt from ${storeName}*\nReceipt #: ${sale.receiptNumber}\nDate: ${format(new Date(sale.createdAt), "MMM d, yyyy")}\nTotal: ${total}`;
        window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank");
      }
    } catch {
      // user cancelled share — no-op
    } finally {
      setSharing(false);
    }
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-lg w-full mx-2 max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-base sm:text-lg">
            Receipt {sale?.receiptNumber}
          </DialogTitle>
          {sale && (
            <div className="flex flex-wrap gap-2 pt-1">
              <Button size="sm" variant="outline" className="gap-1.5" onClick={printReceipt}>
                <Printer className="w-3.5 h-3.5" /> Print
              </Button>
              <Button size="sm" variant="outline" className="gap-1.5" onClick={handleDownload}>
                <Download className="w-3.5 h-3.5" /> Download PDF
              </Button>
              <Button size="sm" variant="outline" className="gap-1.5" onClick={handleShare} disabled={sharing}>
                {sharing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Share2 className="w-3.5 h-3.5" />}
                Share
              </Button>
              {sale && (
                <Button
                  size="sm"
                  variant="outline"
                  className="gap-1.5 text-emerald-700 border-emerald-200 hover:bg-emerald-50"
                  onClick={() => {
                    const items = (sale.items ?? []).map(i => `• ${i.productName} x${i.quantity} = ₦${Number(i.total).toFixed(2)}`).join("\n");
                    const text = `*Receipt from ${storeName}*\nReceipt #${sale.receiptNumber}\nDate: ${format(new Date(sale.createdAt), "MMM d, yyyy h:mm a")}\n\n${items}\n\n*Total: ₦${Number(sale.totalAmount).toFixed(2)}*\nPayment: ${sale.paymentMethod}\n\nThank you! 🛒`;
                    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank");
                  }}
                >
                  <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                </Button>
              )}
            </div>
          )}
        </DialogHeader>
        {isLoading ? (
          <div className="flex items-center justify-center py-8"><Loader2 className="w-6 h-6 animate-spin" /></div>
        ) : sale ? (
          <div className="space-y-4">
            <div className="flex justify-between text-sm text-muted-foreground flex-wrap gap-1">
              <span>{format(new Date(sale.createdAt), "MMM d, yyyy h:mm a")}</span>
              <span>{sale.staffName || "No staff assigned"}</span>
            </div>
            <Separator />
            <div className="space-y-2">
              {sale.items?.map((item, i) => (
                <div key={i} className="flex justify-between text-sm gap-2">
                  <span className="flex-1">{item.productName} x{item.quantity}</span>
                  <span className="shrink-0">₦{Number(item.total).toFixed(2)}</span>
                </div>
              ))}
            </div>
            <Separator />
            <div className="space-y-1 text-sm">
              {(sale.discount ?? 0) > 0 && (
                <div className="flex justify-between"><span>Discount</span><span>-₦{Number(sale.discount ?? 0).toFixed(2)}</span></div>
              )}
              {(sale.tax ?? 0) > 0 && (
                <div className="flex justify-between"><span>Tax</span><span>+₦{Number(sale.tax ?? 0).toFixed(2)}</span></div>
              )}
              <div className="flex justify-between font-bold text-base pt-1">
                <span>Total</span>
                <span>₦{Number(sale.totalAmount).toFixed(2)}</span>
              </div>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Payment</span>
              <Badge variant="secondary" className="capitalize">{sale.paymentMethod}</Badge>
            </div>
            {Number(sale.amountPaid ?? 0) > 0 && Number(sale.balance ?? 0) > 0 && (
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Balance Due</span>
                <span className="font-medium text-orange-600">₦{Number(sale.balance).toFixed(2)}</span>
              </div>
            )}
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

// ----- Edit Sale Dialog -----
function EditSaleDialog({ sale, onClose }: { sale: any; onClose: () => void }) {
  const queryClient = useQueryClient();
  const updateSale = useUpdateSale();
  const [notes, setNotes] = useState<string>(sale.notes ?? "");
  const [paymentMethod, setPaymentMethod] = useState<string>(sale.paymentMethod ?? "cash");
  const [status, setStatus] = useState<string>(sale.status ?? "completed");
  const [discount, setDiscount] = useState<string>(String(Number(sale.discount ?? 0)));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleSave = async () => {
    setSaving(true);
    setError("");
    try {
      await updateSale.mutateAsync({
        id: sale.id,
        data: {
          notes: notes || null,
          paymentMethod,
          status,
          discount: parseFloat(discount) || 0,
        },
      });
      queryClient.invalidateQueries({ queryKey: getListSalesQueryKey() });
      queryClient.invalidateQueries({ queryKey: ["sale", sale.id] });
      onClose();
    } catch (e: any) {
      setError(e?.message ?? "Failed to save. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Edit Sale — {sale.receiptNumber}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label>Payment Method</Label>
            <Select value={paymentMethod} onValueChange={setPaymentMethod}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="cash">Cash</SelectItem>
                <SelectItem value="card">Card</SelectItem>
                <SelectItem value="transfer">Transfer</SelectItem>
                <SelectItem value="credit">Credit</SelectItem>
                <SelectItem value="mixed">Mixed</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Status</Label>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="completed">Completed</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="cancelled">Cancelled</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Discount (₦)</Label>
            <Input
              type="number"
              min={0}
              step="0.01"
              value={discount}
              onChange={e => setDiscount(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Notes</Label>
            <Textarea
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="Add a note..."
              rows={3}
            />
          </div>
          {error && (
            <p className="text-sm text-destructive flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5" /> {error}
            </p>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Saving…</> : "Save Changes"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ----- Delete Confirm Dialog -----
function DeleteSaleDialog({ sale, onClose, onDeleted }: { sale: any; onClose: () => void; onDeleted: () => void }) {
  const queryClient = useQueryClient();
  const deleteSale = useDeleteSale();
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  const handleDelete = async () => {
    setDeleting(true);
    setError("");
    try {
      await deleteSale.mutateAsync({ id: sale.id });
      queryClient.invalidateQueries({ queryKey: getListSalesQueryKey() });
      onDeleted();
    } catch (e: any) {
      setError(e?.message ?? "Delete failed. Please try again.");
      setDeleting(false);
    }
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-destructive">
            <AlertTriangle className="w-5 h-5" /> Delete Sale
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-3 py-1">
          <p className="text-sm">Are you sure you want to delete <strong>{sale.receiptNumber}</strong>?</p>
          <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 text-sm text-amber-800 space-y-1">
            <p className="font-medium">This will:</p>
            <ul className="list-disc list-inside space-y-0.5 text-amber-700">
              <li>Permanently delete the sale record</li>
              <li>Restore stock for all items sold</li>
            </ul>
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={deleting}>Cancel</Button>
          <Button variant="destructive" onClick={handleDelete} disabled={deleting}>
            {deleting ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Deleting…</> : "Yes, Delete"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function Sales() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin" || user?.role === "superadmin";
  const isAdminOrManager = isAdmin || user?.role === "manager";

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [editingSale, setEditingSale] = useState<any>(null);
  const [deletingSale, setDeletingSale] = useState<any>(null);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const exportCSV = (salesData: any[]) => {
    const rows = [...salesData].reverse().map(s => ({
      "Receipt #": s.receiptNumber,
      "Date": format(new Date(s.createdAt), "MMM d, yyyy h:mm a"),
      "Cashier": s.staffName || "",
      "Payment Method": s.paymentMethod,
      "Status": s.status,
      "Total (NGN)": Number(s.totalAmount).toFixed(2),
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Sales");
    const date = new Date().toISOString().split("T")[0];
    XLSX.writeFile(wb, `sales_${date}.csv`, { bookType: "csv" });
  };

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
      {editingSale && <EditSaleDialog sale={editingSale} onClose={() => setEditingSale(null)} />}
      {deletingSale && (
        <DeleteSaleDialog
          sale={deletingSale}
          onClose={() => setDeletingSale(null)}
          onDeleted={() => setDeletingSale(null)}
        />
      )}

      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Sales</h1>
          <p className="text-muted-foreground mt-1">View your transaction history.</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {sales && sales.length > 0 && (
            <Button variant="outline" onClick={() => exportCSV(sales)}>
              <Download className="w-4 h-4 mr-2" /> Export CSV
            </Button>
          )}
          <Link href="/sales/new">
            <Button><PlusCircle className="w-4 h-4 mr-2" /> New Sale</Button>
          </Link>
        </div>
      </div>

      <div className="flex items-center gap-4 flex-wrap">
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

      <div className="border rounded-md overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Receipt #</TableHead>
              <TableHead className="hidden sm:table-cell">Date</TableHead>
              <TableHead className="hidden md:table-cell">Cashier</TableHead>
              <TableHead>Payment</TableHead>
              <TableHead className="hidden sm:table-cell">Status</TableHead>
              <TableHead className="text-right">Total</TableHead>
              <TableHead className={isAdminOrManager ? "w-[100px]" : "w-[60px]"}>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={7} className="text-center py-8"><Loader2 className="w-6 h-6 animate-spin mx-auto" /></TableCell></TableRow>
            ) : sales?.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="py-16">
                  <div className="flex flex-col items-center gap-3 text-center">
                    <div className="w-12 h-12 rounded-xl bg-muted flex items-center justify-center">
                      <Receipt className="w-6 h-6 text-muted-foreground/50" />
                    </div>
                    <div>
                      <p className="font-semibold">No sales yet</p>
                      <p className="text-sm text-muted-foreground mt-0.5">Record your first sale to start tracking revenue.</p>
                    </div>
                    <Link href="/sales/new">
                      <Button size="sm" className="gap-2 mt-1">
                        <ShoppingCart className="w-4 h-4" /> Make Your First Sale
                      </Button>
                    </Link>
                    <p className="text-xs text-muted-foreground/60">💡 You need products in inventory before making a sale</p>
                  </div>
                </TableCell>
              </TableRow>
            ) : [...(sales || [])].reverse().map(s => (
              <TableRow key={s.id} className="cursor-pointer" onClick={() => setSelectedId(s.id)}>
                <TableCell className="font-mono text-sm">{s.receiptNumber}</TableCell>
                <TableCell className="hidden sm:table-cell text-sm">{format(new Date(s.createdAt), "MMM d, yyyy h:mm a")}</TableCell>
                <TableCell className="hidden md:table-cell">{s.staffName || "—"}</TableCell>
                <TableCell><Badge variant={paymentBadge[s.paymentMethod] || "outline"}>{s.paymentMethod}</Badge></TableCell>
                <TableCell className="hidden sm:table-cell"><Badge variant={s.status === "completed" ? "default" : "secondary"}>{s.status}</Badge></TableCell>
                <TableCell className="text-right font-medium">₦{s.totalAmount.toFixed(2)}</TableCell>
                <TableCell>
                  <div className="flex items-center gap-0.5" onClick={e => e.stopPropagation()}>
                    <Button variant="ghost" size="icon" title="View receipt" onClick={() => setSelectedId(s.id)}>
                      <Eye className="w-4 h-4" />
                    </Button>
                    {isAdminOrManager && (
                      <Button variant="ghost" size="icon" title="Edit sale" onClick={() => setEditingSale(s)}>
                        <Pencil className="w-4 h-4" />
                      </Button>
                    )}
                    {isAdmin && (
                      <Button variant="ghost" size="icon" title="Delete sale" className="text-destructive hover:text-destructive" onClick={() => setDeletingSale(s)}>
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
