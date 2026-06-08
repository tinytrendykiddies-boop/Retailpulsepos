import { useState, useEffect, useRef, useCallback } from "react";
import { useAuth } from "@/context/auth";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2, Store, Users, TrendingUp, CreditCard, Trash2, CalendarPlus, Globe, ShoppingBag, QrCode, Download, Copy, Check, ExternalLink } from "lucide-react";
import { format } from "date-fns";
import { formatCurrency } from "@/lib/currency";
import { QRCodeCanvas } from "qrcode.react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

interface StoreData {
  id: number;
  name: string;
  email: string;
  plan: string;
  subscriptionStatus: string;
  trialEndsAt: string;
  isActive: boolean;
  userCount: number;
  createdAt: string;
  latestSubscription: { plan: string; amount: number; startsAt: string } | null;
}

interface AdminStats {
  totalStores: number;
  activeSubscriptions: number;
  onTrial: number;
  totalRevenue: number;
}

const STATUS_VARIANT: Record<string, "default" | "secondary" | "outline" | "destructive"> = {
  active: "default",
  trial: "secondary",
  expired: "destructive",
  cancelled: "outline",
};

export default function Admin() {
  const { user } = useAuth();
  const [stores, setStores] = useState<StoreData[]>([]);
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [clearingProducts, setClearingProducts] = useState(false);
  const [deletingStore, setDeletingStore] = useState<number | null>(null);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [storesRes, statsRes] = await Promise.all([
        fetch(`${BASE}/api/admin/stores`, { credentials: "include" }),
        fetch(`${BASE}/api/admin/stats`, { credentials: "include" }),
      ]);
      if (!storesRes.ok) { setError("Access denied"); return; }
      setStores(await storesRes.json());
      setStats(await statsRes.json());
    } catch {
      setError("Failed to load admin data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  const updateStore = async (id: number, updates: Record<string, any>) => {
    await fetch(`${BASE}/api/admin/stores/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(updates),
    });
    fetchData();
  };

  const extendTrial = (id: number) => {
    const trialEndsAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    updateStore(id, { subscriptionStatus: "trial", trialEndsAt });
  };

  const deleteStore = async (store: StoreData) => {
    if (!window.confirm(`⚠️ PERMANENTLY DELETE "${store.name}"?\n\nThis will erase ALL their data — sales, products, staff, expenses — everything. This cannot be undone.\n\nType OK to confirm.`)) return;
    setDeletingStore(store.id);
    try {
      const res = await fetch(`${BASE}/api/admin/stores/${store.id}`, { method: "DELETE", credentials: "include" });
      const data = await res.json();
      if (!res.ok) { alert(data.error || "Delete failed"); return; }
      await fetchData();
    } finally {
      setDeletingStore(null);
    }
  };

  const clearAllProducts = async () => {
    if (!window.confirm("⚠️ This will delete ALL products across the entire system (products are shared globally). Are you sure?")) return;
    setClearingProducts(true);
    try {
      const res = await fetch(`${BASE}/api/admin/products`, { method: "DELETE", credentials: "include" });
      const data = await res.json();
      alert(`Deleted ${data.deleted} products.`);
    } finally {
      setClearingProducts(false);
    }
  };

  if (loading) return <div className="flex items-center justify-center h-full"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;
  if (error) return <div className="flex items-center justify-center h-full"><p className="text-destructive">{error}</p></div>;

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Super Admin</h1>
          <p className="text-muted-foreground mt-1">Manage all RetailPulse subscribers and stores.</p>
        </div>
        <Button variant="destructive" size="sm" className="gap-2" onClick={clearAllProducts} disabled={clearingProducts}>
          {clearingProducts ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
          Clear All Products
        </Button>
      </div>

      {/* Stats */}
      {stats && (
        <div className="grid gap-4 md:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <CardTitle className="text-sm font-medium">Total Stores</CardTitle>
              <Store className="w-4 h-4 text-muted-foreground" />
            </CardHeader>
            <CardContent><div className="text-2xl font-bold">{stats.totalStores}</div></CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <CardTitle className="text-sm font-medium">Active Subscribers</CardTitle>
              <CreditCard className="w-4 h-4 text-muted-foreground" />
            </CardHeader>
            <CardContent><div className="text-2xl font-bold text-primary">{stats.activeSubscriptions}</div></CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <CardTitle className="text-sm font-medium">On Trial</CardTitle>
              <Users className="w-4 h-4 text-muted-foreground" />
            </CardHeader>
            <CardContent><div className="text-2xl font-bold">{stats.onTrial}</div></CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <CardTitle className="text-sm font-medium">Total Revenue</CardTitle>
              <TrendingUp className="w-4 h-4 text-muted-foreground" />
            </CardHeader>
            <CardContent><div className="text-2xl font-bold">{formatCurrency(stats.totalRevenue)}</div></CardContent>
          </Card>
        </div>
      )}

      <Tabs defaultValue="stores">
        <TabsList>
          <TabsTrigger value="stores" className="gap-1.5"><Store className="w-3.5 h-3.5" />POS Stores</TabsTrigger>
          <TabsTrigger value="online-stores" className="gap-1.5"><Globe className="w-3.5 h-3.5" />Online Stores</TabsTrigger>
          <TabsTrigger value="waitlist" className="gap-1.5"><ShoppingBag className="w-3.5 h-3.5" />E-Commerce Waitlist</TabsTrigger>
          <TabsTrigger value="share" className="gap-1.5"><QrCode className="w-3.5 h-3.5" />Share & QR Code</TabsTrigger>
        </TabsList>

        {/* Share & QR Code */}
        <TabsContent value="share">
          <SignupQRCode />
        </TabsContent>

        {/* POS Stores */}
        <TabsContent value="stores">
          <Card>
            <CardHeader><CardTitle>All Stores ({stores.length})</CardTitle></CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Store</TableHead>
                    <TableHead>Plan</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Users</TableHead>
                    <TableHead>Trial / Sub</TableHead>
                    <TableHead>Joined</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {stores.map(store => (
                    <TableRow key={store.id}>
                      <TableCell>
                        <div>
                          <p className="font-medium">{store.name}</p>
                          <p className="text-xs text-muted-foreground">{store.email}</p>
                        </div>
                      </TableCell>
                      <TableCell><Badge variant="outline">{store.plan}</Badge></TableCell>
                      <TableCell>
                        <Badge variant={STATUS_VARIANT[store.subscriptionStatus] || "outline"}>
                          {store.subscriptionStatus}
                        </Badge>
                      </TableCell>
                      <TableCell>{store.userCount}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {store.subscriptionStatus === "trial"
                          ? `Trial ends ${format(new Date(store.trialEndsAt), "MMM d")}`
                          : store.latestSubscription
                          ? `${formatCurrency(store.latestSubscription.amount)}/mo`
                          : "—"}
                      </TableCell>
                      <TableCell className="text-xs">{format(new Date(store.createdAt), "MMM d, yyyy")}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1 flex-wrap">
                          <Select onValueChange={(val) => updateStore(store.id, { subscriptionStatus: val })}>
                            <SelectTrigger className="h-7 w-28 text-xs">
                              <SelectValue placeholder="Status" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="trial">Set Trial</SelectItem>
                              <SelectItem value="active">Set Active</SelectItem>
                              <SelectItem value="expired">Set Expired</SelectItem>
                            </SelectContent>
                          </Select>
                          <Button variant="outline" size="sm" className="h-7 px-2 text-xs gap-1" title="Extend trial by 30 days" onClick={() => extendTrial(store.id)}>
                            <CalendarPlus className="w-3 h-3" /> +30d
                          </Button>
                          <Button variant="destructive" size="sm" className="h-7 px-2 text-xs gap-1" title="Delete store permanently" onClick={() => deleteStore(store)} disabled={deletingStore === store.id}>
                            {deletingStore === store.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Trash2 className="w-3 h-3" />}
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Online Stores */}
        <TabsContent value="online-stores">
          <AdminOnlineStores />
        </TabsContent>

        {/* Waitlist */}
        <TabsContent value="waitlist">
          <AdminWaitlist />
        </TabsContent>
      </Tabs>
    </div>
  );
}

interface WaitlistEntry {
  id: number; name: string; email: string; business_type: string | null;
  community: string | null; message: string | null; created_at: string;
}
interface AdminOnlineStore {
  id: number; storeId: number; slug: string; displayName: string; isPublished: boolean;
  primaryColor: string; createdAt: string; productCount: number; orderCount: number;
}

function AdminWaitlist() {
  const [entries, setEntries] = useState<WaitlistEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${BASE}/api/ecommerce/admin/waitlist`, { credentials: "include" })
      .then(r => r.json()).then(d => setEntries(Array.isArray(d) ? d : []))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="flex items-center justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>E-Commerce Waitlist ({entries.length})</CardTitle>
          <span className="text-sm text-muted-foreground">{entries.length} sign-up{entries.length !== 1 ? "s" : ""}</span>
        </div>
      </CardHeader>
      <CardContent>
        {entries.length === 0 ? (
          <p className="text-center py-8 text-muted-foreground text-sm">No waitlist entries yet.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Business Type</TableHead>
                <TableHead>Community</TableHead>
                <TableHead>Message</TableHead>
                <TableHead>Signed Up</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {entries.map(e => (
                <TableRow key={e.id}>
                  <TableCell className="font-medium">{e.name}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{e.email}</TableCell>
                  <TableCell>{e.business_type ? <Badge variant="outline" className="capitalize">{e.business_type}</Badge> : "—"}</TableCell>
                  <TableCell className="text-sm">{e.community || "—"}</TableCell>
                  <TableCell className="text-sm max-w-[200px] truncate text-muted-foreground">{e.message || "—"}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{format(new Date(e.created_at), "MMM d, yyyy")}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

// ─── Signup QR Code ───────────────────────────────────────────────────────────

const BUSINESS_LINKS = [
  { label: "General Signup", path: "/signup", color: "#6366f1" },
  { label: "Supermarket", path: "/signup?type=supermarket", color: "#10b981" },
  { label: "Fashion & Clothing", path: "/signup?type=fashion", color: "#ec4899" },
  { label: "Food & Restaurant", path: "/signup?type=food", color: "#f59e0b" },
  { label: "Salon & Spa", path: "/signup?type=salon", color: "#8b5cf6" },
  { label: "Fashion Designer", path: "/signup?type=tailor", color: "#06b6d4" },
];

function SignupQRCode() {
  const BASE_PATH = import.meta.env.BASE_URL.replace(/\/$/, "");
  const [selected, setSelected] = useState(0);
  const [copied, setCopied] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const origin = window.location.origin;
  const link = BUSINESS_LINKS[selected];
  const fullUrl = `${origin}${BASE_PATH}${link.path}`;

  const download = useCallback(() => {
    const canvas = document.querySelector("#signup-qr canvas") as HTMLCanvasElement | null;
    if (!canvas) return;
    const url = canvas.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = url;
    a.download = `retailpulse-signup-qr-${link.label.toLowerCase().replace(/\s+/g, "-")}.png`;
    a.click();
  }, [link.label]);

  const copyLink = useCallback(() => {
    navigator.clipboard.writeText(fullUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }, [fullUrl]);

  return (
    <div className="grid md:grid-cols-2 gap-6">
      {/* Left — QR display */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <QrCode className="w-5 h-5" /> Signup QR Code
          </CardTitle>
          <CardDescription>Scan to go directly to the RetailPulse signup page. Print and share with potential customers.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col items-center gap-5">
          {/* QR Code */}
          <div id="signup-qr" className="p-5 bg-white rounded-2xl border-2 shadow-sm" style={{ borderColor: link.color }}>
            <QRCodeCanvas
              ref={canvasRef}
              value={fullUrl}
              size={220}
              bgColor="#ffffff"
              fgColor="#0f172a"
              level="H"
              imageSettings={{
                src: `${BASE_PATH}/logo.png`,
                x: undefined,
                y: undefined,
                height: 40,
                width: 40,
                excavate: true,
              }}
            />
          </div>

          {/* Label below QR */}
          <div className="text-center">
            <p className="font-semibold text-sm">{link.label}</p>
            <p className="text-xs text-muted-foreground mt-0.5">Start your free 7-day trial</p>
          </div>

          {/* URL pill */}
          <div className="flex w-full gap-2">
            <Input value={fullUrl} readOnly className="text-xs font-mono h-8 bg-muted/50" />
            <Button variant="outline" size="sm" className="h-8 px-3 gap-1.5 shrink-0" onClick={copyLink}>
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? "Copied!" : "Copy"}
            </Button>
          </div>

          {/* Actions */}
          <div className="flex gap-2 w-full">
            <Button className="flex-1 gap-2" onClick={download}>
              <Download className="w-4 h-4" /> Download PNG
            </Button>
            <a href={fullUrl} target="_blank" rel="noreferrer" className="flex-1">
              <Button variant="outline" className="w-full gap-2">
                <ExternalLink className="w-4 h-4" /> Open Link
              </Button>
            </a>
          </div>
        </CardContent>
      </Card>

      {/* Right — Link selector */}
      <div className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Choose Signup Link</CardTitle>
            <CardDescription>Generate a QR code for a specific business type so sign-ups are pre-configured.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {BUSINESS_LINKS.map((bl, i) => (
              <button
                key={i}
                onClick={() => setSelected(i)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl border-2 text-left transition-all ${
                  selected === i ? "border-primary bg-primary/5" : "border-border hover:border-border/80 hover:bg-muted/40"
                }`}
              >
                <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ background: bl.color }} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium">{bl.label}</p>
                  <p className="text-xs text-muted-foreground font-mono truncate">{bl.path}</p>
                </div>
                {selected === i && <Check className="w-4 h-4 text-primary flex-shrink-0" />}
              </button>
            ))}
          </CardContent>
        </Card>

        <Card className="bg-muted/30">
          <CardContent className="pt-4 pb-4">
            <h4 className="text-sm font-semibold mb-2">How to use</h4>
            <ul className="text-xs text-muted-foreground space-y-1.5">
              <li>• <strong>Print</strong> the QR code and display it at trade shows, markets, or on flyers</li>
              <li>• <strong>Share the link</strong> on WhatsApp, Instagram, or via SMS to potential customers</li>
              <li>• <strong>Business-type links</strong> pre-select the store type on signup for a smoother onboarding</li>
              <li>• The RetailPulse logo is embedded in the QR for brand recognition</li>
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function AdminOnlineStores() {
  const [stores, setStores] = useState<AdminOnlineStore[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${BASE}/api/ecommerce/admin/stores`, { credentials: "include" })
      .then(r => r.json()).then(d => setStores(Array.isArray(d) ? d : []))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="flex items-center justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>Online Stores ({stores.length})</CardTitle>
          <a href="/shop" target="_blank" rel="noreferrer">
            <Button size="sm" variant="outline" className="gap-1.5 text-xs"><Globe className="w-3.5 h-3.5" /> View Marketplace</Button>
          </a>
        </div>
      </CardHeader>
      <CardContent>
        {stores.length === 0 ? (
          <p className="text-center py-8 text-muted-foreground text-sm">No online stores set up yet.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Store</TableHead>
                <TableHead>URL</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Products</TableHead>
                <TableHead>Orders</TableHead>
                <TableHead>Created</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {stores.map(s => (
                <TableRow key={s.id}>
                  <TableCell className="font-medium">{s.displayName}</TableCell>
                  <TableCell>
                    <a href={`/shop/${s.slug}`} target="_blank" rel="noreferrer" className="text-xs text-primary hover:underline font-mono">/shop/{s.slug}</a>
                  </TableCell>
                  <TableCell>
                    <Badge className={s.isPublished ? "bg-emerald-100 text-emerald-700 border-emerald-200" : "bg-slate-100 text-slate-600"}>
                      {s.isPublished ? "Published" : "Draft"}
                    </Badge>
                  </TableCell>
                  <TableCell>{s.productCount}</TableCell>
                  <TableCell>{s.orderCount}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{format(new Date(s.createdAt), "MMM d, yyyy")}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
