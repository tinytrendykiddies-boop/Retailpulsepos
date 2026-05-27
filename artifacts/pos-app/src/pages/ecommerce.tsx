import { useState, useEffect } from "react";
import { useAuth } from "@/context/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Store, Package, ShoppingBag, Globe, Eye, EyeOff, Plus, Pencil, Trash2,
  Loader2, Check, ExternalLink, Copy, TrendingUp, Clock, CheckCircle2, Truck,
  XCircle, AlertCircle, ChevronRight, BarChart3, DollarSign, ShoppingCart, Tag, ToggleLeft, ToggleRight,
} from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatCurrency } from "@/lib/currency";
import { format } from "date-fns";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

interface OnlineStore {
  id: number; storeId: number; slug: string; displayName: string; tagline: string | null;
  logoUrl: string | null; whatsapp: string | null; instagram: string | null;
  address: string | null; isPublished: boolean; primaryColor: string; createdAt: string;
}
interface OnlineProduct {
  id: number; storeId: number; name: string; description: string | null; price: string;
  imageUrl: string | null; category: string | null; stock: number; isAvailable: boolean; createdAt: string;
}
interface OrderItem { id: number; name: string; price: string; quantity: number; }
interface OnlineOrder {
  id: number; customerName: string; customerEmail: string; customerPhone: string | null;
  deliveryAddress: string | null; total: string; status: string; paymentStatus: string;
  notes: string | null; createdAt: string; items: OrderItem[];
}

const STATUS_COLORS: Record<string, string> = {
  pending: "bg-yellow-100 text-yellow-700",
  confirmed: "bg-blue-100 text-blue-700",
  processing: "bg-indigo-100 text-indigo-700",
  shipped: "bg-purple-100 text-purple-700",
  delivered: "bg-emerald-100 text-emerald-700",
  cancelled: "bg-red-100 text-red-700",
};

const ORDER_STATUSES = ["pending", "confirmed", "processing", "shipped", "delivered", "cancelled"];

