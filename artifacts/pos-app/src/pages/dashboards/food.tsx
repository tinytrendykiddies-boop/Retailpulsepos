import { useState, useEffect } from "react";
import { Link } from "wouter";
import { useAuth } from "@/context/auth";
import { formatCurrency } from "@/lib/currency";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  ShoppingCart, BarChart3, TrendingUp, Receipt,
  Users, Clock, ArrowRight, Package, Utensils,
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

export default function FoodDashboard() {
  const { user, store } = useAuth();
  const isOwner = user?.role === "admin" || user?.role === "superadmin";
  const isManager = user?.role === "manager" || isOwner;

  const [stats, setStats] = useState({ todayRevenue: 0, todayOrders: 0, todayExpenses: 0, netToday: 0, menuItems: 0, staff: 0 });
  const [menuItems, setMenuItems] = useState<any[]>([]);
  const [recentOrders, setRecentOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const today = new Date().toISOString().split("T")[0];
        const [salesRes, productsRes, expensesRes, staffRes] = await Promise.allSettled([
          fetch(`${BASE}/api/sales`, { credentials: "include" }),
          fetch(`${BASE}/api/products`, { credentials: "include" }),
          fetch(`${BASE}/api/expenses`, { credentials: "include" }),
          fetch(`${BASE}/api/staff`, { credentials: "include" }),
        ]);
        const sales = salesRes.status === "fulfilled" && salesRes.value.ok ? await salesRes.value.json() : [];
        const products = productsRes.status === "fulfilled" && productsRes.value.ok ? await productsRes.value.json() : [];
        const expenses = expensesRes.status === "fulfilled" && expensesRes.value.ok ? await expensesRes.value.json() : [];
        const staff = staffRes.status === "fulfilled" && staffRes.value.ok ? await staffRes.value.json() : [];
        const todaySales = sales.filter((s: any) => new Date(s.createdAt).toISOString().startsWith(today));
        const todayExp = expenses.filter((e: any) => (e.date || "").startsWith(today));
        const todayRev = todaySales.reduce((s: number, x: any) => s + Number(x.total || 0), 0);
        const todayExpAmt = todayExp.reduce((s: number, x: any) => s + Number(x.amount || 0), 0);
        const activeMenuItems = (products as any[]).filter((p: any) => p.isActive);
        setStats({
          todayRevenue: todayRev,
          todayOrders: todaySales.length,
          todayExpenses: todayExpAmt,
          netToday: todayRev - todayExpAmt,
          menuItems: activeMenuItems.length,
          staff: (staff as any[]).filter((s: any) => s.isActive).length,
        });
        setMenuItems(activeMenuItems.slice(0, 6));
        setRecentOrders(sales.slice(0, 5));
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
            <span className="text-2xl">🍽️</span>
            <h1 className="text-2xl font-bold">{store?.name || "My Restaurant"}</h1>
            <Badge className="bg-red-100 text-red-700 border-red-200">Food</Badge>
            <Badge variant="outline" className="capitalize">{user?.role}</Badge>
          </div>
          <p className="text-muted-foreground text-sm">Food & Restaurant Dashboard · {new Date().toLocaleDateString("en-NG", { weekday: "long", day: "numeric", month: "long" })}</p>
        </div>
        <div className="flex gap-2">
          <Link href="/expenses?add=1"><Button variant="outline" size="sm" className="gap-1.5"><Receipt className="w-3.5 h-3.5" />Add Expense</Button></Link>
          <Link href="/sales/new"><Button size="sm" className="gap-1.5 bg-red-600 hover:bg-red-700"><ShoppingCart className="w-3.5 h-3.5" />New Order</Button></Link>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Today's Revenue" value={formatCurrency(stats.todayRevenue)} icon={TrendingUp} color="bg-red-100 text-red-600" sub={`${stats.todayOrders} orders`} />
        <StatCard label="Today's Expenses" value={formatCurrency(stats.todayExpenses)} icon={Receipt} color="bg-orange-100 text-orange-600" />
        <StatCard label="Net Today" value={formatCurrency(stats.netToday)} icon={BarChart3} color={stats.netToday >= 0 ? "bg-emerald-100 text-emerald-600" : "bg-red-100 text-red-600"} />
        <StatCard label="Menu Items" value={String(stats.menuItems)} icon={Utensils} color="bg-blue-100 text-blue-600" sub={`${stats.staff} staff`} />
      </div>

      {/* Quick Actions */}
      <div>
        <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wide mb-3">Quick Actions</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: "POS / New Sale", href: "/sales/new", icon: ShoppingCart, color: "bg-red-50 border-red-200 hover:bg-red-100" },
            { label: "Daily Sales", href: "/sales", icon: BarChart3, color: "bg-orange-50 border-orange-200 hover:bg-orange-100" },
            { label: "Add Expense", href: "/expenses?add=1", icon: Receipt, color: "bg-amber-50 border-amber-200 hover:bg-amber-100" },
            { label: "Staff Rota", href: "/attendance", icon: Clock, color: "bg-blue-50 border-blue-200 hover:bg-blue-100", mgr: true },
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
        {/* Menu Items */}
        <div className="bg-card border border-border rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold flex items-center gap-2"><Utensils className="w-4 h-4 text-red-500" />Menu Items ({stats.menuItems})</h3>
            <Link href="/inventory"><span className="text-xs text-primary hover:underline cursor-pointer">Manage →</span></Link>
          </div>
          {menuItems.length === 0 ? (
            <div className="text-center py-6">
              <Utensils className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">No menu items added</p>
              <Link href="/inventory?add=1"><Button size="sm" className="mt-3 bg-red-600 hover:bg-red-700">Add Menu Item</Button></Link>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              {menuItems.map((item: any) => (
                <div key={item.id} className="p-3 rounded-lg bg-muted/50 border border-border">
                  <div className="text-sm font-medium truncate">{item.name}</div>
                  <div className="text-xs text-muted-foreground mt-0.5">{formatCurrency(Number(item.price))}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Orders */}
        <div className="bg-card border border-border rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold">Recent Orders</h3>
            <Link href="/sales"><span className="text-xs text-primary hover:underline cursor-pointer">View all →</span></Link>
          </div>
          {recentOrders.length === 0 ? (
            <div className="text-center py-8">
              <ShoppingCart className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">No orders today</p>
              <Link href="/sales/new"><Button size="sm" className="mt-3 bg-red-600 hover:bg-red-700">Take First Order</Button></Link>
            </div>
          ) : (
            <div className="space-y-2">
              {recentOrders.map((s: any) => (
                <div key={s.id} className="flex items-center justify-between py-2 border-b border-border/50 last:border-0">
                  <div>
                    <div className="text-sm font-medium">Order #{s.id}</div>
                    <div className="text-xs text-muted-foreground">{new Date(s.createdAt).toLocaleTimeString("en-NG", { hour: "2-digit", minute: "2-digit" })}</div>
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
          <h3 className="font-semibold mb-3 flex items-center gap-2"><BarChart3 className="w-4 h-4 text-red-500" />Owner Analytics</h3>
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
