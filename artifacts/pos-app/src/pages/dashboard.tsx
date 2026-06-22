import { useGetDashboardSummary, useGetSalesChart, useGetTopProducts, useGetExpenseBreakdown, useGetProfitLoss, useListStaff } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell } from "recharts";
import { TrendingUp, ShoppingCart, AlertTriangle, CreditCard, Package, Users, Receipt, Loader2, ArrowRight, BarChart3, Clock, UserCheck, UserX } from "lucide-react";
import { useAuth } from "@/context/auth";
import { Link } from "wouter";
import { format } from "date-fns";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

function AttendanceWidget() {
  const queryClient = useQueryClient();
  const { data: staffList = [] } = useListStaff();

  const { data: status = [] } = useQuery({
    queryKey: ["attendance-status", "dashboard"],
    queryFn: () => fetch(`${BASE}/api/attendance/status`, { credentials: "include" }).then(r => r.json()),
    refetchInterval: 60000,
  });

  const clockIn = useMutation({
    mutationFn: (staffId: number) => fetch(`${BASE}/api/attendance/clock-in`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      credentials: "include", body: JSON.stringify({ staffId }),
    }).then(r => r.json()),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["attendance-status"] }),
  });

  const clockOut = useMutation({
    mutationFn: (staffId: number) => fetch(`${BASE}/api/attendance/clock-out`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      credentials: "include", body: JSON.stringify({ staffId }),
    }).then(r => r.json()),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["attendance-status"] }),
  });

  const activeStaff = (staffList as any[]).filter((s: any) => s.isActive);
  const clockedInIds = new Set((status as any[]).filter((s: any) => s.isClocked).map((s: any) => s.staffId));
  const clockedInCount = clockedInIds.size;
  const isPending = clockIn.isPending || clockOut.isPending;

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2">
          <Clock className="w-5 h-5 text-blue-500" />
          Today's Attendance
          <span className="text-xs font-normal text-muted-foreground ml-1">
            {clockedInCount} of {activeStaff.length} clocked in
          </span>
        </CardTitle>
        <Link href="/attendance">
          <Button variant="ghost" size="sm" className="gap-1 text-xs">Full Log <ArrowRight className="w-3 h-3" /></Button>
        </Link>
      </CardHeader>
      <CardContent>
        {activeStaff.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-6 text-center text-sm text-muted-foreground gap-2">
            <Users className="w-8 h-8 opacity-30" />
            <p>No active staff yet.</p>
            <Link href="/staff">
              <Button variant="outline" size="sm">Add Staff</Button>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2">
            {activeStaff.map((s: any) => {
              const isIn = clockedInIds.has(s.id);
              return (
                <div
                  key={s.id}
                  className={`flex items-center gap-3 p-3 border rounded-xl transition-colors ${
                    isIn
                      ? "bg-emerald-50 border-emerald-200 dark:bg-emerald-950/30 dark:border-emerald-800"
                      : "bg-card"
                  }`}
                >
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 text-xs font-bold ${
                    isIn ? "bg-emerald-100 text-emerald-700" : "bg-muted text-muted-foreground"
                  }`}>
                    {s.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{s.name}</p>
                    <p className="text-xs text-muted-foreground capitalize">{s.role}</p>
                  </div>
                  <div className="flex flex-col items-end gap-1.5">
                    {isIn
                      ? <UserCheck className="w-4 h-4 text-emerald-500" />
                      : <UserX className="w-4 h-4 text-muted-foreground/50" />
                    }
                    <Button
                      size="sm"
                      variant={isIn ? "outline" : "default"}
                      className={`h-6 text-xs px-2 ${isIn ? "border-emerald-300 text-emerald-700 hover:bg-emerald-50" : ""}`}
                      onClick={() => isIn ? clockOut.mutate(s.id) : clockIn.mutate(s.id)}
                      disabled={isPending}
                    >
                      {isIn ? "Out" : "In"}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

const COLORS = ["hsl(var(--chart-1))", "hsl(var(--chart-2))", "hsl(var(--chart-3))", "hsl(var(--chart-4))", "hsl(var(--chart-5))"];

function fmt(v: number | undefined | null) {
  if (v == null) return "₦0.00";
  return `₦${v.toLocaleString("en-NG", { minimumFractionDigits: 2 })}`;
}

export default function Dashboard() {
  const { user, store, trialDaysLeft } = useAuth();
  const { data: summary, isLoading } = useGetDashboardSummary();
  const { data: salesChart } = useGetSalesChart();
  const { data: topProducts } = useGetTopProducts();
  const { data: expenseBreakdown } = useGetExpenseBreakdown();
  const { data: pl } = useGetProfitLoss({ period: "month" });

  const today = format(new Date(), "EEEE, MMMM d, yyyy");

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            Good {getGreeting()}, {user?.name?.split(" ")[0]} 👋
          </h1>
          <p className="text-muted-foreground mt-1">{today} · {store?.name}</p>
        </div>
        <div className="flex items-center gap-2">
          {store?.subscriptionStatus === "trial" && (
            <Badge variant="secondary" className="gap-1">
              <span>{trialDaysLeft}d trial left</span>
            </Badge>
          )}
          <Badge className="capitalize bg-primary/10 text-primary border-primary/20 border">
            {store?.plan} plan
          </Badge>
        </div>
      </div>

      {/* Quick actions */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "New Sale", href: "/sales/new", icon: ShoppingCart, color: "bg-blue-50 text-blue-700 hover:bg-blue-100" },
          { label: "Add Product", href: "/inventory", icon: Package, color: "bg-emerald-50 text-emerald-700 hover:bg-emerald-100" },
          { label: "New Purchase", href: "/purchases", icon: Receipt, color: "bg-violet-50 text-violet-700 hover:bg-violet-100" },
          { label: "View Reports", href: "/reports", icon: BarChart3, color: "bg-amber-50 text-amber-700 hover:bg-amber-100" },
        ].map(a => (
          <Link key={a.label} href={a.href}>
            <div className={`flex items-center gap-2.5 px-4 py-3 rounded-xl cursor-pointer transition-colors font-medium text-sm ${a.color}`}>
              <a.icon className="w-4 h-4 flex-shrink-0" />
              {a.label}
            </div>
          </Link>
        ))}
      </div>

      {/* KPI Cards */}
      {isLoading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="border-l-4 border-l-blue-500">
              <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                <CardTitle className="text-sm font-medium">Today's Revenue</CardTitle>
                <TrendingUp className="w-4 h-4 text-blue-500" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{fmt(summary?.todayRevenue)}</div>
                <p className="text-xs text-muted-foreground mt-1">
                  This month: <span className="font-medium text-foreground">{fmt(summary?.monthlyRevenue)}</span>
                </p>
              </CardContent>
            </Card>

            <Card className="border-l-4 border-l-emerald-500">
              <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                <CardTitle className="text-sm font-medium">Transactions</CardTitle>
                <CreditCard className="w-4 h-4 text-emerald-500" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{summary?.todayTransactions ?? 0}</div>
                <p className="text-xs text-muted-foreground mt-1">Today</p>
              </CardContent>
            </Card>

            <Card className="border-l-4 border-l-violet-500">
              <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                <CardTitle className="text-sm font-medium">Total Products</CardTitle>
                <Package className="w-4 h-4 text-violet-500" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{summary?.totalProducts ?? 0}</div>
                <p className="text-xs text-muted-foreground mt-1">In inventory</p>
              </CardContent>
            </Card>

            <Card className="border-l-4 border-l-red-400">
              <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                <CardTitle className="text-sm font-medium">Low Stock</CardTitle>
                <AlertTriangle className="w-4 h-4 text-red-400" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-destructive">{summary?.lowStockCount ?? 0}</div>
                <p className="text-xs text-muted-foreground mt-1">Items below reorder</p>
              </CardContent>
            </Card>
          </div>

          {/* P&L Quick Summary */}
          {pl && (
            <div className="grid sm:grid-cols-3 gap-4">
              <Card>
                <CardHeader className="pb-2 space-y-0">
                  <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wider">This Month's Revenue</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-xl font-bold text-primary">{fmt(pl.revenue)}</div>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2 space-y-0">
                  <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Gross Profit</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-xl font-bold text-emerald-600">{fmt(pl.grossProfit)}</div>
                  <p className="text-xs text-muted-foreground">{pl.grossMargin}% margin</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2 space-y-0">
                  <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Net Profit</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className={`text-xl font-bold ${(pl.netProfit ?? 0) < 0 ? "text-destructive" : "text-emerald-600"}`}>
                    {fmt(pl.netProfit)}
                  </div>
                  <p className="text-xs text-muted-foreground">{pl.netMargin}% net margin</p>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Charts row */}
          <div className="grid gap-6 lg:grid-cols-7">
            <Card className="lg:col-span-4">
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>Sales Trend (30 days)</CardTitle>
                <Link href="/reports">
                  <Button variant="ghost" size="sm" className="gap-1 text-xs">View Reports <ArrowRight className="w-3 h-3" /></Button>
                </Link>
              </CardHeader>
              <CardContent>
                <div className="h-[260px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={salesChart as any[]}>
                      <defs>
                        <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3} />
                          <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                      <XAxis dataKey="date" stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false} />
                      <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false} tickFormatter={v => `₦${(v / 1000).toFixed(0)}k`} />
                      <RechartsTooltip
                        contentStyle={{ backgroundColor: "hsl(var(--card))", borderColor: "hsl(var(--border))", borderRadius: "8px" }}
                        formatter={(v: number) => [`₦${v.toLocaleString("en-NG")}`, "Revenue"]}
                      />
                      <Area type="monotone" dataKey="revenue" stroke="hsl(var(--primary))" strokeWidth={2} fillOpacity={1} fill="url(#colorRevenue)" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            <Card className="lg:col-span-3">
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>Top Products</CardTitle>
                <Link href="/inventory">
                  <Button variant="ghost" size="sm" className="gap-1 text-xs">Inventory <ArrowRight className="w-3 h-3" /></Button>
                </Link>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {(topProducts as any[])?.slice(0, 6).map((product: any, i: number) => (
                    <div key={product.productId} className="flex items-center gap-3">
                      <span className="w-5 h-5 rounded-full bg-primary/10 text-primary text-xs flex items-center justify-center font-bold flex-shrink-0">{i + 1}</span>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{product.productName}</p>
                        <p className="text-xs text-muted-foreground">{product.totalSold} sold</p>
                      </div>
                      <div className="text-sm font-semibold">{fmt(product.totalRevenue)}</div>
                    </div>
                  ))}
                  {!topProducts?.length && (
                    <div className="text-sm text-muted-foreground text-center py-8">
                      <ShoppingCart className="w-8 h-8 mx-auto mb-2 opacity-40" />
                      No sales data yet
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Bottom row */}
          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>Expense Breakdown</CardTitle>
                <Link href="/expenses">
                  <Button variant="ghost" size="sm" className="gap-1 text-xs">View All <ArrowRight className="w-3 h-3" /></Button>
                </Link>
              </CardHeader>
              <CardContent>
                {expenseBreakdown?.length ? (
                  <div className="h-[220px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={expenseBreakdown} cx="50%" cy="50%" innerRadius={55} outerRadius={80} paddingAngle={4} dataKey="total" nameKey="category">
                          {expenseBreakdown.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                        </Pie>
                        <RechartsTooltip
                          contentStyle={{ backgroundColor: "hsl(var(--card))", borderColor: "hsl(var(--border))", borderRadius: "8px" }}
                          formatter={(v: number) => [fmt(v), ""]}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 justify-center">
                      {expenseBreakdown.slice(0, 5).map((e: any, i: number) => (
                        <div key={e.category} className="flex items-center gap-1.5 text-xs">
                          <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                          {e.category}
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="h-[220px] flex items-center justify-center">
                    <div className="text-center text-muted-foreground text-sm">
                      <Receipt className="w-8 h-8 mx-auto mb-2 opacity-40" />
                      No expenses recorded yet
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Low stock alerts */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  Low Stock Alerts
                  {(summary?.lowStockCount ?? 0) > 0 && <Badge variant="destructive" className="text-xs">{summary?.lowStockCount}</Badge>}
                </CardTitle>
                <Link href="/inventory?lowStock=true">
                  <Button variant="ghost" size="sm" className="gap-1 text-xs">View All <ArrowRight className="w-3 h-3" /></Button>
                </Link>
              </CardHeader>
              <CardContent>
                {(summary?.lowStockCount ?? 0) === 0 ? (
                  <div className="flex flex-col items-center justify-center py-8 text-center">
                    <div className="w-12 h-12 bg-emerald-50 rounded-full flex items-center justify-center mb-3">
                      <Package className="w-6 h-6 text-emerald-500" />
                    </div>
                    <p className="text-sm font-medium text-emerald-700">All stock levels are healthy</p>
                    <p className="text-xs text-muted-foreground mt-1">No products are below reorder level</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <p className="text-sm text-muted-foreground mb-3">
                      <strong className="text-destructive">{summary?.lowStockCount}</strong> product{summary!.lowStockCount > 1 ? "s" : ""} need restocking
                    </p>
                    <Link href="/inventory?lowStock=true">
                      <Button variant="destructive" size="sm" className="w-full gap-2">
                        <AlertTriangle className="w-4 h-4" /> Review Low Stock Items
                      </Button>
                    </Link>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Attendance / Clock-In Board */}
          {(store?.plan === "enterprise" || store?.subscriptionStatus === "trial") && (
            <AttendanceWidget />
          )}
        </>
      )}
    </div>
  );
}

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return "morning";
  if (h < 17) return "afternoon";
  return "evening";
}
