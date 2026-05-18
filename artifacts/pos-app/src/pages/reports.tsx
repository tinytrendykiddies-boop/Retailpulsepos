import { useState } from "react";
import { useGetProfitLoss, useGetExpenseBreakdown, useGetSalesChart, getGetProfitLossQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from "recharts";
import { TrendingUp, TrendingDown, DollarSign, Loader2 } from "lucide-react";

const COLORS = ['hsl(var(--chart-1))', 'hsl(var(--chart-2))', 'hsl(var(--chart-3))', 'hsl(var(--chart-4))', 'hsl(var(--chart-5))'];

type Period = "week" | "month" | "quarter" | "year";

export default function Reports() {
  const [period, setPeriod] = useState<Period>("month");
  const { data: pl, isLoading: loadingPl } = useGetProfitLoss({ period }, { query: { queryKey: getGetProfitLossQueryKey({ period }) } });
  const { data: expBreakdown, isLoading: loadingExp } = useGetExpenseBreakdown();
  const { data: salesChart } = useGetSalesChart();

  const plChartData = pl ? [
    { name: "Revenue", value: pl.revenue, fill: 'hsl(var(--chart-1))' },
    { name: "Cost of Goods", value: pl.costOfGoods, fill: 'hsl(var(--chart-2))' },
    { name: "Gross Profit", value: pl.grossProfit, fill: 'hsl(var(--chart-3))' },
    { name: "Expenses", value: pl.expenses, fill: 'hsl(var(--chart-4))' },
    { name: "Net Profit", value: pl.netProfit, fill: pl.netProfit >= 0 ? 'hsl(var(--chart-1))' : 'hsl(var(--destructive))' },
  ] : [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Reports</h1>
          <p className="text-muted-foreground mt-1">Profit and loss summary and financial analysis.</p>
        </div>
        <Select value={period} onValueChange={(v) => setPeriod(v as Period)}>
          <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="week">Last 7 Days</SelectItem>
            <SelectItem value="month">This Month</SelectItem>
            <SelectItem value="quarter">Last Quarter</SelectItem>
            <SelectItem value="year">Last Year</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {loadingPl ? (
        <div className="flex items-center justify-center py-16"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>
      ) : pl ? (
        <>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                <CardTitle className="text-sm font-medium">Revenue</CardTitle>
                <DollarSign className="w-4 h-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">${pl.revenue.toFixed(2)}</div>
                <p className="text-xs text-muted-foreground">{pl.period}</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                <CardTitle className="text-sm font-medium">Gross Profit</CardTitle>
                <TrendingUp className="w-4 h-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">${pl.grossProfit.toFixed(2)}</div>
                <p className="text-xs text-muted-foreground">Margin: {pl.grossMargin}%</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                <CardTitle className="text-sm font-medium">Net Profit</CardTitle>
                {pl.netProfit >= 0 ? <TrendingUp className="w-4 h-4 text-green-500" /> : <TrendingDown className="w-4 h-4 text-destructive" />}
              </CardHeader>
              <CardContent>
                <div className={`text-2xl font-bold ${pl.netProfit < 0 ? "text-destructive" : ""}`}>${pl.netProfit.toFixed(2)}</div>
                <p className="text-xs text-muted-foreground">Net margin: {pl.netMargin}%</p>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader><CardTitle>Profit & Loss Overview</CardTitle></CardHeader>
              <CardContent>
                <div className="h-[300px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={plChartData} margin={{ top: 5, right: 5, bottom: 5, left: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                      <XAxis dataKey="name" fontSize={11} tickLine={false} axisLine={false} stroke="hsl(var(--muted-foreground))" />
                      <YAxis fontSize={11} tickLine={false} axisLine={false} stroke="hsl(var(--muted-foreground))" tickFormatter={v => `$${v}`} />
                      <RechartsTooltip
                        contentStyle={{ backgroundColor: 'hsl(var(--card))', borderColor: 'hsl(var(--border))', borderRadius: '8px' }}
                        formatter={(v: number) => [`$${v.toFixed(2)}`, ""]}
                      />
                      <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                        {plChartData.map((entry, index) => (
                          <Cell key={index} fill={entry.fill} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>Expense Breakdown</CardTitle></CardHeader>
              <CardContent>
                {loadingExp ? <div className="flex justify-center py-8"><Loader2 className="w-6 h-6 animate-spin" /></div> : (
                  <div className="h-[300px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={expBreakdown} cx="50%" cy="45%" outerRadius={80} dataKey="total" nameKey="category">
                          {expBreakdown?.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                        </Pie>
                        <Legend formatter={(v) => <span className="text-xs">{v}</span>} />
                        <RechartsTooltip
                          contentStyle={{ backgroundColor: 'hsl(var(--card))', borderColor: 'hsl(var(--border))', borderRadius: '8px' }}
                          formatter={(v: number) => [`$${v.toFixed(2)}`, ""]}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader><CardTitle>P&L Summary</CardTitle></CardHeader>
            <CardContent>
              <div className="space-y-2 max-w-sm">
                <div className="flex justify-between text-sm py-2 border-b">
                  <span>Revenue</span><span className="font-semibold">${pl.revenue.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-sm py-2 border-b text-muted-foreground">
                  <span>Cost of Goods Sold</span><span>-${pl.costOfGoods.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-sm py-2 border-b font-medium">
                  <span>Gross Profit</span><span>${pl.grossProfit.toFixed(2)} ({pl.grossMargin}%)</span>
                </div>
                <div className="flex justify-between text-sm py-2 border-b text-muted-foreground">
                  <span>Operating Expenses</span><span>-${pl.expenses.toFixed(2)}</span>
                </div>
                <div className={`flex justify-between text-sm py-2 font-bold text-base ${pl.netProfit < 0 ? "text-destructive" : "text-primary"}`}>
                  <span>Net Profit</span><span>${pl.netProfit.toFixed(2)} ({pl.netMargin}%)</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </>
      ) : null}
    </div>
  );
}
