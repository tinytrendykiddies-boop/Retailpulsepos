import { useState, useEffect } from "react";
import { Link } from "wouter";
import { useAuth } from "@/context/auth";
import { formatCurrency } from "@/lib/currency";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  ShoppingCart, Package, TrendingUp, BarChart3,
  RefreshCcw, ArrowRight, Users, Receipt,
} from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

function StatCard({ label, value, sub, icon: Icon, color }: {
  label: string; value: string; sub?: string; icon: React.ElementType; color: string;
}) {
  return (
    <div className="bg-card border border-border rounded-xl p-5">
      <div className="flex items-start justify-between mb-3">
        <span className="text-sm text-muted-foreground">{label}</span>
        <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${color}`}>
          <Icon className="w-4 h-4" />
        </div>
      </div>
      <div className="text-2xl font-bold">{value}</div>
      {sub && <div className="text-xs text-muted-foreground mt-1">{sub}</div>}
    </div>
  );
}

export default function ReadyToWearDashboard() {
  const { user, store } = useAuth();
  const isOwner = user?.role === "admin" || user?.role === "superadmin";
  const isManager = user?.role === "manager" || isOwner;

  const [stats, setStats] = useState({ todayRevenue: 0, todayTx: 0, monthRevenue: 0, totalProducts: 0, lowStock: 0, returnsMonth: 0 });
  const [stockItems, setStockItems] = useState<any[]>([]);
  const [recentSales, setRecentSales] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const today = new Date().toISOString().split("T")[0];
        const now = new Date();
        const [salesRes, productsRes, returnsRes] = await Promise.allSettled([
          fetch(`${BASE}/api/sales`, { credentials: "include" }),
          fetch(`${BASE}/api/products`, { credentials: "include" }),
          fetch(`${BASE}/api/returns`, { credentials: "include" }),
        ]);
        const sales = salesRes.status === "fulfilled" && salesRes.value.ok ? await salesRes.value.json() : [];
        const products = productsRes.status === "fulfilled" && productsRes.value.ok ? await productsRes.value.json() : [];
        const returns = returnsRes.status === "fulfilled" && returnsRes.value.ok ? await returnsRes.value.json() : [];
        const todaySales = sales.filter((s: any) => new Date(s.createdAt).toISOString().startsWith(today));
        const monthSales = sales.filter((s: any) => {
          const d = new Date(s.createdAt);
          return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
        });
        const monthReturns = (returns as any[]).filter((r: any) => {
          const d = new Date(r.createdAt);
          return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
        });
        const activeProducts = (products as any[]).filter((p: any) => p.isActive);
        const low = activeProducts.filter((p: any) => p.stock <= (p.lowStockThreshold ?? 5));
        setStats({
          todayRevenue: todaySales.reduce((s: number, x: any) => s + Number(x.total || 0), 0),
          todayTx: todaySales.length,
          monthRevenue: monthSales.reduce((s: number, x: any) => s + Number(x.total || 0), 0),
          totalProducts: activeProducts.length,
          lowStock: low.length,
          returnsMonth: monthReturns.length,
        });
        setStockItems(activeProducts.slice(0, 8));
        setRecentSales(sales.slice(0, 5));
      } finally { setLoading(false); }
    };
    load();
  }, []);

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-2xl">👔</span>
            <h1 className="text-2xl font-bold">{store?.name || "My Store"}</h1>
            <Badge className="bg-orange-100 text-orange-700 border-orange-200">Ready-to-Wear</Badge>
            <Badge variant="outline" className="capitalize">{user?.role}</Badge>
          </div>
          <p className="text-muted-foreground text-sm">Ready-to-Wear Dashboard · {new Date().toLocaleDateString("en-NG", { weekday: "long", day: "numeric", month: "long" })}</p>
        </div>
        <div className="flex gap-2">
          <Link href="/returns"><Button variant="outline" size="sm" className="gap-1.5"><RefreshCcw className="w-3.5 h-3.5" />Returns</Button></Link>
          <Link href="/sales/new"><Button size="sm" className="gap-1.5 bg-orange-600 hover:bg-orange-700"><ShoppingCart className="w-3.5 h-3.5" />New Sale</Button></Link>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Today's Revenue" value={formatCurrency(stats.todayRevenue)} icon={TrendingUp} color="bg-orange-100 text-orange-600" sub={`${stats.todayTx} sales`} />
        <StatCard label="This Month" value={formatCurrency(stats.monthRevenue)} icon={BarChart3} color="bg-blue-100 text-blue-600" />
        <StatCard label="Stock Items" value={String(stats.totalProducts)} icon={Package} color="bg-violet-100 text-violet-600" sub={stats.lowStock > 0 ? `${stats.lowStock} low stock` : "All stocked"} />
        <StatCard label="Returns (Month)" value={String(stats.returnsMonth)} icon={RefreshCcw} color="bg-amber-100 text-amber-600" />
      </div>

      {/* Quick Actions */}
      <div>
        <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wide mb-3">Quick Actions</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: "POS / New Sale", href: "/sales/new", icon: ShoppingCart, color: "bg-orange-50 border-orange-200 hover:bg-orange-100" },
            { label: "Inventory", href: "/inventory", icon: Package, color: "bg-blue-50 border-blue-200 hover:bg-blue-100" },
            { label: "Returns", href: "/returns", icon: RefreshCcw, color: "bg-amber-50 border-amber-200 hover:bg-amber-100" },
            { label: "Expenses", href: "/expenses", icon: Receipt, color: "bg-purple-50 border-purple-200 hover:bg-purple-100", mgr: true },
          ].filter((a: any) => !a.mgr || isManager).map(a => (
            <Link key={a.label} href={a.href}>
              <div className={`flex items-center gap-3 p-4 rounded-xl border cursor-pointer transition-colors ${a.color}`}>
                <a.icon className="w-5 h-5 text-foreground/70" />
                <span className="text-sm font-medium">{a.label}</span>
                <ArrowRight className="w-3.5 h-3.5 ml-auto text-muted-foreground" />
              </div>
            </Link>
          ))}
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Stock Overview */}
        <div className="bg-card border border-border rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold flex items-center gap-2"><Package className="w-4 h-4 text-orange-500" />Stock Overview</h3>
            <Link href="/inventory"><span className="text-xs text-primary hover:underline cursor-pointer">Manage →</span></Link>
          </div>
          {stockItems.length === 0 ? (
            <div className="text-center py-6">
              <Package className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">No items in inventory</p>
              <Link href="/inventory?add=1"><Button size="sm" className="mt-3 bg-orange-600 hover:bg-orange-700">Add First Item</Button></Link>
            </div>
          ) : (
            <div className="space-y-2">
              {stockItems.map((p: any) => (
                <div key={p.id} className="flex items-center justify-between py-2 border-b border-border/50 last:border-0">
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium truncate">{p.name}</div>
                    <div className="text-xs text-muted-foreground">{formatCurrency(Number(p.price))}</div>
                  </div>
                  <div className="w-20 mx-3">
                    <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${p.stock === 0 ? "bg-red-500" : p.stock <= 5 ? "bg-amber-500" : "bg-emerald-500"}`}
                        style={{ width: `${Math.min(100, (p.stock / Math.max(p.stock, 20)) * 100)}%` }}
                      />
                    </div>
                  </div>
                  <span className={`text-xs font-medium w-12 text-right ${p.stock === 0 ? "text-red-600" : p.stock <= 5 ? "text-amber-600" : "text-emerald-600"}`}>
                    {p.stock}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Sales */}
        <div className="bg-card border border-border rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold">Recent Sales</h3>
            <Link href="/sales"><span className="text-xs text-primary hover:underline cursor-pointer">View all →</span></Link>
          </div>
          {recentSales.length === 0 ? (
            <div className="text-center py-8">
              <ShoppingCart className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">No sales recorded yet</p>
              <Link href="/sales/new"><Button size="sm" className="mt-3 bg-orange-600 hover:bg-orange-700">Record First Sale</Button></Link>
            </div>
          ) : (
            <div className="space-y-2">
              {recentSales.map((s: any) => (
                <div key={s.id} className="flex items-center justify-between py-2 border-b border-border/50 last:border-0">
                  <div>
                    <div className="text-sm font-medium">Sale #{s.id}</div>
                    <div className="text-xs text-muted-foreground capitalize">{s.paymentMethod || "cash"} · {new Date(s.createdAt).toLocaleTimeString("en-NG", { hour: "2-digit", minute: "2-digit" })}</div>
                  </div>
                  <div className="text-sm font-semibold">{formatCurrency(Number(s.total))}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {isOwner && (
        <div className="bg-muted/40 border border-border rounded-xl p-5">
          <h3 className="font-semibold mb-3 flex items-center gap-2"><BarChart3 className="w-4 h-4 text-orange-500" />Owner Analytics</h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: "Profit & Loss", href: "/accounting/profit-loss" },
              { label: "Cash Flow", href: "/accounting/cash-flow" },
              { label: "Expense Reports", href: "/accounting/expense-reports" },
              { label: "Staff Performance", href: "/people/staff-performance" },
            ].map(l => (
              <Link key={l.label} href={l.href}>
                <Button variant="outline" size="sm" className="w-full text-xs">{l.label}</Button>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
