import { useState, useRef, useEffect } from "react";
import { useListProducts, useListStaff, getListSalesQueryKey } from "@workspace/api-client-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useLocation } from "wouter";
import { Loader2, Plus, Minus, Trash2, Search, ShoppingCart, UserCheck, Package, ArrowRight, ScanBarcode, X, Ticket, UserPlus, Printer, Info } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Link } from "wouter";
import { playAddToCart, playPaymentSuccess } from "@/lib/sounds";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/context/auth";
import { format } from "date-fns";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

type CartItem = {
  productId: number;
  productName: string;
  quantity: number;
  unitPrice: number;
  stock: number;
};

function BarcodeScannerDialog({ onScan, onClose }: { onScan: (barcode: string) => void; onClose: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState("");
  const [scanning, setScanning] = useState(false);
  const stopRef = useRef<{ stop: () => void } | null>(null);

  useEffect(() => {
    let done = false;
    setScanning(true);

    (async () => {
      try {
        const { BrowserMultiFormatReader } = await import("@zxing/browser");
        const reader = new BrowserMultiFormatReader();
        if (!videoRef.current) return;
        const controls = await reader.decodeFromVideoDevice(undefined, videoRef.current, (result, err) => {
          if (done) return;
          if (result) {
            done = true;
            controls?.stop();
            onScan(result.getText());
          }
          if (err && !(err.message?.includes("No MultiFormat"))) {
            setError("Camera error. Make sure camera access is allowed.");
          }
        });
        stopRef.current = controls;
      } catch {
        setError("Camera access denied or not available on this device.");
      } finally {
        setScanning(false);
      }
    })();

    return () => { stopRef.current?.stop(); };
  }, []);

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-sm w-full">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><ScanBarcode className="w-5 h-5" /> Scan Barcode</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          {error ? (
            <div className="rounded-xl bg-destructive/10 text-destructive text-sm px-4 py-3">{error}</div>
          ) : (
            <>
              <div className="relative rounded-xl overflow-hidden bg-black aspect-video">
                <video ref={videoRef} className="w-full h-full object-cover" autoPlay muted playsInline />
                {scanning && (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="w-48 h-32 border-2 border-white/70 rounded-lg relative">
                      <div className="absolute top-0 left-0 w-6 h-6 border-t-2 border-l-2 border-primary rounded-tl" />
                      <div className="absolute top-0 right-0 w-6 h-6 border-t-2 border-r-2 border-primary rounded-tr" />
                      <div className="absolute bottom-0 left-0 w-6 h-6 border-b-2 border-l-2 border-primary rounded-bl" />
                      <div className="absolute bottom-0 right-0 w-6 h-6 border-b-2 border-r-2 border-primary rounded-br" />
                    </div>
                  </div>
                )}
              </div>
              <p className="text-center text-sm text-muted-foreground">Point camera at a barcode or QR code</p>
            </>
          )}
          <Button variant="outline" className="w-full" onClick={onClose}>Cancel</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function NewSale() {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const { store } = useAuth();
  const { data: products, isLoading: loadingProducts } = useListProducts();
  const { data: staff } = useListStaff();

  const { data: customers } = useQuery<any[]>({
    queryKey: ["customers"],
    queryFn: async () => {
      const res = await fetch(`${BASE}/api/customers`, { credentials: "include" });
      return res.json();
    },
  });

  const { toast } = useToast();
  const [cart, setCart] = useState<CartItem[]>([]);
  const [search, setSearch] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [staffId, setStaffId] = useState<string>("");
  const [customerId, setCustomerId] = useState<string>("");
  const [depositPaid, setDepositPaid] = useState<string>("");
  const [discount, setDiscount] = useState(0);
  const [tax, setTax] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [completed, setCompleted] = useState<{
    receiptNumber: string; total: number; isCredit: boolean; balance: number;
    paymentMethod: string; discount: number; tax: number;
    createdAt: string; staffName?: string;
    items: { productName: string; quantity: number; unitPrice: number; total: number }[];
  } | null>(null);
  const [showScanner, setShowScanner] = useState(false);
  const [barcodeNotFound, setBarcodeNotFound] = useState("");
  const [voucherCode, setVoucherCode] = useState("");
  const [appliedVoucher, setAppliedVoucher] = useState<{ code: string; balance: number } | null>(null);
  const [voucherError, setVoucherError] = useState("");
  const [validatingVoucher, setValidatingVoucher] = useState(false);

  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const [quickName, setQuickName] = useState("");
  const [quickPhone, setQuickPhone] = useState("");
  const [quickAdding, setQuickAdding] = useState(false);

  const handleQuickAddCustomer = async () => {
    if (!quickName.trim() || !quickPhone.trim()) return;
    setQuickAdding(true);
    try {
      const res = await fetch(`${BASE}/api/customers`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ name: quickName.trim(), phone: quickPhone.trim() }),
      });
      const data = await res.json();
      if (!res.ok) return;
      await queryClient.invalidateQueries({ queryKey: ["customers"] });
      setCustomerId(String(data.id));
      setQuickName("");
      setQuickPhone("");
      setShowQuickAdd(false);
    } finally {
      setQuickAdding(false);
    }
  };

  const filteredProducts = products?.filter(p =>
    p.name.toLowerCase().includes(search.toLowerCase()) || p.sku.toLowerCase().includes(search.toLowerCase())
  ) ?? [];

  const addToCart = (product: any) => {
    setCart(prev => {
      const existing = prev.find(i => i.productId === product.id);
      const currentQty = existing?.quantity ?? 0;
      if (currentQty >= product.stock) {
        toast({ title: "Out of stock", description: `Only ${product.stock} unit${product.stock === 1 ? "" : "s"} of "${product.name}" available.`, variant: "destructive" });
        return prev;
      }
      playAddToCart();
      if (existing) return prev.map(i => i.productId === product.id ? { ...i, quantity: i.quantity + 1 } : i);
      return [...prev, { productId: product.id, productName: product.name, quantity: 1, unitPrice: Number(product.price), stock: product.stock }];
    });
  };

  const handleBarcodeScan = (barcode: string) => {
    setShowScanner(false);
    setBarcodeNotFound("");
    const found = products?.find(p => p.sku === barcode || p.sku.toLowerCase() === barcode.toLowerCase());
    if (found) {
      addToCart(found);
    } else {
      setBarcodeNotFound(`No product found for barcode: ${barcode}`);
      setTimeout(() => setBarcodeNotFound(""), 4000);
    }
  };

  const updateQty = (productId: number, qty: number) => {
    if (qty <= 0) setCart(prev => prev.filter(i => i.productId !== productId));
    else setCart(prev => prev.map(i => {
      if (i.productId !== productId) return i;
      if (qty > i.stock) {
        toast({ title: "Out of stock", description: `Only ${i.stock} unit${i.stock === 1 ? "" : "s"} available.`, variant: "destructive" });
        return i;
      }
      return { ...i, quantity: qty };
    }));
  };

  const validateVoucher = async () => {
    if (!voucherCode.trim()) return;
    setValidatingVoucher(true);
    setVoucherError("");
    try {
      const res = await fetch(`${BASE}/api/vouchers/validate/${encodeURIComponent(voucherCode.trim().toUpperCase())}`, { credentials: "include" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Invalid voucher");
      setAppliedVoucher({ code: data.code, balance: data.balance });
      setVoucherCode("");
    } catch (e: any) {
      setVoucherError(e.message);
      setAppliedVoucher(null);
    } finally {
      setValidatingVoucher(false);
    }
  };

  const subtotal = cart.reduce((s, i) => s + i.quantity * i.unitPrice, 0);
  const preTotalAfterDiscount = subtotal - discount + tax;
  const voucherDeduction = appliedVoucher ? Math.min(appliedVoucher.balance, Math.max(0, preTotalAfterDiscount)) : 0;
  const total = Math.max(0, preTotalAfterDiscount - voucherDeduction);
  const isCredit = paymentMethod === "credit";
  const deposit = isCredit ? (Number(depositPaid) || 0) : total;
  const balance = isCredit ? total - deposit : 0;

  const handleSubmit = async () => {
    if (cart.length === 0 || submitting) return;
    setSubmitting(true);
    try {
      const body: any = {
        items: cart.map(i => ({ productId: i.productId, quantity: i.quantity, unitPrice: i.unitPrice })),
        paymentMethod,
        staffId: staffId && staffId !== "none" ? Number(staffId) : undefined,
        discount,
        tax,
      };
      if (customerId && customerId !== "none") body.customerId = Number(customerId);
      if (isCredit) body.amountPaid = deposit;
      if (appliedVoucher) body.voucherCode = appliedVoucher.code;

      const res = await fetch(`${BASE}/api/sales`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(body),
      });
      const sale = await res.json();
      if (!res.ok) return;
      queryClient.invalidateQueries({ queryKey: getListSalesQueryKey() });
      playPaymentSuccess();
      const selectedStaff = staff?.find(s => String(s.id) === staffId);
      setCompleted({
        receiptNumber: sale.receiptNumber,
        total: sale.totalAmount,
        isCredit,
        balance: sale.balance ?? 0,
        paymentMethod,
        discount,
        tax,
        createdAt: sale.createdAt ?? new Date().toISOString(),
        staffName: selectedStaff?.name,
        items: cart.map(i => ({ productName: i.productName, quantity: i.quantity, unitPrice: i.unitPrice, total: i.quantity * i.unitPrice })),
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (!loadingProducts && products?.length === 0) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center space-y-4 max-w-sm">
          <div className="w-16 h-16 rounded-2xl bg-muted flex items-center justify-center mx-auto">
            <Package className="w-8 h-8 text-muted-foreground/50" />
          </div>
          <div>
            <h2 className="text-xl font-bold">No products yet</h2>
            <p className="text-muted-foreground text-sm mt-1">
              You need to add at least one product to your inventory before you can make a sale.
            </p>
          </div>
          <Link href="/inventory?add=1">
            <button className="inline-flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-md text-sm font-medium hover:bg-primary/90 transition-colors">
              <Plus className="w-4 h-4" /> Add Your First Product <ArrowRight className="w-4 h-4" />
            </button>
          </Link>
          <p className="text-xs text-muted-foreground/60">You'll be brought back here once products are added.</p>
        </div>
      </div>
    );
  }

  const printReceipt = (sale: NonNullable<typeof completed>) => {
    const storeName = store?.name ?? "RetailPulse";
    const address = store?.address ?? "";
    const phone = store?.phone ?? "";
    const footer = store?.receiptFooter ?? "Thank you for your patronage!";
    const logoUrl = store?.logoUrl ? `${window.location.origin}${BASE}/api/storage${store.logoUrl}` : "";
    const w = window.open("", "_blank", "width=420,height=700");
    if (!w) return;
    w.document.write(`<!DOCTYPE html>
<html><head>
  <meta charset="utf-8" />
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
    .item { display: flex; justify-content: space-between; margin-bottom: 5px; }
    .item-name { flex: 1; padding-right: 8px; }
    .summary-row { display: flex; justify-content: space-between; margin-bottom: 3px; font-size: 12px; }
    .total-row { display: flex; justify-content: space-between; font-weight: bold; font-size: 15px; margin-top: 6px; padding-top: 6px; border-top: 1px solid #000; }
    .payment { display: flex; justify-content: space-between; margin-top: 8px; font-size: 12px; color: #444; }
    .footer { text-align: center; margin-top: 16px; font-size: 11px; color: #777; }
    @media print { .no-print { display: none !important; } * { -webkit-print-color-adjust: exact; } }
  </style>
</head><body>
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
  <div>
    ${sale.items.map(item => `
      <div class="item">
        <span class="item-name">${item.productName} x${item.quantity}</span>
        <span>&#x20A6;${Number(item.total).toFixed(2)}</span>
      </div>`).join("")}
  </div>
  <hr class="divider" />
  <div>
    ${sale.discount > 0 ? `<div class="summary-row"><span>Discount</span><span>-&#x20A6;${sale.discount.toFixed(2)}</span></div>` : ""}
    ${sale.tax > 0 ? `<div class="summary-row"><span>Tax</span><span>+&#x20A6;${sale.tax.toFixed(2)}</span></div>` : ""}
    <div class="total-row"><span>TOTAL</span><span>&#x20A6;${Number(sale.total).toFixed(2)}</span></div>
  </div>
  <div class="payment"><span>Payment</span><span style="text-transform:capitalize;">${sale.paymentMethod}</span></div>
  ${sale.balance > 0 ? `<div class="payment"><span>Balance Due</span><span>&#x20A6;${sale.balance.toFixed(2)}</span></div>` : ""}
  <hr class="divider" />
  <div class="footer">${footer}<br />Powered by RetailPulse</div>
  <div class="no-print" style="text-align:center;margin-top:16px;">
    <button onclick="window.print();window.close();" style="padding:8px 20px;background:#000;color:#fff;border:none;border-radius:4px;cursor:pointer;font-size:13px;">🖨 Print Receipt</button>
  </div>
</body></html>`);
    w.document.close();
    setTimeout(() => w.print(), 500);
  };

  if (completed) {
    return (
      <div className="flex items-center justify-center h-full">
        <Card className="w-full max-w-md text-center">
          <CardHeader>
            <div className="w-14 h-14 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-2">
              <svg className="w-7 h-7 text-green-600" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
            </div>
            <CardTitle className="text-2xl text-primary">Sale Complete!</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <p className="text-sm text-muted-foreground">Receipt Number</p>
              <p className="text-xl font-mono font-bold">{completed.receiptNumber}</p>
            </div>
            <p className="text-3xl font-bold">₦{Number(completed.total).toFixed(2)}</p>
            {completed.isCredit && completed.balance > 0 && (
              <div className="bg-orange-50 border border-orange-200 rounded-md p-3 text-sm">
                <p className="font-semibold text-orange-700">Credit Sale</p>
                <p className="text-orange-600">Balance owed: ₦{completed.balance.toFixed(2)}</p>
              </div>
            )}
            <Separator />
            <Button
              className="w-full h-12 text-base gap-2"
              variant="default"
              onClick={() => printReceipt(completed)}
            >
              <Printer className="w-5 h-5" /> Print Receipt
            </Button>
            <div className="flex gap-3">
              <Button className="flex-1" variant="outline" onClick={() => { setCart([]); setCompleted(null); setCustomerId(""); setDepositPaid(""); setPaymentMethod("cash"); setAppliedVoucher(null); setVoucherCode(""); setVoucherError(""); }}>New Sale</Button>
              <Button variant="outline" className="flex-1" onClick={() => setLocation("/sales")}>View Sales</Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {showScanner && <BarcodeScannerDialog onScan={handleBarcodeScan} onClose={() => setShowScanner(false)} />}

      <div>
        <h1 className="text-3xl font-bold tracking-tight">New Sale</h1>
        <p className="text-muted-foreground mt-1">Add products and complete the transaction.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Product list */}
        <div className="lg:col-span-3 space-y-4">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input placeholder="Search products by name or SKU..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
            </div>
            <Button variant="outline" size="icon" onClick={() => setShowScanner(true)} title="Scan barcode">
              <ScanBarcode className="w-4 h-4" />
            </Button>
          </div>
          {barcodeNotFound && (
            <div className="flex items-center gap-2 bg-destructive/10 text-destructive text-sm px-3 py-2 rounded-lg">
              <X className="w-4 h-4 shrink-0" />{barcodeNotFound}
            </div>
          )}
          <TooltipProvider delayDuration={400}>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-h-[500px] overflow-y-auto pr-1">
              {loadingProducts ? (
                <div className="col-span-full flex justify-center py-8"><Loader2 className="w-6 h-6 animate-spin" /></div>
              ) : filteredProducts.map(p => {
                  const cartQty = cart.find(i => i.productId === p.id)?.quantity ?? 0;
                  const maxed = cartQty >= p.stock;
                  return (
                    <Tooltip key={p.id}>
                      <TooltipTrigger asChild>
                        <button
                          onClick={() => addToCart(p)}
                          disabled={p.stock <= 0 || maxed}
                          className="text-left p-3 border rounded-md hover:border-primary hover:bg-primary/5 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          <p className="font-medium text-sm line-clamp-1">{p.name}</p>
                          <p className="text-xs text-muted-foreground">{p.sku}</p>
                          <p className="text-sm font-bold text-primary mt-1">₦{Number(p.price).toFixed(2)}</p>
                          {p.stock <= 0 ? (
                            <p className="text-xs font-medium text-destructive">Out of stock</p>
                          ) : maxed ? (
                            <p className="text-xs font-medium text-orange-500">Max in cart ({p.stock})</p>
                          ) : (
                            <p className="text-xs text-muted-foreground">Stock: {p.stock}</p>
                          )}
                        </button>
                      </TooltipTrigger>
                      <TooltipContent side="right" className="max-w-[220px] space-y-1.5 p-3">
                        <p className="font-semibold text-sm">{p.name}</p>
                        {(p as any).brand && <p className="text-xs text-muted-foreground">Brand: {(p as any).brand}</p>}
                        {p.categoryName && <p className="text-xs text-muted-foreground">Category: {p.categoryName}</p>}
                        {p.description && <p className="text-xs text-muted-foreground leading-relaxed">{p.description}</p>}
                        <div className="pt-1 border-t border-border/50 space-y-0.5">
                          <div className="flex justify-between text-xs">
                            <span className="text-muted-foreground">Selling price</span>
                            <span className="font-medium">₦{Number(p.price).toFixed(2)}</span>
                          </div>
                          <div className="flex justify-between text-xs">
                            <span className="text-muted-foreground">Cost price</span>
                            <span>₦{Number(p.costPrice).toFixed(2)}</span>
                          </div>
                          <div className="flex justify-between text-xs">
                            <span className="text-muted-foreground">Stock</span>
                            <span className={p.stock <= p.reorderLevel ? "text-destructive font-semibold" : ""}>
                              {p.stock} {p.unit ?? ""}
                            </span>
                          </div>
                        </div>
                      </TooltipContent>
                    </Tooltip>
                  );
                })}
            </div>
          </TooltipProvider>
        </div>

        {/* Cart */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><ShoppingCart className="w-5 h-5" /> Cart ({cart.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {cart.length === 0 ? (
              <p className="text-center text-muted-foreground py-8 text-sm">Add products to start a sale</p>
            ) : (
              <div className="space-y-3 max-h-[280px] overflow-y-auto">
                {cart.map(item => (
                  <div key={item.productId} className="flex items-center gap-2">
                    <div className="flex-1 min-w-0">
                      <p className="text-base font-medium truncate">{item.productName}</p>
                      <p className="text-sm text-muted-foreground">₦{item.unitPrice.toFixed(2)} each</p>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button variant="outline" size="icon" className="h-7 w-7" onClick={() => updateQty(item.productId, item.quantity - 1)}><Minus className="w-3 h-3" /></Button>
                      <span className="w-7 text-center text-base font-medium">{item.quantity}</span>
                      <Button variant="outline" size="icon" className="h-7 w-7" disabled={item.quantity >= item.stock} onClick={() => updateQty(item.productId, item.quantity + 1)}><Plus className="w-3 h-3" /></Button>
                    </div>
                    <p className="w-20 text-right text-base font-semibold">₦{(item.quantity * item.unitPrice).toFixed(2)}</p>
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => updateQty(item.productId, 0)}><Trash2 className="w-3 h-3" /></Button>
                  </div>
                ))}
              </div>
            )}

            <Separator />

            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Discount (₦)</label>
                  <Input type="number" min="0" step="0.01" value={discount || ""} placeholder="0.00" onChange={e => setDiscount(Number(e.target.value))} className="h-9 text-sm" />
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Tax (₦)</label>
                  <Input type="number" min="0" step="0.01" value={tax || ""} placeholder="0.00" onChange={e => setTax(Number(e.target.value))} className="h-9 text-sm" />
                </div>
              </div>

              {/* Gift Voucher */}
              <div>
                <label className="text-xs font-medium text-muted-foreground flex items-center gap-1"><Ticket className="w-3 h-3" /> Gift Voucher</label>
                {appliedVoucher ? (
                  <div className="flex items-center justify-between mt-1 bg-emerald-50 border border-emerald-200 rounded-md px-3 py-2">
                    <span className="text-xs font-semibold text-emerald-700 font-mono">{appliedVoucher.code}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-emerald-700">-₦{voucherDeduction.toFixed(2)}</span>
                      <button onClick={() => { setAppliedVoucher(null); setVoucherError(""); }} className="text-emerald-600 hover:text-destructive text-xs">✕</button>
                    </div>
                  </div>
                ) : (
                  <div className="flex gap-1 mt-1">
                    <Input
                      placeholder="Enter code"
                      value={voucherCode}
                      onChange={e => { setVoucherCode(e.target.value.toUpperCase()); setVoucherError(""); }}
                      onKeyDown={e => e.key === "Enter" && validateVoucher()}
                      className="h-8 text-sm font-mono uppercase flex-1"
                    />
                    <Button size="sm" variant="outline" className="h-8 px-3 text-xs shrink-0" onClick={validateVoucher} disabled={validatingVoucher || !voucherCode.trim()}>
                      {validatingVoucher ? <Loader2 className="w-3 h-3 animate-spin" /> : "Apply"}
                    </Button>
                  </div>
                )}
                {voucherError && <p className="text-xs text-destructive mt-1">{voucherError}</p>}
              </div>
            </div>

            <div className="space-y-1 text-base">
              <div className="flex justify-between text-muted-foreground"><span>Subtotal</span><span>₦{subtotal.toFixed(2)}</span></div>
              {discount > 0 && <div className="flex justify-between text-muted-foreground"><span>Discount</span><span>-₦{discount.toFixed(2)}</span></div>}
              {tax > 0 && <div className="flex justify-between text-muted-foreground"><span>Tax</span><span>+₦{tax.toFixed(2)}</span></div>}
              {voucherDeduction > 0 && <div className="flex justify-between text-emerald-600 font-medium"><span>Gift Voucher</span><span>-₦{voucherDeduction.toFixed(2)}</span></div>}
              <div className="flex justify-between font-bold text-lg border-t pt-1 mt-1"><span>Total</span><span>₦{total.toFixed(2)}</span></div>
              {isCredit && <div className="flex justify-between text-orange-600 font-medium"><span>Balance owed</span><span>₦{balance.toFixed(2)}</span></div>}
            </div>

            <div className="space-y-2">
              <div>
                <label className="text-sm font-medium text-muted-foreground">Payment Method</label>
                <Select value={paymentMethod} onValueChange={v => { setPaymentMethod(v); setDepositPaid(""); }}>
                  <SelectTrigger className="h-10 text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="cash">Cash</SelectItem>
                    <SelectItem value="card">Card</SelectItem>
                    <SelectItem value="transfer">Bank Transfer</SelectItem>
                    <SelectItem value="credit">Credit (Pay Later)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {isCredit && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-medium text-muted-foreground flex items-center gap-1">
                      <UserCheck className="w-3 h-3" /> Customer <span className="text-destructive">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowQuickAdd(v => !v)}
                      className="flex items-center gap-1 text-sm text-primary hover:underline font-medium"
                    >
                      <UserPlus className="w-3 h-3" /> New
                    </button>
                  </div>
                  {showQuickAdd && (
                    <div className="bg-muted/50 border border-border rounded-lg p-2.5 space-y-2">
                      <Input
                        className="h-7 text-xs"
                        placeholder="Customer name *"
                        value={quickName}
                        onChange={e => setQuickName(e.target.value)}
                        onKeyDown={e => e.key === "Enter" && handleQuickAddCustomer()}
                        autoFocus
                      />
                      <Input
                        className="h-7 text-xs"
                        placeholder="Phone * e.g. 2348012345678"
                        value={quickPhone}
                        onChange={e => setQuickPhone(e.target.value)}
                        onKeyDown={e => e.key === "Enter" && handleQuickAddCustomer()}
                      />
                      <div className="flex gap-1.5">
                        <Button size="sm" className="h-7 text-xs flex-1" onClick={handleQuickAddCustomer} disabled={quickAdding || !quickName.trim() || !quickPhone.trim()}>
                          {quickAdding ? <Loader2 className="w-3 h-3 animate-spin" /> : "Add & Select"}
                        </Button>
                        <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => { setShowQuickAdd(false); setQuickName(""); setQuickPhone(""); }}>
                          Cancel
                        </Button>
                      </div>
                    </div>
                  )}
                  <Select value={customerId} onValueChange={setCustomerId}>
                    <SelectTrigger className="h-10 text-sm"><SelectValue placeholder="Select customer" /></SelectTrigger>
                    <SelectContent className="max-h-[220px] overflow-y-auto">
                      {customers?.map(c => <SelectItem key={c.id} value={String(c.id)}>{c.name}{c.phone ? ` · ${c.phone}` : ""}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {isCredit && (
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Deposit received now (₦)</label>
                  <Input type="number" min="0" max={total} step="0.01" placeholder="0.00" value={depositPaid} onChange={e => setDepositPaid(e.target.value)} className="h-10 text-sm" />
                </div>
              )}

              {!isCredit && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-medium text-muted-foreground">Customer (optional)</label>
                    <button
                      type="button"
                      onClick={() => setShowQuickAdd(v => !v)}
                      className="flex items-center gap-1 text-sm text-primary hover:underline font-medium"
                    >
                      <UserPlus className="w-3 h-3" /> New
                    </button>
                  </div>
                  {showQuickAdd && (
                    <div className="bg-muted/50 border border-border rounded-lg p-2.5 space-y-2">
                      <Input
                        className="h-7 text-xs"
                        placeholder="Customer name *"
                        value={quickName}
                        onChange={e => setQuickName(e.target.value)}
                        onKeyDown={e => e.key === "Enter" && handleQuickAddCustomer()}
                        autoFocus
                      />
                      <Input
                        className="h-7 text-xs"
                        placeholder="Phone * e.g. 2348012345678"
                        value={quickPhone}
                        onChange={e => setQuickPhone(e.target.value)}
                        onKeyDown={e => e.key === "Enter" && handleQuickAddCustomer()}
                      />
                      <div className="flex gap-1.5">
                        <Button size="sm" className="h-7 text-xs flex-1" onClick={handleQuickAddCustomer} disabled={quickAdding || !quickName.trim() || !quickPhone.trim()}>
                          {quickAdding ? <Loader2 className="w-3 h-3 animate-spin" /> : "Add & Select"}
                        </Button>
                        <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => { setShowQuickAdd(false); setQuickName(""); setQuickPhone(""); }}>
                          Cancel
                        </Button>
                      </div>
                    </div>
                  )}
                  <Select value={customerId} onValueChange={setCustomerId}>
                    <SelectTrigger className="h-10 text-sm"><SelectValue placeholder="None" /></SelectTrigger>
                    <SelectContent className="max-h-[220px] overflow-y-auto">
                      <SelectItem value="none">None</SelectItem>
                      {customers?.map(c => <SelectItem key={c.id} value={String(c.id)}>{c.name}{c.phone ? ` · ${c.phone}` : ""}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div>
                <label className="text-sm font-medium text-muted-foreground">Cashier (optional)</label>
                <Select value={staffId} onValueChange={setStaffId}>
                  <SelectTrigger className="h-10 text-sm"><SelectValue placeholder="Select staff" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None</SelectItem>
                    {staff?.filter(s => s.isActive).map(s => <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <Button
              className="w-full h-12 text-base"
              onClick={handleSubmit}
              disabled={cart.length === 0 || submitting || (isCredit && !customerId)}
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              {isCredit ? `Record Credit Sale — ₦${total.toFixed(2)}` : `Complete Sale — ₦${total.toFixed(2)}`}
            </Button>
            {isCredit && !customerId && (
              <p className="text-sm text-center text-muted-foreground">Select a customer to record a credit sale</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
