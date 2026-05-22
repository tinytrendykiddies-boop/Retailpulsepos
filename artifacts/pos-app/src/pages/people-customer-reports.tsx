import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { Loader2, Users, UserPlus, Star } from "lucide-react";
import { PlanGate } from "@/components/enterprise-gate";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

function CustomerReportsContent() {
  const { data, isLoading } = useQuery({
    queryKey: ["customer-reports"],
    queryFn: async () => {
      const res = await fetch(`${BASE}/api/customers/reports`, { credentials: "include" });
      return res.json();
    },
  });

  if (isLoading) return <div className="flex items-center justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-3 gap-4">
        <Card className="border-l-4 border-l-blue-500">
          <CardContent className="pt-4">
            <div className="flex items-center justify-between mb-1">
              <span className="text-sm text-muted-foreground">Total Customers</span>
              <Users className="w-4 h-4 text-blue-500" />
            </div>
            <div className="text-2xl font-bold">{data?.totalCustomers ?? 0}</div>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-emerald-500">
          <CardContent className="pt-4">
            <div className="flex items-center justify-between mb-1">
              <span className="text-sm text-muted-foreground">With Discount</span>
              <UserPlus className="w-4 h-4 text-emerald-500" />
            </div>
            <div className="text-2xl font-bold">{data?.withDiscount ?? 0}</div>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-amber-500">
          <CardContent className="pt-4">
            <div className="flex items-center justify-between mb-1">
              <span className="text-sm text-muted-foreground">Total Loyalty Points</span>
              <Star className="w-4 h-4 text-amber-500" />
            </div>
            <div className="text-2xl font-bold">{data?.totalLoyaltyPoints ?? 0}</div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Monthly Customer Growth</CardTitle></CardHeader>
        <CardContent>
          {data?.monthlyGrowth?.length ? (
            <div className="h-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.monthlyGrowth}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                  <XAxis dataKey="month" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />
                  <Tooltip contentStyle={{ backgroundColor: "hsl(var(--card))", borderColor: "hsl(var(--border))", borderRadius: "8px" }} />
                  <Bar dataKey="count" name="New Customers" fill="hsl(var(--chart-1))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-[200px] flex items-center justify-center text-muted-foreground text-sm">No customer data yet</div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function PeopleCustomerReports() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Customer Reports</h1>
        <p className="text-muted-foreground mt-1">Growth trends and loyalty analytics for your customer base.</p>
      </div>
      <PlanGate allowedPlans={["pro", "enterprise"]} feature="Customer Reports">
        <CustomerReportsContent />
      </PlanGate>
    </div>
  );
}
