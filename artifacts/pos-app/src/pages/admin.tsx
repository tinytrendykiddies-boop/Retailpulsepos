import { useState, useEffect } from "react";
import { useAuth } from "@/context/auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, Store, Users, TrendingUp, CreditCard, Trash2, CalendarPlus } from "lucide-react";
import { format } from "date-fns";
import { formatCurrency } from "@/lib/currency";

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
        <Button
          variant="destructive"
          size="sm"
          className="gap-2"
          onClick={clearAllProducts}
          disabled={clearingProducts}
        >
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

      {/* Stores Table */}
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
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-7 px-2 text-xs gap-1"
                        title="Extend trial by 30 days"
                        onClick={() => extendTrial(store.id)}
                      >
                        <CalendarPlus className="w-3 h-3" /> +30d
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
