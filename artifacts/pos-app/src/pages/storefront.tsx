import { useState, useEffect } from "react";
import { useParams } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  ShoppingCart, Plus, Minus, X, MapPin, Instagram, MessageCircle,
  Package, ArrowLeft, CheckCircle2, Loader2, Store, Globe, Clock, Truck, Ban,
} from "lucide-react";
import { formatCurrency } from "@/lib/currency";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
const LOGO = `${import.meta.env.BASE_URL}logo.png`;
const PAYSTACK_KEY = import.meta.env.VITE_PAYSTACK_PUBLIC_KEY || "";

function loadPaystack(): Promise<void> {
  if ((window as any).PaystackPop) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://js.paystack.co/v1/inline.js";
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("Failed to load Paystack"));
    document.head.appendChild(s);
  });
}

interface Product {
  id: number; name: string; description: string | null; price: string;
  imageUrl: string | null; category: string | null; stock: number; isAvailable: boolean;
}
interface StoreData {
  id: number; storeId: number; slug: string; displayName: string; tagline: string | null;
  logoUrl: string | null; whatsapp: string | null; instagram: string | null;
  address: string | null; primaryColor: string; products: Product[];
}
interface CartItem { product: Product; qty: number; }

type CheckoutStep = "cart" | "details" | "success";

