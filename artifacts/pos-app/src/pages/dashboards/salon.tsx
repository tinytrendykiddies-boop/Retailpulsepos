import { useState, useEffect } from "react";
import { Link } from "wouter";
import { useAuth } from "@/context/auth";
import { formatCurrency } from "@/lib/currency";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Scissors, TrendingUp, Users, Clock, BarChart3,
  ArrowRight, Star, CalendarDays, UserCheck, Receipt,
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

export default function SalonDashboard() {
  const { user, store } = useAuth();
  const isOwner = user?.role === "admin" || user?.role === "superadmin";
  const isManager = user?.role === "manager" || isOwner;

  const [stats, setStats] = useState({ todayRevenue: 0, todayServices: 0, totalClients: 0, activeStaff: 0, monthRevenue: 0, loyalClients: 0 });
  const [services, setServices] = useState<any[]>([]);
  const [recentClients, setRecentClients] = useState<any[]>([]);
  const [recentSales, setRecentSales] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const today = new Date().toISOString().split("T")[0];
        const now = new Date();
        const [salesRes, productsRes, customersRes, staffRes] = await Promise.allSettled([
          fetch(`${BASE}/api/sales`, { credentials: "include" }),
          fetch(`${BASE}/api/products`, { credentials: "include" }),
          fetch(`${BASE}/api/customers`, { credentials: "include" }),
          fetch(`${BASE}/api/staff`, { credentials: "include" }),
        ]);
        const sales = salesRes.status === "fulfilled" && salesRes.value.ok ? await salesRes.value.json() : [];
        const products = productsRes.status === "fulfilled" && productsRes.value.ok ? await productsRes.value.json() : [];
        const customers = customersRes.status === "fulfilled" && customersRes.value.ok ? await customersRes.value.json() : [];
        const staff = staffRes.status === "fulfilled" && staffRes.value.ok ? await staffRes.value.json() : [];
        const todaySales = sales.filter((s: any) => new Date(s.createdAt).toISOString().startsWith(today));
        const monthSales = sales.filter((s: any) => {
          const d = new Date(s.createdAt);
          return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
        });
        const loyalClients = (customers as any[]).filter((c: any) => (c.loyaltyPoints || 0) > 0);
        setStats({
          todayRevenue: todaySales.reduce((s: number, x: any) => s + Number(x.total || 0), 0),
          todayServices: todaySales.length,
          totalClients: (customers as any[]).length,
          activeStaff: (staff as any[]).filter((s: any) => s.isActive).length,
          monthRevenue: monthSales.reduce((s: number, x: any) => s + Number(x.total || 0), 0),
          loyalClients: loyalClients.length,
        });
        setServices((products as any[]).filter((p: any) => p.isActive).slice(0, 6));
        setRecentClients((customers as any[]).slice(0, 4));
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
            <span className="text-2xl">✂️</span>
            <h1 className="text-2xl font-bold">{store?.name || "My Salon"}</h1>
            <Badge className="bg-pink-100 text-pink-700 border-pink-200">Salon & Spa</Badge>
            <Badge variant="outline" className="capitalize">{user?.role}</Badge>
          </div>
          <p className="text-muted-foreground text-sm">Salon & Spa Dashboard · {new Date().toLocaleDateString("en-NG", { weekday: "long", day: "numeric", month: "long" })}</p>
        </div>
        <div className="flex gap-2">
          <Link href="/customers"><Button variant="outline" size="sm" className="gap-1.5"><UserCheck className="w-3.5 h-3.5" />Clients</Button></Link>
          <Link href="/sales/new"><Button size="sm" className="gap-1.5 bg-pink-600 hover:bg-pink-700"><Scissors className="w-3.5 h-3.5" />New Booking</Button></Link>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Today's Revenue" value={formatCurrency(stats.todayRevenue)} icon={TrendingUp} color="bg-pink-100 text-pink-600" sub={`${stats.todayServices} services`} />
        <StatCard label="This Month" value={formatCurrency(stats.monthRevenue)} icon={BarChart3} color="bg-purple-100 text-purple-600" />
        <StatCard label="Total Clients" value={String(stats.totalClients)} icon={Users} color="bg-blue-100 text-blue-600" sub={`${stats.loyalClients} loyalty members`} />
        <StatCard label="Active Staff" value={String(stats.activeStaff)} icon={Clock} color="bg-emerald-100 text-emerald-600" />
      </div>

      {/* Quick Actions */}
      <div>
        <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wide mb-3">Quick Actions</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: "New Booking", href: "/sales/new", icon: CalendarDays, color: "bg-pink-50 border-pink-200 hover:bg-pink-100" },
            { label: "Client Check-in", href: "/customers", icon: UserCheck, color: "bg-purple-50 border-purple-200 hover:bg-purple-100" },
            { label: "Staff Schedule", href: "/attendance", icon: Clock, color: "bg-blue-50 border-blue-200 hover:bg-blue-100", mgr: true },
            { label: "Revenue Report", href: "/reports", icon: BarChart3, color: "bg-emerald-50 border-emerald-200 hover:bg-emerald-100", mgr: true },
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
        {/* Service Catalog */}
        <div className="bg-card border border-border rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold flex items-center gap-2"><Scissors className="w-4 h-4 text-pink-500" />Service Catalog</h3>
            <Link href="/inventory"><span className="text-xs text-primary hover:underline cursor-pointer">Manage →</span></Link>
          </div>
          {services.length === 0 ? (
            <div className="text-center py-6">
              <Scissors className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">No services added yet</p>
              <Link href="/inventory?add=1"><Button size="sm" className="mt-3 bg-pink-600 hover:bg-pink-700">Add Service</Button></Link>
            </div>
          ) : (
            <div className="space-y-2">
              {services.map((svc: any) => (
                <div key={svc.id} className="flex items-center justify-between py-2 border-b border-border/50 last:border-0">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-pink-400" />
                    <span className="text-sm font-medium">{svc.name}</span>
                  </div>
                  <span className="text-sm font-semibold">{formatCurrency(Number(svc.price))}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Clients & Bookings */}
        <div className="bg-card border border-border rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold flex items-center gap-2"><Star className="w-4 h-4 text-amber-500" />Recent Bookings</h3>
            <Link href="/sales"><span className="text-xs text-primary hover:underline cursor-pointer">View all →</span></Link>
          </div>
          {recentSales.length === 0 ? (
            <div className="text-center py-8">
              <CalendarDays className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">No bookings today</p>
              <Link href="/sales/new"><Button size="sm" className="mt-3 bg-pink-600 hover:bg-pink-700">Add First Booking</Button></Link>
            </div>
          ) : (
            <div className="space-y-2">
              {recentSales.map((s: any) => (
                <div key={s.id} className="flex items-center justify-between py-2 border-b border-border/50 last:border-0">
                  <div>
                    <div className="text-sm font-medium">Booking #{s.id}</div>
                    <div className="text-xs text-muted-foreground">{new Date(s.createdAt).toLocaleTimeString("en-NG", { hour: "2-digit", minute: "2-digit" })}</div>
                  </div>
                  <div className="text-sm font-semibold">{formatCurrency(Number(s.total))}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Clients */}
      {isManager && recentClients.length > 0 && (
        <div className="bg-card border border-border rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold flex items-center gap-2"><Users className="w-4 h-4 text-blue-500" />Recent Clients</h3>
            <Link href="/customers"><span className="text-xs text-primary hover:underline cursor-pointer">View all →</span></Link>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {recentClients.map((c: any) => (
              <div key={c.id} className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                <div className="w-8 h-8 rounded-full bg-pink-100 flex items-center justify-center text-pink-600 font-semibold text-sm">
                  {c.name?.[0]?.toUpperCase() || "?"}
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-medium truncate">{c.name}</div>
                  {c.loyaltyPoints > 0 && <div className="text-xs text-amber-600">{c.loyaltyPoints} pts</div>}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {isOwner && (
        <div className="bg-muted/40 border border-border rounded-xl p-5">
          <h3 className="font-semibold mb-3 flex items-center gap-2"><BarChart3 className="w-4 h-4 text-pink-500" />Owner Analytics</h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: "Profit & Loss", href: "/accounting/profit-loss" },
              { label: "Customer Reports", href: "/people/customer-reports" },
              { label: "Loyalty & Discounts", href: "/people/loyalty" },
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