function StoreSetupTab({ onSaved }: { onSaved: () => void }) {
  const [store, setStore] = useState<OnlineStore | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    displayName: "", slug: "", tagline: "", whatsapp: "", instagram: "", address: "", primaryColor: "#6366f1",
  });

  const fetch_ = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${BASE}/api/ecommerce/my-store`, { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        if (data) {
          setStore(data);
          setForm({
            displayName: data.displayName || "", slug: data.slug || "", tagline: data.tagline || "",
            whatsapp: data.whatsapp || "", instagram: data.instagram || "",
            address: data.address || "", primaryColor: data.primaryColor || "#6366f1",
          });
        }
      }
    } finally { setLoading(false); }
  };

  useEffect(() => { fetch_(); }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true); setError("");
    try {
      const res = await fetch(`${BASE}/api/ecommerce/my-store`, {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error || "Failed to save"); return; }
      setStore(data); onSaved();
    } catch { setError("Network error"); }
    finally { setSaving(false); }
  };

  const togglePublish = async () => {
    if (!store) return;
    setPublishing(true);
    try {
      const res = await fetch(`${BASE}/api/ecommerce/my-store/publish`, {
        method: "PATCH", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPublished: !store.isPublished }),
      });
      if (res.ok) { const data = await res.json(); setStore(data); onSaved(); }
    } finally { setPublishing(false); }
  };

  const storeUrl = `https://retailpulsepos.com/shop/${form.slug}`;

  const copyUrl = () => {
    navigator.clipboard.writeText(storeUrl).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); });
  };

  if (loading) return <div className="flex items-center justify-center py-20"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>;

  return (
    <div className="space-y-6 max-w-2xl">
      {store && (
        <div className="flex items-center gap-3 p-4 bg-muted/50 rounded-xl border">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <Globe className="w-4 h-4 text-muted-foreground" />
              <span className="text-sm font-mono text-muted-foreground truncate">{storeUrl}</span>
            </div>
            <div className="flex items-center gap-2">
              <Badge className={store.isPublished ? "bg-emerald-100 text-emerald-700 border-emerald-200" : "bg-slate-100 text-slate-600"}>
                {store.isPublished ? "🟢 Published" : "⚫ Unpublished"}
              </Badge>
            </div>
          </div>
          <div className="flex gap-2 shrink-0">
            <Button size="sm" variant="outline" className="gap-1.5 h-8" onClick={copyUrl}>
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? "Copied!" : "Copy Link"}
            </Button>
            <a href={`/shop/${form.slug}`} target="_blank" rel="noreferrer">
              <Button size="sm" variant="outline" className="gap-1.5 h-8">
                <ExternalLink className="w-3.5 h-3.5" /> Preview
              </Button>
            </a>
            <Button
              size="sm"
              className={`gap-1.5 h-8 ${store.isPublished ? "bg-slate-700 hover:bg-slate-800" : "bg-emerald-600 hover:bg-emerald-700"}`}
              onClick={togglePublish}
              disabled={publishing}
            >
              {publishing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : store.isPublished ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              {store.isPublished ? "Unpublish" : "Go Live"}
            </Button>
          </div>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-4">
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="text-sm font-medium block mb-1.5">Store Display Name</label>
            <Input placeholder="TinyTrendy Kids Store" value={form.displayName} onChange={e => setForm(p => ({ ...p, displayName: e.target.value }))} required />
          </div>
          <div>
            <label className="text-sm font-medium block mb-1.5">Store URL Slug</label>
            <div className="flex items-center">
              <span className="text-sm text-muted-foreground bg-muted px-3 py-2 rounded-l-md border border-r-0 border-input whitespace-nowrap">/shop/</span>
              <Input
                placeholder="tinytrendy-kids"
                value={form.slug}
                onChange={e => setForm(p => ({ ...p, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-") }))}
                className="rounded-l-none"
                required
              />
            </div>
          </div>
        </div>

        <div>
          <label className="text-sm font-medium block mb-1.5">Tagline <span className="text-muted-foreground font-normal">(optional)</span></label>
          <Input placeholder="Quality children's fashion, delivered to your door" value={form.tagline} onChange={e => setForm(p => ({ ...p, tagline: e.target.value }))} />
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="text-sm font-medium block mb-1.5">WhatsApp Number <span className="text-muted-foreground font-normal">(optional)</span></label>
            <Input placeholder="08012345678" value={form.whatsapp} onChange={e => setForm(p => ({ ...p, whatsapp: e.target.value }))} />
          </div>
          <div>
            <label className="text-sm font-medium block mb-1.5">Instagram Handle <span className="text-muted-foreground font-normal">(optional)</span></label>
            <Input placeholder="@tinytrendykids" value={form.instagram} onChange={e => setForm(p => ({ ...p, instagram: e.target.value }))} />
          </div>
        </div>

        <div>
          <label className="text-sm font-medium block mb-1.5">Business Address <span className="text-muted-foreground font-normal">(optional)</span></label>
          <Input placeholder="12 Market Road, Lagos Island, Lagos" value={form.address} onChange={e => setForm(p => ({ ...p, address: e.target.value }))} />
        </div>

        <div>
          <label className="text-sm font-medium block mb-1.5">Brand Colour</label>
          <div className="flex items-center gap-3">
            <input type="color" value={form.primaryColor} onChange={e => setForm(p => ({ ...p, primaryColor: e.target.value }))} className="h-10 w-14 rounded cursor-pointer border border-input" />
            <span className="text-sm text-muted-foreground font-mono">{form.primaryColor}</span>
          </div>
        </div>

        {error && <p className="text-sm text-destructive bg-destructive/10 px-3 py-2 rounded-lg">{error}</p>}

        <Button type="submit" disabled={saving} className="gap-2">
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
          {store ? "Save Changes" : "Create My Online Store"}
        </Button>
      </form>
    </div>
  );
}

function ProductsTab() {
  const [products, setProducts] = useState<OnlineProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<OnlineProduct | null>(null);
  const [deleting, setDeleting] = useState<number | null>(null);
  const [form, setForm] = useState({ name: "", description: "", price: "", imageUrl: "", category: "", stock: "0" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [uploadingImage, setUploadingImage] = useState(false);
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  const fetchProducts = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${BASE}/api/ecommerce/my-products`, { credentials: "include" });
      if (res.ok) setProducts(await res.json());
    } finally { setLoading(false); }
  };

  useEffect(() => { fetchProducts(); }, []);

  const openAdd = () => { setEditing(null); setForm({ name: "", description: "", price: "", imageUrl: "", category: "", stock: "0" }); setError(""); setImagePreview(null); setShowModal(true); };
  const openEdit = (p: OnlineProduct) => { setEditing(p); setForm({ name: p.name, description: p.description || "", price: p.price, imageUrl: p.imageUrl || "", category: p.category || "", stock: String(p.stock) }); setError(""); setImagePreview(p.imageUrl || null); setShowModal(true); };

  const handleImageUpload = async (file: File) => {
    setUploadingImage(true);
    try {
      const urlRes = await fetch(`${BASE}/api/storage/uploads/request-url`, {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: file.name, size: file.size, contentType: file.type }),
      });
      if (!urlRes.ok) { setError("Failed to get upload URL"); return; }
      const { uploadURL, objectPath } = await urlRes.json();
      const uploadRes = await fetch(uploadURL, { method: "PUT", body: file, headers: { "Content-Type": file.type } });
      if (!uploadRes.ok) { setError("Failed to upload image"); return; }
      const publicUrl = `${BASE}/api/storage/objects${objectPath}`;
      setForm(p => ({ ...p, imageUrl: publicUrl }));
      setImagePreview(URL.createObjectURL(file));
    } catch { setError("Image upload failed. Try again."); }
    finally { setUploadingImage(false); }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault(); setSaving(true); setError("");
    try {
      const url = editing ? `${BASE}/api/ecommerce/my-products/${editing.id}` : `${BASE}/api/ecommerce/my-products`;
      const res = await fetch(url, {
        method: editing ? "PATCH" : "POST", credentials: "include",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error || "Failed to save"); return; }
      setShowModal(false); fetchProducts();
    } catch { setError("Network error"); }
    finally { setSaving(false); }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Remove this product from your online store?")) return;
    setDeleting(id);
    try {
      await fetch(`${BASE}/api/ecommerce/my-products/${id}`, { method: "DELETE", credentials: "include" });
      fetchProducts();
    } finally { setDeleting(null); }
  };

  const toggleAvailable = async (p: OnlineProduct) => {
    await fetch(`${BASE}/api/ecommerce/my-products/${p.id}`, {
      method: "PATCH", credentials: "include",
      headers: { "Content-Type": "application/json" }, body: JSON.stringify({ isAvailable: !p.isAvailable }),
    });
    fetchProducts();
  };

  if (loading) return <div className="flex items-center justify-center py-20"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{products.length} product{products.length !== 1 ? "s" : ""} in your online store</p>
        <Button size="sm" className="gap-1.5" onClick={openAdd}><Plus className="w-4 h-4" /> Add Product</Button>
      </div>

      {products.length === 0 ? (
        <div className="text-center py-16 border border-dashed rounded-xl">
          <Package className="w-10 h-10 mx-auto text-muted-foreground mb-3" />
          <p className="font-medium text-muted-foreground">No products yet</p>
          <p className="text-sm text-muted-foreground mt-1">Add products to display them in your online store</p>
          <Button size="sm" className="mt-4 gap-1.5" onClick={openAdd}><Plus className="w-4 h-4" /> Add First Product</Button>
        </div>
      ) : (
        <div className="border rounded-xl overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Product</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Price</TableHead>
                <TableHead>Stock</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-[100px]">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {products.map(p => (
                <TableRow key={p.id}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      {p.imageUrl ? (
                        <img src={p.imageUrl} alt={p.name} className="w-9 h-9 rounded-lg object-cover border" />
                      ) : (
                        <div className="w-9 h-9 rounded-lg bg-muted flex items-center justify-center"><Package className="w-4 h-4 text-muted-foreground" /></div>
                      )}
                      <div>
                        <p className="font-medium text-sm">{p.name}</p>
                        {p.description && <p className="text-xs text-muted-foreground line-clamp-1">{p.description}</p>}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">{p.category || "—"}</TableCell>
                  <TableCell className="font-medium">{formatCurrency(Number(p.price))}</TableCell>
                  <TableCell className={p.stock === 0 ? "text-destructive font-medium" : ""}>{p.stock}</TableCell>
                  <TableCell>
                    <button onClick={() => toggleAvailable(p)} className={`text-xs px-2 py-1 rounded-full font-medium transition-colors ${p.isAvailable ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
                      {p.isAvailable ? "Available" : "Hidden"}
                    </button>
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-1">
                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(p)}><Pencil className="w-3.5 h-3.5" /></Button>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive" onClick={() => handleDelete(p.id)} disabled={deleting === p.id}>
                        {deleting === p.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Dialog open={showModal} onOpenChange={setShowModal}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Product" : "Add Product"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div>
              <label className="text-sm font-medium block mb-1.5">Product Name</label>
              <Input placeholder="Yellow Ankara Dress" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} required />
            </div>
            <div>
              <label className="text-sm font-medium block mb-1.5">Description <span className="text-muted-foreground font-normal">(optional)</span></label>
              <textarea className="w-full border border-input rounded-md px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-ring" rows={2} placeholder="Beautiful handmade dress, sizes 2–12 years..." value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-sm font-medium block mb-1.5">Price (₦)</label>
                <Input type="number" min="0" step="0.01" placeholder="5500" value={form.price} onChange={e => setForm(p => ({ ...p, price: e.target.value }))} required />
              </div>
              <div>
                <label className="text-sm font-medium block mb-1.5">Stock</label>
                <Input type="number" min="0" placeholder="10" value={form.stock} onChange={e => setForm(p => ({ ...p, stock: e.target.value }))} />
              </div>
            </div>
            <div>
              <label className="text-sm font-medium block mb-1.5">Category <span className="text-muted-foreground font-normal">(optional)</span></label>
              <Input placeholder="Dresses, Tops, Shoes..." value={form.category} onChange={e => setForm(p => ({ ...p, category: e.target.value }))} />
            </div>
            <div>
              <label className="text-sm font-medium block mb-1.5">Product Image <span className="text-muted-foreground font-normal">(optional)</span></label>
              <div className="flex items-center gap-3">
                {imagePreview ? (
                  <div className="relative shrink-0">
                    <img src={imagePreview} alt="preview" className="w-16 h-16 rounded-lg object-cover border" />
                    <button
                      type="button"
                      onClick={() => { setImagePreview(null); setForm(p => ({ ...p, imageUrl: "" })); }}
                      className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-destructive text-white rounded-full flex items-center justify-center text-xs"
                    >×</button>
                  </div>
                ) : (
                  <div className="w-16 h-16 rounded-lg bg-muted border-2 border-dashed flex items-center justify-center shrink-0">
                    <Package className="w-6 h-6 text-muted-foreground" />
                  </div>
                )}
                <div className="flex-1">
                  <label className={`flex items-center justify-center gap-2 px-3 py-2 border rounded-md text-sm cursor-pointer transition-colors ${uploadingImage ? "opacity-50 pointer-events-none" : "hover:bg-muted"}`}>
                    {uploadingImage ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                    {uploadingImage ? "Uploading..." : imagePreview ? "Change Image" : "Upload Image"}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={e => { const f = e.target.files?.[0]; if (f) handleImageUpload(f); e.target.value = ""; }}
                      disabled={uploadingImage}
                    />
                  </label>
                  <p className="text-xs text-muted-foreground mt-1">JPG, PNG or WebP, max 5MB</p>
                </div>
              </div>
            </div>
            {error && <p className="text-sm text-destructive bg-destructive/10 px-3 py-2 rounded-lg">{error}</p>}
            <div className="flex gap-2 pt-1">
              <Button type="button" variant="outline" className="flex-1" onClick={() => setShowModal(false)}>Cancel</Button>
              <Button type="submit" className="flex-1" disabled={saving}>
                {saving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                {editing ? "Save Changes" : "Add Product"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function OrdersTab() {
  const [orders, setOrders] = useState<OnlineOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState<OnlineOrder | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState<number | null>(null);

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${BASE}/api/ecommerce/my-orders`, { credentials: "include" });
      if (res.ok) setOrders(await res.json());
    } finally { setLoading(false); }
  };

  useEffect(() => { fetchOrders(); }, []);

  const updateStatus = async (orderId: number, status: string) => {
    setUpdatingStatus(orderId);
    try {
      const res = await fetch(`${BASE}/api/ecommerce/my-orders/${orderId}`, {
        method: "PATCH", credentials: "include",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }),
      });
      if (res.ok) {
        const updated = await res.json();
        setOrders(prev => prev.map(o => o.id === orderId ? { ...o, ...updated } : o));
        if (selectedOrder?.id === orderId) setSelectedOrder(o => o ? { ...o, status } : o);
      }
    } finally { setUpdatingStatus(null); }
  };

  const pendingCount = orders.filter(o => o.status === "pending").length;
  const totalRevenue = orders.filter(o => o.paymentStatus === "paid").reduce((s, o) => s + Number(o.total), 0);

  if (loading) return <div className="flex items-center justify-center py-20"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-card border rounded-xl p-4 text-center">
          <div className="text-2xl font-bold">{orders.length}</div>
          <div className="text-xs text-muted-foreground mt-0.5">Total Orders</div>
        </div>
        <div className="bg-amber-50 border border-amber-100 rounded-xl p-4 text-center">
          <div className="text-2xl font-bold text-amber-700">{pendingCount}</div>
          <div className="text-xs text-amber-600 mt-0.5">Pending</div>
        </div>
        <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-4 text-center">
          <div className="text-2xl font-bold text-emerald-700">{formatCurrency(totalRevenue)}</div>
          <div className="text-xs text-emerald-600 mt-0.5">Paid Revenue</div>
        </div>
      </div>

      {orders.length === 0 ? (
        <div className="text-center py-16 border border-dashed rounded-xl">
          <ShoppingBag className="w-10 h-10 mx-auto text-muted-foreground mb-3" />
          <p className="font-medium text-muted-foreground">No orders yet</p>
          <p className="text-sm text-muted-foreground mt-1">Share your store link to start receiving orders</p>
        </div>
      ) : (
        <div className="border rounded-xl overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Order</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Total</TableHead>
                <TableHead>Payment</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Date</TableHead>
                <TableHead className="w-[60px]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {orders.map(o => (
                <TableRow key={o.id} className="cursor-pointer hover:bg-muted/50" onClick={() => setSelectedOrder(o)}>
                  <TableCell className="font-mono text-xs">#{o.id}</TableCell>
                  <TableCell>
                    <div>
                      <p className="font-medium text-sm">{o.customerName}</p>
                      <p className="text-xs text-muted-foreground">{o.customerEmail}</p>
                    </div>
                  </TableCell>
                  <TableCell className="font-medium">{formatCurrency(Number(o.total))}</TableCell>
                  <TableCell>
                    <Badge variant={o.paymentStatus === "paid" ? "default" : "secondary"} className="text-xs capitalize">{o.paymentStatus}</Badge>
                  </TableCell>
                  <TableCell>
                    <span className={`text-xs px-2 py-1 rounded-full font-medium capitalize ${STATUS_COLORS[o.status] || "bg-slate-100 text-slate-600"}`}>{o.status}</span>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">{format(new Date(o.createdAt), "MMM d, h:mm a")}</TableCell>
                  <TableCell><ChevronRight className="w-4 h-4 text-muted-foreground" /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Dialog open={!!selectedOrder} onOpenChange={o => { if (!o) setSelectedOrder(null); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Order #{selectedOrder?.id}</DialogTitle>
          </DialogHeader>
          {selectedOrder && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="bg-muted/50 rounded-lg p-3">
                  <p className="text-xs text-muted-foreground mb-1">Customer</p>
                  <p className="font-medium">{selectedOrder.customerName}</p>
                  <p className="text-muted-foreground">{selectedOrder.customerEmail}</p>
                  {selectedOrder.customerPhone && <p className="text-muted-foreground">{selectedOrder.customerPhone}</p>}
                </div>
                <div className="bg-muted/50 rounded-lg p-3">
                  <p className="text-xs text-muted-foreground mb-1">Delivery Address</p>
                  <p>{selectedOrder.deliveryAddress || "—"}</p>
                </div>
              </div>

              <div>
                <p className="text-sm font-medium mb-2">Items</p>
                <div className="space-y-2">
                  {selectedOrder.items.map(item => (
                    <div key={item.id} className="flex items-center justify-between text-sm border-b pb-2 last:border-0">
                      <div>
                        <p className="font-medium">{item.name}</p>
                        <p className="text-muted-foreground text-xs">× {item.quantity}</p>
                      </div>
                      <p className="font-medium">{formatCurrency(Number(item.price) * item.quantity)}</p>
                    </div>
                  ))}
                </div>
                <div className="flex justify-between font-semibold text-sm pt-2 mt-1 border-t">
                  <span>Total</span><span>{formatCurrency(Number(selectedOrder.total))}</span>
                </div>
              </div>

              {selectedOrder.notes && (
                <div className="bg-amber-50 border border-amber-100 rounded-lg p-3 text-sm">
                  <p className="text-xs font-medium text-amber-700 mb-1">Customer Note</p>
                  <p className="text-amber-900">{selectedOrder.notes}</p>
                </div>
              )}

              <div>
                <p className="text-sm font-medium mb-2">Update Status</p>
                <div className="flex flex-wrap gap-2">
                  {ORDER_STATUSES.map(s => (
                    <button
                      key={s}
                      onClick={() => updateStatus(selectedOrder.id, s)}
                      disabled={updatingStatus === selectedOrder.id}
                      className={`text-xs px-3 py-1.5 rounded-full font-medium capitalize border transition-all ${selectedOrder.status === s ? (STATUS_COLORS[s] || "") + " ring-2 ring-offset-1 ring-current" : "bg-background hover:bg-muted"}`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function EcommercePage() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin" || user?.role === "superadmin";
  const [hasStore, setHasStore] = useState<boolean | null>(null);

  useEffect(() => {
    fetch(`${BASE}/api/ecommerce/my-store`, { credentials: "include" })
      .then(r => r.json()).then(d => setHasStore(!!d)).catch(() => setHasStore(false));
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <Store className="w-7 h-7 text-indigo-600" /> My Online Store
          </h1>
          <p className="text-muted-foreground mt-1">Manage your storefront, products, and online orders.</p>
        </div>
        <a href="/shop" target="_blank" rel="noreferrer">
          <Button variant="outline" size="sm" className="gap-1.5">
            <Globe className="w-4 h-4" /> View Marketplace
          </Button>
        </a>
      </div>

      {!isAdmin && (
        <div className="bg-amber-50 border border-amber-200 text-amber-800 text-sm rounded-xl px-4 py-3 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          Only admins can manage the online store. Contact your store admin to make changes.
        </div>
      )}

      <Tabs defaultValue={hasStore === false ? "setup" : "analytics"} className="space-y-4">
        <TabsList className="flex-wrap">
          <TabsTrigger value="analytics" className="gap-1.5"><BarChart3 className="w-3.5 h-3.5" />Analytics</TabsTrigger>
          <TabsTrigger value="setup" className="gap-1.5"><Globe className="w-3.5 h-3.5" />Store Setup</TabsTrigger>
          <TabsTrigger value="products" className="gap-1.5"><Package className="w-3.5 h-3.5" />Products</TabsTrigger>
          <TabsTrigger value="orders" className="gap-1.5"><ShoppingBag className="w-3.5 h-3.5" />Orders</TabsTrigger>
          <TabsTrigger value="discounts" className="gap-1.5"><Tag className="w-3.5 h-3.5" />Discount Codes</TabsTrigger>
        </TabsList>

        <TabsContent value="analytics">
          <AnalyticsTab />
        </TabsContent>
        <TabsContent value="setup">
          <StoreSetupTab onSaved={() => setHasStore(true)} />
        </TabsContent>
        <TabsContent value="products">
          <ProductsTab />
        </TabsContent>
        <TabsContent value="orders">
          <OrdersTab />
        </TabsContent>
        <TabsContent value="discounts">
          <DiscountCodesTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}

// ─── Discount Codes Tab ───────────────────────────────────────────────────────
interface DiscountCode {
  id: number; code: string; discountType: string; value: number;
  minOrderAmount: number | null; maxUses: number | null; usedCount: number;
  expiresAt: string | null; isActive: boolean; createdAt: string;
}

function DiscountCodesTab() {
  const [codes, setCodes] = useState<DiscountCode[]>([]);
  const [loading, setLoading] = useState(true);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [createError, setCreateError] = useState("");
  const [form, setForm] = useState({ code: "", discountType: "percentage", value: "", minOrderAmount: "", maxUses: "", expiresAt: "" });

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${BASE}/api/ecommerce/discount-codes`, { credentials: "include" });
      setCodes(await res.json());
    } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault(); setCreateError(""); setSaving(true);
    try {
      const res = await fetch(`${BASE}/api/ecommerce/discount-codes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          code: form.code,
          discountType: form.discountType,
          value: Number(form.value),
          minOrderAmount: form.minOrderAmount ? Number(form.minOrderAmount) : undefined,
          maxUses: form.maxUses ? Number(form.maxUses) : undefined,
          expiresAt: form.expiresAt || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) { setCreateError(data.error || "Failed to create"); return; }
      setIsCreateOpen(false);
      setForm({ code: "", discountType: "percentage", value: "", minOrderAmount: "", maxUses: "", expiresAt: "" });
      load();
    } finally { setSaving(false); }
  };

  const toggleActive = async (id: number, isActive: boolean) => {
    await fetch(`${BASE}/api/ecommerce/discount-codes/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ isActive: !isActive }),
    });
    load();
  };

  const deleteCode = async (id: number) => {
    await fetch(`${BASE}/api/ecommerce/discount-codes/${id}`, { method: "DELETE", credentials: "include" });
    load();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold">Discount Codes</h2>
          <p className="text-sm text-muted-foreground">Create coupon codes customers can use at checkout in your online store.</p>
        </div>
        <Button onClick={() => setIsCreateOpen(true)} className="gap-2">
          <Plus className="w-4 h-4" /> New Code
        </Button>
      </div>

      {loading ? (
        <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
      ) : !codes.length ? (
        <div className="flex flex-col items-center py-16 gap-3 text-center border rounded-xl bg-muted/30">
          <Tag className="w-10 h-10 text-muted-foreground/40" />
          <div>
            <p className="font-semibold">No discount codes yet</p>
            <p className="text-sm text-muted-foreground">Create codes to offer discounts in your storefront.</p>
          </div>
          <Button size="sm" onClick={() => setIsCreateOpen(true)} className="gap-2 mt-1"><Plus className="w-4 h-4" />Create First Code</Button>
        </div>
      ) : (
        <div className="border rounded-md">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Code</TableHead>
                <TableHead>Discount</TableHead>
                <TableHead>Min Order</TableHead>
                <TableHead>Uses</TableHead>
                <TableHead>Expires</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-[80px]" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {codes.map(c => (
                <TableRow key={c.id}>
                  <TableCell className="font-mono font-bold">{c.code}</TableCell>
                  <TableCell>
                    <Badge variant={c.discountType === "percentage" ? "secondary" : "outline"}>
                      {c.discountType === "percentage" ? `${c.value}% off` : `₦${c.value.toLocaleString()} off`}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-sm">{c.minOrderAmount ? `₦${c.minOrderAmount.toLocaleString()}` : "—"}</TableCell>
                  <TableCell className="text-sm">{c.usedCount}{c.maxUses ? ` / ${c.maxUses}` : ""}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{c.expiresAt ? format(new Date(c.expiresAt), "MMM d, yyyy") : "Never"}</TableCell>
                  <TableCell>
                    <button onClick={() => toggleActive(c.id, c.isActive)} className="flex items-center gap-1 text-xs">
                      {c.isActive
                        ? <><ToggleRight className="w-5 h-5 text-emerald-500" /><span className="text-emerald-600 font-medium">Active</span></>
                        : <><ToggleLeft className="w-5 h-5 text-slate-400" /><span className="text-slate-500">Off</span></>}
                    </button>
                  </TableCell>
                  <TableCell>
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => deleteCode(c.id)}><Trash2 className="w-3.5 h-3.5" /></Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Dialog open={isCreateOpen} onOpenChange={o => { if (!o) setIsCreateOpen(false); }}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Create Discount Code</DialogTitle></DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            <div>
              <label className="text-sm font-medium">Code *</label>
              <Input value={form.code} onChange={e => setForm(p => ({ ...p, code: e.target.value.toUpperCase() }))} placeholder="e.g. SAVE10" className="mt-1 uppercase" required />
              <p className="text-xs text-muted-foreground mt-1">Customers will type this at checkout. Keep it short and memorable.</p>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium">Discount Type *</label>
                <Select value={form.discountType} onValueChange={v => setForm(p => ({ ...p, discountType: v }))}>
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="percentage">Percentage (%)</SelectItem>
                    <SelectItem value="fixed">Fixed Amount (₦)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-sm font-medium">Value *</label>
                <Input type="number" min="0.01" step="0.01" value={form.value} onChange={e => setForm(p => ({ ...p, value: e.target.value }))} placeholder={form.discountType === "percentage" ? "10" : "500"} className="mt-1" required />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium">Min Order (₦)</label>
                <Input type="number" min="0" value={form.minOrderAmount} onChange={e => setForm(p => ({ ...p, minOrderAmount: e.target.value }))} placeholder="Optional" className="mt-1" />
              </div>
              <div>
                <label className="text-sm font-medium">Max Uses</label>
                <Input type="number" min="1" step="1" value={form.maxUses} onChange={e => setForm(p => ({ ...p, maxUses: e.target.value }))} placeholder="Unlimited" className="mt-1" />
              </div>
            </div>
            <div>
              <label className="text-sm font-medium">Expiry Date</label>
              <Input type="date" value={form.expiresAt} onChange={e => setForm(p => ({ ...p, expiresAt: e.target.value }))} className="mt-1" />
            </div>
            {createError && <p className="text-sm text-destructive bg-destructive/10 px-3 py-2 rounded">{createError}</p>}
            <Button type="submit" className="w-full" disabled={saving}>
              {saving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null} Create Code
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function AnalyticsTab() {
  const [stats, setStats] = useState<{
    totalOrders: number; totalRevenue: number; pendingOrders: number;
    deliveredOrders: number; paidOrders: number; productCount: number;
    recentOrders: { id: number; customer_name: string; total: string; status: string; payment_status: string; created_at: string }[];
  } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${BASE}/api/ecommerce/my-stats`, { credentials: "include" })
      .then(r => r.json()).then(setStats).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="flex items-center justify-center py-16"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>;

  const noStore = !stats || (stats.productCount === 0 && stats.totalOrders === 0);

  if (noStore) return (
    <Card>
      <CardContent className="flex flex-col items-center justify-center py-16 text-center gap-4">
        <BarChart3 className="w-12 h-12 text-slate-300" />
        <div>
          <p className="font-semibold text-slate-700">No data yet</p>
          <p className="text-sm text-muted-foreground mt-1">Set up your online store and add products to start seeing analytics here.</p>
        </div>
      </CardContent>
    </Card>
  );

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-sm font-medium">Total Revenue</CardTitle>
            <DollarSign className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-emerald-600">{formatCurrency(stats.totalRevenue)}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-sm font-medium">Total Orders</CardTitle>
            <ShoppingCart className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalOrders}</div>
            <p className="text-xs text-muted-foreground">{stats.paidOrders} paid</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-sm font-medium">Pending Orders</CardTitle>
            <Clock className="w-4 h-4 text-yellow-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-yellow-600">{stats.pendingOrders}</div>
            <p className="text-xs text-muted-foreground">need attention</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-sm font-medium">Products Listed</CardTitle>
            <Package className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.productCount}</div>
            <p className="text-xs text-muted-foreground">{stats.deliveredOrders} delivered</p>
          </CardContent>
        </Card>
      </div>

      {stats.recentOrders.length > 0 && (
        <Card>
          <CardHeader><CardTitle className="text-base">Recent Orders</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Order #</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Payment</TableHead>
                  <TableHead>Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {stats.recentOrders.map(o => (
                  <TableRow key={o.id}>
                    <TableCell className="font-mono text-sm">#{o.id}</TableCell>
                    <TableCell className="font-medium">{o.customer_name}</TableCell>
                    <TableCell>{formatCurrency(Number(o.total))}</TableCell>
                    <TableCell>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium capitalize ${
                        o.status === "delivered" ? "bg-emerald-100 text-emerald-700" :
                        o.status === "pending" ? "bg-yellow-100 text-yellow-700" :
                        "bg-blue-100 text-blue-700"
                      }`}>{o.status}</span>
                    </TableCell>
                    <TableCell>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium capitalize ${
                        o.payment_status === "paid" ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-600"
                      }`}>{o.payment_status}</span>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">{format(new Date(o.created_at), "MMM d, h:mm a")}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