export default function Storefront() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;

  const [store, setStore] = useState<StoreData | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [step, setStep] = useState<CheckoutStep>("cart");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [form, setForm] = useState({ customerName: "", customerEmail: "", customerPhone: "", deliveryAddress: "", notes: "" });
  const [placing, setPlacing] = useState(false);
  const [orderError, setOrderError] = useState("");
  const [orderId, setOrderId] = useState<number | null>(null);
  const [discountCode, setDiscountCode] = useState("");
  const [discountResult, setDiscountResult] = useState<{ discountAmount: number; finalTotal: number; discountType: string; value: number } | null>(null);
  const [discountError, setDiscountError] = useState("");
  const [validatingCode, setValidatingCode] = useState(false);
  const [orderTracking, setOrderTracking] = useState<{ status: string; paymentStatus: string; storeName: string; storeWhatsapp: string | null; items: { name: string; quantity: number; total: number }[] } | null>(null);

  useEffect(() => {
    if (!slug) return;
    fetch(`${BASE}/api/ecommerce/store/${slug}`)
      .then(r => { if (r.status === 404) { setNotFound(true); return null; } return r.json(); })
      .then(d => { if (d) setStore(d); })
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  }, [slug]);

  const addToCart = (product: Product) => {
    setCart(prev => {
      const existing = prev.find(i => i.product.id === product.id);
      if (existing) return prev.map(i => i.product.id === product.id ? { ...i, qty: i.qty + 1 } : i);
      return [...prev, { product, qty: 1 }];
    });
  };

  const removeFromCart = (productId: number) => setCart(prev => prev.filter(i => i.product.id !== productId));
  const updateQty = (productId: number, delta: number) => {
    setCart(prev => prev.map(i => i.product.id === productId ? { ...i, qty: Math.max(1, i.qty + delta) } : i).filter(i => i.qty > 0));
  };

  const cartTotal = cart.reduce((s, i) => s + Number(i.product.price) * i.qty, 0);
  const cartCount = cart.reduce((s, i) => s + i.qty, 0);

  const categories = store ? ["All", ...Array.from(new Set(store.products.filter(p => p.category).map(p => p.category!)))] : ["All"];
  const filteredProducts = store ? store.products.filter(p => p.isAvailable && (selectedCategory === "All" || p.category === selectedCategory)) : [];

  const validateDiscountCode = async () => {
    if (!discountCode.trim()) return;
    setValidatingCode(true); setDiscountError(""); setDiscountResult(null);
    try {
      const res = await fetch(`${BASE}/api/ecommerce/store/${slug}/validate-code`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: discountCode.trim(), orderTotal: cartTotal }),
      });
      const data = await res.json();
      if (!res.ok) { setDiscountError(data.error || "Invalid code"); return; }
      setDiscountResult(data);
    } catch { setDiscountError("Could not validate code. Try again."); }
    finally { setValidatingCode(false); }
  };

  const effectiveTotal = discountResult ? discountResult.finalTotal : cartTotal;

  const placeOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setPlacing(true); setOrderError("");
    try {
      // Step 1: create order (pending payment)
      const res = await fetch(`${BASE}/api/ecommerce/store/${slug}/order`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          items: cart.map(i => ({ productId: i.product.id, quantity: i.qty })),
          discountCode: discountResult ? discountCode.trim() : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) { setOrderError(data.error || "Failed to place order"); setPlacing(false); return; }

      const createdOrderId: number = data.orderId;

      // Step 2: if Paystack key is available, collect payment
      if (PAYSTACK_KEY) {
        try {
          await loadPaystack();
          await new Promise<void>((resolve, reject) => {
            const handler = (window as any).PaystackPop.setup({
              key: PAYSTACK_KEY,
              email: form.customerEmail,
              amount: Math.round(effectiveTotal * 100), // kobo
              currency: "NGN",
              ref: `rp-order-${createdOrderId}-${Date.now()}`,
              metadata: { orderId: createdOrderId, storeName: store?.displayName, customerName: form.customerName },
              callback: async (response: { reference: string }) => {
                // Mark order as paid
                await fetch(`${BASE}/api/ecommerce/store/${slug}/order/${createdOrderId}/payment`, {
                  method: "PATCH",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ paystackRef: response.reference, status: "paid" }),
                }).catch(() => {});
                resolve();
              },
              onClose: () => {
                // User closed popup — order exists but unpaid; still show success (merchant contacts them)
                resolve();
              },
            });
            handler.openIframe();
          });
        } catch { /* Paystack failed to load — still show success */ }
      }

      setOrderId(createdOrderId);
      setCart([]);
      setStep("success");

      // Fetch order tracking info to show on success screen
      fetch(`${BASE}/api/ecommerce/order/${createdOrderId}`)
        .then(r => r.ok ? r.json() : null)
        .then(d => { if (d) setOrderTracking(d); })
        .catch(() => {});
    } catch { setOrderError("Network error. Please try again."); }
    finally { setPlacing(false); }
  };

  const primaryColor = store?.primaryColor || "#6366f1";

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-white">
      <Loader2 className="w-8 h-8 animate-spin" style={{ color: primaryColor }} />
    </div>
  );

  if (notFound || !store) return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-white text-center px-4">
      <Store className="w-16 h-16 text-slate-300 mb-4" />
      <h1 className="text-2xl font-bold text-slate-800 mb-2">Store not found</h1>
      <p className="text-slate-500 mb-6">This store doesn't exist or hasn't been published yet.</p>
      <a href="/shop"><Button>Browse Marketplace</Button></a>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-white border-b shadow-sm">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            {store.logoUrl ? (
              <img src={store.logoUrl} alt={store.displayName} className="w-9 h-9 rounded-lg object-cover" />
            ) : (
              <div className="w-9 h-9 rounded-lg flex items-center justify-center text-white font-bold text-sm shrink-0" style={{ background: primaryColor }}>
                {store.displayName[0]}
              </div>
            )}
            <div className="min-w-0">
              <p className="font-bold text-slate-900 truncate">{store.displayName}</p>
              {store.tagline && <p className="text-xs text-slate-500 truncate hidden sm:block">{store.tagline}</p>}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <a href="/shop" className="text-xs text-slate-400 hover:text-slate-600 hidden sm:flex items-center gap-1">
              <Globe className="w-3.5 h-3.5" /> Marketplace
            </a>
            <button
              onClick={() => setCartOpen(true)}
              className="relative flex items-center gap-2 px-3 py-2 rounded-lg text-white text-sm font-medium"
              style={{ background: primaryColor }}
            >
              <ShoppingCart className="w-4 h-4" />
              <span className="hidden sm:inline">Cart</span>
              {cartCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-red-500 text-white rounded-full text-xs flex items-center justify-center font-bold">{cartCount}</span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Hero */}
      <div className="text-white py-10 px-4" style={{ background: `linear-gradient(135deg, ${primaryColor}, ${primaryColor}99)` }}>
        <div className="max-w-5xl mx-auto">
          <h1 className="text-2xl sm:text-3xl font-bold mb-2">{store.displayName}</h1>
          {store.tagline && <p className="text-white/80 text-lg">{store.tagline}</p>}
          <div className="flex flex-wrap gap-4 mt-4 text-sm text-white/70">
            {store.address && <span className="flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5" />{store.address}</span>}
            {store.whatsapp && (
              <a href={`https://wa.me/${store.whatsapp.replace(/\D/g, "")}`} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 hover:text-white transition-colors">
                <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
              </a>
            )}
            {store.instagram && (
              <a href={`https://instagram.com/${store.instagram.replace("@", "")}`} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 hover:text-white transition-colors">
                <Instagram className="w-3.5 h-3.5" /> {store.instagram}
              </a>
            )}
          </div>
        </div>
      </div>

      {/* Category filter */}
      {categories.length > 1 && (
        <div className="bg-white border-b">
          <div className="max-w-5xl mx-auto px-4 py-3 flex gap-2 overflow-x-auto no-scrollbar">
            {categories.map(cat => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`shrink-0 px-4 py-1.5 rounded-full text-sm font-medium transition-all ${selectedCategory === cat ? "text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}
                style={selectedCategory === cat ? { background: primaryColor } : {}}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Products */}
      <main className="max-w-5xl mx-auto px-4 py-8">
        {filteredProducts.length === 0 ? (
          <div className="text-center py-20">
            <Package className="w-12 h-12 mx-auto text-slate-300 mb-3" />
            <p className="text-slate-500 font-medium">No products available right now</p>
            <p className="text-slate-400 text-sm mt-1">Check back soon!</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {filteredProducts.map(product => {
              const inCart = cart.find(i => i.product.id === product.id);
              return (
                <div key={product.id} className="bg-white rounded-2xl border overflow-hidden hover:shadow-md transition-shadow group">
                  <div className="aspect-square bg-slate-100 relative overflow-hidden">
                    {product.imageUrl ? (
                      <img src={product.imageUrl} alt={product.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <Package className="w-10 h-10 text-slate-300" />
                      </div>
                    )}
                    {product.stock === 0 && (
                      <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                        <Badge variant="secondary" className="text-xs">Out of stock</Badge>
                      </div>
                    )}
                  </div>
                  <div className="p-3">
                    <p className="font-medium text-sm leading-tight mb-0.5 line-clamp-2">{product.name}</p>
                    {product.category && <p className="text-xs text-slate-400 mb-2">{product.category}</p>}
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-bold text-sm" style={{ color: primaryColor }}>{formatCurrency(Number(product.price))}</p>
                      {product.stock > 0 && (
                        inCart ? (
                          <div className="flex items-center gap-1">
                            <button onClick={() => updateQty(product.id, -1)} className="w-6 h-6 rounded-full flex items-center justify-center text-white text-xs" style={{ background: primaryColor }}><Minus className="w-3 h-3" /></button>
                            <span className="text-xs font-bold w-4 text-center">{inCart.qty}</span>
                            <button onClick={() => updateQty(product.id, 1)} className="w-6 h-6 rounded-full flex items-center justify-center text-white text-xs" style={{ background: primaryColor }}><Plus className="w-3 h-3" /></button>
                          </div>
                        ) : (
                          <button onClick={() => addToCart(product)} className="w-7 h-7 rounded-full flex items-center justify-center text-white shrink-0" style={{ background: primaryColor }}>
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        )
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t bg-white py-6 px-4 text-center">
        <a href="/" className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-slate-600">
          <img src={LOGO} alt="RetailPulse" className="w-5 h-5 rounded" />
          Powered by RetailPulse
        </a>
      </footer>

      {/* Cart Drawer */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div className="flex-1 bg-black/40" onClick={() => setCartOpen(false)} />
          <div className="w-full max-w-sm bg-white flex flex-col h-full shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b">
              <h2 className="font-bold text-lg flex items-center gap-2"><ShoppingCart className="w-5 h-5" /> Your Cart</h2>
              <button onClick={() => setCartOpen(false)} className="text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
            </div>

            {step === "success" ? (
              <div className="flex-1 overflow-y-auto px-6 py-6">
                <div className="flex flex-col items-center text-center mb-6">
                  <CheckCircle2 className="w-14 h-14 text-emerald-500 mb-3" />
                  <h3 className="text-xl font-bold mb-1">Order Placed!</h3>
                  <p className="text-slate-500 text-sm">Order <strong>#{orderId}</strong> has been received.</p>
                  <p className="text-slate-400 text-xs mt-1">A confirmation email has been sent to you.</p>
                </div>

                {orderTracking && (
                  <div className="mb-5 rounded-xl border overflow-hidden">
                    <div className="bg-slate-50 px-4 py-2.5 border-b flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-600 uppercase tracking-wide">Order Status</span>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                        orderTracking.status === "delivered" ? "bg-emerald-100 text-emerald-700" :
                        orderTracking.status === "cancelled" ? "bg-red-100 text-red-700" :
                        orderTracking.status === "shipped" ? "bg-purple-100 text-purple-700" :
                        orderTracking.status === "confirmed" ? "bg-blue-100 text-blue-700" :
                        "bg-yellow-100 text-yellow-700"
                      }`}>
                        {orderTracking.status === "pending" && <Clock className="w-3 h-3 inline mr-1" />}
                        {orderTracking.status === "shipped" && <Truck className="w-3 h-3 inline mr-1" />}
                        {orderTracking.status === "cancelled" && <Ban className="w-3 h-3 inline mr-1" />}
                        {orderTracking.status.charAt(0).toUpperCase() + orderTracking.status.slice(1)}
                      </span>
                    </div>
                    <div className="px-4 py-3 space-y-1.5 text-sm">
                      {orderTracking.items.map((item, i) => (
                        <div key={i} className="flex justify-between text-slate-600">
                          <span>{item.name} × {item.quantity}</span>
                          <span className="font-medium">{formatCurrency(item.total)}</span>
                        </div>
                      ))}
                      <div className="border-t pt-1.5 flex justify-between font-bold">
                        <span>Total</span>
                        <span style={{ color: primaryColor }}>{formatCurrency(orderTracking.items.reduce((s, i) => s + i.total, 0))}</span>
                      </div>
                    </div>
                    <div className={`px-4 py-2.5 text-xs border-t ${orderTracking.paymentStatus === "paid" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
                      Payment: <strong className="capitalize">{orderTracking.paymentStatus}</strong>
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  {store.whatsapp && (
                    <a href={`https://wa.me/${store.whatsapp.replace(/\D/g, "")}?text=Hi, I just placed order %23${orderId} on your store!`} target="_blank" rel="noreferrer" className="block">
                      <Button variant="outline" className="w-full gap-2"><MessageCircle className="w-4 h-4" /> Message Seller on WhatsApp</Button>
                    </a>
                  )}
                  <Button onClick={() => { setCartOpen(false); setStep("cart"); setOrderTracking(null); }} className="w-full text-white" style={{ background: primaryColor }}>Continue Shopping</Button>
                </div>
              </div>
            ) : step === "details" ? (
              <div className="flex-1 overflow-y-auto">
                <form onSubmit={placeOrder} className="p-5 space-y-4">
                  <button type="button" onClick={() => setStep("cart")} className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800 mb-2">
                    <ArrowLeft className="w-4 h-4" /> Back to cart
                  </button>

                  <div className="bg-muted/50 rounded-xl p-3 text-sm space-y-1">
                    {cart.map(i => (
                      <div key={i.product.id} className="flex justify-between">
                        <span className="text-slate-600">{i.product.name} × {i.qty}</span>
                        <span className="font-medium">{formatCurrency(Number(i.product.price) * i.qty)}</span>
                      </div>
                    ))}
                    {discountResult && (
                      <div className="flex justify-between text-emerald-600 font-medium">
                        <span>Discount ({discountResult.discountType === "percentage" ? `${discountResult.value}%` : "fixed"})</span>
                        <span>-{formatCurrency(discountResult.discountAmount)}</span>
                      </div>
                    )}
                    <div className="border-t pt-1 flex justify-between font-bold mt-1">
                      <span>Total</span><span>{formatCurrency(effectiveTotal)}</span>
                    </div>
                  </div>

                  {/* Discount Code */}
                  <div>
                    <label className="text-sm font-medium block mb-1.5">Discount Code</label>
                    <div className="flex gap-2">
                      <Input
                        placeholder="Enter code (e.g. SAVE10)"
                        value={discountCode}
                        onChange={e => { setDiscountCode(e.target.value.toUpperCase()); setDiscountResult(null); setDiscountError(""); }}
                        className="uppercase"
                        disabled={!!discountResult}
                      />
                      {discountResult ? (
                        <button type="button" onClick={() => { setDiscountResult(null); setDiscountCode(""); setDiscountError(""); }} className="text-xs px-3 py-2 border rounded-md text-slate-500 hover:bg-slate-50 shrink-0">Remove</button>
                      ) : (
                        <button type="button" onClick={validateDiscountCode} disabled={validatingCode || !discountCode.trim()} className="text-xs px-3 py-2 rounded-md text-white shrink-0 disabled:opacity-50" style={{ background: primaryColor }}>
                          {validatingCode ? "..." : "Apply"}
                        </button>
                      )}
                    </div>
                    {discountError && <p className="text-xs text-destructive mt-1">{discountError}</p>}
                    {discountResult && <p className="text-xs text-emerald-600 mt-1">✓ Code applied — {formatCurrency(discountResult.discountAmount)} saved!</p>}
                  </div>

                  <div>
                    <label className="text-sm font-medium block mb-1.5">Your Name *</label>
                    <Input placeholder="Amaka Obi" value={form.customerName} onChange={e => setForm(p => ({ ...p, customerName: e.target.value }))} required />
                  </div>
                  <div>
                    <label className="text-sm font-medium block mb-1.5">Email Address *</label>
                    <Input type="email" placeholder="amaka@gmail.com" value={form.customerEmail} onChange={e => setForm(p => ({ ...p, customerEmail: e.target.value }))} required />
                  </div>
                  <div>
                    <label className="text-sm font-medium block mb-1.5">Phone Number</label>
                    <Input placeholder="08012345678" value={form.customerPhone} onChange={e => setForm(p => ({ ...p, customerPhone: e.target.value }))} />
                  </div>
                  <div>
                    <label className="text-sm font-medium block mb-1.5">Delivery Address</label>
                    <Input placeholder="12 Market Road, Lagos Island" value={form.deliveryAddress} onChange={e => setForm(p => ({ ...p, deliveryAddress: e.target.value }))} />
                  </div>
                  <div>
                    <label className="text-sm font-medium block mb-1.5">Notes <span className="text-muted-foreground font-normal">(optional)</span></label>
                    <textarea className="w-full border border-input rounded-md px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-ring" rows={2} placeholder="Any special requests..." value={form.notes} onChange={e => setForm(p => ({ ...p, notes: e.target.value }))} />
                  </div>

                  {orderError && <p className="text-sm text-destructive bg-destructive/10 px-3 py-2 rounded-lg">{orderError}</p>}

                  <Button type="submit" className="w-full text-white gap-2" style={{ background: primaryColor }} disabled={placing}>
                    {placing ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                    Place Order — {formatCurrency(effectiveTotal)}
                  </Button>
                  <p className="text-xs text-center text-slate-400">The seller will contact you to confirm payment and delivery.</p>
                </form>
              </div>
            ) : (
              <div className="flex-1 flex flex-col">
                <div className="flex-1 overflow-y-auto p-5 space-y-3">
                  {cart.length === 0 ? (
                    <div className="text-center py-12">
                      <ShoppingCart className="w-10 h-10 mx-auto text-slate-300 mb-3" />
                      <p className="text-slate-400">Your cart is empty</p>
                      <button onClick={() => setCartOpen(false)} className="mt-3 text-sm underline" style={{ color: primaryColor }}>Browse products</button>
                    </div>
                  ) : cart.map(item => (
                    <div key={item.product.id} className="flex items-center gap-3 border rounded-xl p-3">
                      {item.product.imageUrl ? (
                        <img src={item.product.imageUrl} alt={item.product.name} className="w-12 h-12 rounded-lg object-cover" />
                      ) : (
                        <div className="w-12 h-12 rounded-lg bg-muted flex items-center justify-center"><Package className="w-5 h-5 text-muted-foreground" /></div>
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm line-clamp-1">{item.product.name}</p>
                        <p className="text-sm" style={{ color: primaryColor }}>{formatCurrency(Number(item.product.price))}</p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button onClick={() => updateQty(item.product.id, -1)} className="w-7 h-7 rounded-full flex items-center justify-center text-white text-xs" style={{ background: primaryColor }}><Minus className="w-3 h-3" /></button>
                        <span className="w-5 text-center text-sm font-bold">{item.qty}</span>
                        <button onClick={() => updateQty(item.product.id, 1)} className="w-7 h-7 rounded-full flex items-center justify-center text-white text-xs" style={{ background: primaryColor }}><Plus className="w-3 h-3" /></button>
                        <button onClick={() => removeFromCart(item.product.id)} className="w-7 h-7 rounded-full flex items-center justify-center text-slate-400 hover:bg-red-50 hover:text-red-500 ml-1"><X className="w-3 h-3" /></button>
                      </div>
                    </div>
                  ))}
                </div>

                {cart.length > 0 && (
                  <div className="border-t p-5 space-y-3">
                    <div className="flex justify-between font-bold">
                      <span>Total</span><span>{formatCurrency(cartTotal)}</span>
                    </div>
                    <Button onClick={() => { setStep("details"); setDiscountResult(null); setDiscountCode(""); setDiscountError(""); }} className="w-full text-white" style={{ background: primaryColor }}>
                      Checkout — {formatCurrency(cartTotal)}
                    </Button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
