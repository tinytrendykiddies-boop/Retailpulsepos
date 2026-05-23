import { useState } from "react";
import { useGetProfitLoss, useGetExpenseBreakdown, useGetSalesChart, getGetProfitLossQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend, LineChart, Line } from "recharts";
import { TrendingUp, TrendingDown, DollarSign, Loader2, Download, FileSpreadsheet, Crown } from "lucide-react";
import { EnterpriseGate } from "@/components/enterprise-gate";
import { useAuth } from "@/context/auth";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

const COLORS = ['hsl(var(--chart-1))', 'hsl(var(--chart-2))', 'hsl(var(--chart-3))', 'hsl(var(--chart-4))', 'hsl(var(--chart-5))'];

type Period = "week" | "month" | "quarter" | "year";

function formatCurrency(v: number) {
  return `₦${v.toLocaleString("en-NG", { minimumFractionDigits: 2 })}`;
}

export default function Reports() {
  const [period, setPeriod] = useState<Period>("month");
  const { store } = useAuth();
  const { data: pl, isLoading: loadingPl } = useGetProfitLoss({ period }, { query: { queryKey: getGetProfitLossQueryKey({ period }) } });
  const { data: expBreakdown, isLoading: loadingExp } = useGetExpenseBreakdown();
  const { data: salesChart } = useGetSalesChart();
  const isEnterprise = store?.plan === "enterprise";
  const isPro = store?.plan === "pro" || isEnterprise;

  const plChartData = pl ? [
    { name: "Revenue", value: pl.revenue, fill: 'hsl(var(--chart-1))' },
    { name: "Cost of Goods", value: pl.costOfGoods, fill: 'hsl(var(--chart-2))' },
    { name: "Gross Profit", value: pl.grossProfit, fill: 'hsl(var(--chart-3))' },
    { name: "Expenses", value: pl.expenses, fill: 'hsl(var(--chart-4))' },
    { name: "Net Profit", value: pl.netProfit, fill: pl.netProfit >= 0 ? 'hsl(var(--chart-1))' : 'hsl(var(--destructive))' },
  ] : [];

  const exportExcel = () => {
    if (!pl) return;
    const wb = XLSX.utils.book_new();

    const plData = [
      ["Metric", "Value"],
      ["Period", pl.period],
      ["Revenue", pl.revenue],
      ["Cost of Goods Sold", pl.costOfGoods],
      ["Gross Profit", pl.grossProfit],
      ["Gross Margin", `${pl.grossMargin}%`],
      ["Operating Expenses", pl.expenses],
      ["Net Profit", pl.netProfit],
      ["Net Margin", `${pl.netMargin}%`],
    ];
    const wspl = XLSX.utils.aoa_to_sheet(plData);
    XLSX.utils.book_append_sheet(wb, wspl, "P&L Summary");

    if (expBreakdown?.length) {
      const expData = [["Category", "Total"], ...expBreakdown.map((e: any) => [e.category, e.total])];
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(expData), "Expense Breakdown");
    }

    if (salesChart?.length) {
      const saleData = [["Date", "Revenue"], ...(salesChart as any[]).map((s: any) => [s.date, s.revenue])];
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(saleData), "Sales Trend");
    }

    XLSX.writeFile(wb, `RetailPulse_Report_${period}_${new Date().toISOString().split("T")[0]}.xlsx`);
  };

  const exportPDF = () => {
    if (!pl) return;
    const doc = new jsPDF();
    doc.setFontSize(20);
    doc.text("RetailPulse — Financial Report", 14, 20);
    doc.setFontSize(11);
    doc.setTextColor(100);
    doc.text(`Period: ${pl.period}   Generated: ${new Date().toLocaleDateString("en-NG")}`, 14, 28);

    autoTable(doc, {
      startY: 36,
      head: [["Metric", "Value"]],
      body: [
        ["Revenue", formatCurrency(pl.revenue)],
        ["Cost of Goods Sold", formatCurrency(pl.costOfGoods)],
        ["Gross Profit", formatCurrency(pl.grossProfit)],
        ["Gross Margin", `${pl.grossMargin}%`],
        ["Operating Expenses", formatCurrency(pl.expenses)],
        ["Net Profit / (Loss)", formatCurrency(pl.netProfit)],
        ["Net Margin", `${pl.netMargin}%`],
      ],
      styles: { fontSize: 10 },
      headStyles: { fillColor: [99, 102, 241] },
    });

    if (expBreakdown?.length) {
      autoTable(doc, {
        startY: (doc as any).lastAutoTable.finalY + 16,
        head: [["Expense Category", "Total"]],
        body: expBreakdown.map((e: any) => [e.category, formatCurrency(e.total)]),
        styles: { fontSize: 10 },
        headStyles: { fillColor: [99, 102, 241] },
      });
    }

    doc.save(`RetailPulse_Report_${period}_${new Date().toISOString().split("T")[0]}.pdf`);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Reports</h1>
          <p className="text-muted-foreground mt-1">Profit and loss summary and financial analysis.</p>
        </div>
        <div className="flex items-center gap-3">
          <Select value={period} onValueChange={(v) => setPeriod(v as Period)}>
            <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="week">Last 7 Days</SelectItem>
              <SelectItem value="month">This Month</SelectItem>
              <SelectItem value="quarter">Last Quarter</SelectItem>
              <SelectItem value="year">Last Year</SelectItem>
            </SelectContent>
          </Select>
          {isPro ? (
            <div className="flex gap-2">
              <Button variant="outline" size="sm" className="gap-1" onClick={exportExcel} disabled={!pl}>
                <FileSpreadsheet className="w-4 h-4" /> Excel
              </Button>
              <Button variant="outline" size="sm" className="gap-1" onClick={exportPDF} disabled={!pl}>
                <Download className="w-4 h-4" /> PDF
              </Button>
            </div>
          ) : (
            <Button variant="outline" size="sm" className="gap-1 opacity-60 cursor-not-allowed" disabled title="Pro plan required to export">
              <Crown className="w-4 h-4 text-amber-500" /> Export
            </Button>
          )}
        </div>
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
                <div className="text-2xl font-bold">{formatCurrency(pl.revenue)}</div>
                <p className="text-xs text-muted-foreground">{pl.period}</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                <CardTitle className="text-sm font-medium">Gross Profit</CardTitle>
                <TrendingUp className="w-4 h-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{formatCurrency(pl.grossProfit)}</div>
                <p className="text-xs text-muted-foreground">Margin: {pl.grossMargin}%</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                <CardTitle className="text-sm font-medium">Net Profit</CardTitle>
                {pl.netProfit >= 0 ? <TrendingUp className="w-4 h-4 text-green-500" /> : <TrendingDown className="w-4 h-4 text-destructive" />}
              </CardHeader>
              <CardContent>
                <div className={`text-2xl font-bold ${pl.netProfit < 0 ? "text-destructive" : ""}`}>{formatCurrency(pl.netProfit)}</div>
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
                      <YAxis fontSize={11} tickLine={false} axisLine={false} stroke="hsl(var(--muted-foreground))" tickFormatter={v => `₦${(v/1000).toFixed(0)}k`} />
                      <RechartsTooltip contentStyle={{ backgroundColor: 'hsl(var(--card))', borderColor: 'hsl(var(--border))', borderRadius: '8px' }} formatter={(v: number) => [formatCurrency(v), ""]} />
                      <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                        {plChartData.map((entry, index) => <Cell key={index} fill={entry.fill} />)}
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
                        <RechartsTooltip contentStyle={{ backgroundColor: 'hsl(var(--card))', borderColor: 'hsl(var(--border))', borderRadius: '8px' }} formatter={(v: number) => [formatCurrency(v), ""]} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Sales trend */}
          {salesChart && (salesChart as any[]).length > 0 && (
            <Card>
              <CardHeader><CardTitle>Sales Trend</CardTitle></CardHeader>
              <CardContent>
                <div className="h-[220px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={salesChart as any[]} margin={{ top: 5, right: 5, bottom: 5, left: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                      <XAxis dataKey="date" fontSize={10} tickLine={false} axisLine={false} stroke="hsl(var(--muted-foreground))" />
                      <YAxis fontSize={10} tickLine={false} axisLine={false} stroke="hsl(var(--muted-foreground))" tickFormatter={v => `₦${(v/1000).toFixed(0)}k`} />
                      <RechartsTooltip contentStyle={{ backgroundColor: 'hsl(var(--card))', borderColor: 'hsl(var(--border))', borderRadius: '8px' }} formatter={(v: number) => [formatCurrency(v), "Revenue"]} />
                      <Line type="monotone" dataKey="revenue" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader><CardTitle>P&L Summary</CardTitle></CardHeader>
            <CardContent>
              <div className="space-y-2 max-w-sm">
                <div className="flex justify-between text-sm py-2 border-b">
                  <span>Revenue</span><span className="font-semibold">{formatCurrency(pl.revenue)}</span>
                </div>
                <div className="flex justify-between text-sm py-2 border-b text-muted-foreground">
                  <span>Cost of Goods Sold</span><span>-{formatCurrency(pl.costOfGoods)}</span>
                </div>
                <div className="flex justify-between text-sm py-2 border-b font-medium">
                  <span>Gross Profit</span><span>{formatCurrency(pl.grossProfit)} ({pl.grossMargin}%)</span>
                </div>
                <div className="flex justify-between text-sm py-2 border-b text-muted-foreground">
                  <span>Operating Expenses</span><span>-{formatCurrency(pl.expenses)}</span>
                </div>
                <div className={`flex justify-between text-sm py-2 font-bold text-base ${pl.netProfit < 0 ? "text-destructive" : "text-primary"}`}>
                  <span>Net Profit</span><span>{formatCurrency(pl.netProfit)} ({pl.netMargin}%)</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Enterprise: Advanced Analytics section */}
          <div>
            <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
              Advanced Analytics
              {!isEnterprise && <span className="text-xs bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full flex items-center gap-1"><Crown className="w-3 h-3" /> Enterprise only</span>}
            </h2>
            <EnterpriseGate feature="Advanced Analytics" description="Deep-dive revenue forecasting, product performance trends, and customizable insights dashboards.">
              <div className="grid md:grid-cols-2 gap-4">
                <Card>
                  <CardHeader><CardTitle className="text-sm">Revenue Forecast (Next 30 days)</CardTitle></CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold text-primary">{formatCurrency(pl.revenue * 1.05)}</div>
                    <p className="text-xs text-muted-foreground mt-1">Based on 5% growth trend from this period</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader><CardTitle className="text-sm">Break-even Point</CardTitle></CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{formatCurrency(pl.expenses / ((pl.grossMargin ?? 0) / 100 || 1))}</div>
                    <p className="text-xs text-muted-foreground mt-1">Monthly revenue needed to cover expenses</p>
                  </CardContent>
                </Card>
              </div>
            </EnterpriseGate>
          </div>
        </>
      ) : null}
    </div>
  );
}
