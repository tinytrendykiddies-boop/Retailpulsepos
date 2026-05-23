import { useAuth } from "@/context/auth";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Crown, BarChart3, Mail, GitBranch, Headphones, Check, Lock } from "lucide-react";
import { Link } from "wouter";

const ADDONS = [
  {
    id: "analytics",
    title: "Advanced Analytics",
    description: "Deep-dive reports: cohort analysis, revenue forecasting, product performance trends, and customizable dashboards.",
    icon: BarChart3,
    color: "text-blue-600",
    bg: "bg-blue-50",
  },
  {
    id: "email",
    title: "Email Notifications",
    description: "Automated emails for low stock alerts, daily sales summaries, payment receipts, and staff activity reports.",
    icon: Mail,
    color: "text-emerald-600",
    bg: "bg-emerald-50",
  },
  {
    id: "multibranch",
    title: "Multi-Branch Management",
    description: "Manage multiple store locations from one dashboard. Transfer stock, compare branch performance, and unify reports.",
    icon: GitBranch,
    color: "text-violet-600",
    bg: "bg-violet-50",
  },
  {
    id: "support",
    title: "Priority Support",
    description: "Dedicated account manager, 24/7 WhatsApp support, onboarding assistance, and guaranteed 4-hour response time.",
    icon: Headphones,
    color: "text-amber-600",
    bg: "bg-amber-50",
  },
];

export default function Addons() {
  const { store } = useAuth();
  const isEnterprise = store?.plan === "enterprise";

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Enterprise Add-ons</h1>
          <p className="text-muted-foreground mt-1">Exclusive features available on the Enterprise plan.</p>
        </div>
        {isEnterprise ? (
          <Badge className="bg-amber-500 text-white gap-1 px-3 py-1">
            <Crown className="w-3 h-3" /> Enterprise Active
          </Badge>
        ) : (
          <Link href="/subscribe">
            <Button className="gap-2">
              <Crown className="w-4 h-4" /> Upgrade to Enterprise
            </Button>
          </Link>
        )}
      </div>

      {!isEnterprise && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-5 flex items-start gap-4">
          <Crown className="w-6 h-6 text-amber-600 mt-0.5 flex-shrink-0" />
          <div>
            <h3 className="font-semibold text-amber-900">You're on the {store?.plan || "trial"} plan</h3>
            <p className="text-sm text-amber-700 mt-1">
              Upgrade to Enterprise at ₦28,000/month to unlock all add-ons below, plus unlimited products, advanced reports, attendance tracking, and more.
            </p>
          </div>
        </div>
      )}

      <div className="grid md:grid-cols-2 gap-6">
        {ADDONS.map(addon => (
          <Card key={addon.id} className={`relative overflow-hidden ${!isEnterprise ? "opacity-80" : ""}`}>
            {!isEnterprise && (
              <div className="absolute top-3 right-3">
                <Lock className="w-4 h-4 text-muted-foreground" />
              </div>
            )}
            {isEnterprise && (
              <div className="absolute top-3 right-3">
                <Badge variant="default" className="bg-emerald-500 text-xs gap-1">
                  <Check className="w-3 h-3" /> Active
                </Badge>
              </div>
            )}
            <CardHeader>
              <div className={`w-12 h-12 ${addon.bg} rounded-xl flex items-center justify-center mb-3`}>
                <addon.icon className={`w-6 h-6 ${addon.color}`} />
              </div>
              <CardTitle className="text-lg">{addon.title}</CardTitle>
              <CardDescription>{addon.description}</CardDescription>
            </CardHeader>
          </Card>
        ))}
      </div>

      <div className="mt-8">
        <h2 className="text-xl font-bold mb-4">What's included in each plan</h2>
        <div className="overflow-auto rounded-xl border">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/50">
                <th className="text-left p-4 font-medium">Feature</th>
                <th className="text-center p-4 font-medium">Basic</th>
                <th className="text-center p-4 font-medium">Pro</th>
                <th className="text-center p-4 font-medium text-amber-700">Enterprise</th>
              </tr>
            </thead>
            <tbody>
              {[
                ["Product Limit", "1,500", "2,500", "Unlimited"],
                ["Sales & Inventory", "✓", "✓", "✓"],
                ["Purchases & Expenses", "✓", "✓", "✓"],
                ["P&L Reports", "✓", "✓", "✓"],
                ["Basic Reports", "✓", "✓", "✓"],
                ["CSV/Excel Import Limit", "1,500 products", "2,500 products", "Unlimited"],
                ["P&L Export (Excel/PDF)", "—", "✓", "✓"],
                ["Staff Accounts", "1", "5", "Unlimited"],
                ["Attendance Tracking", "—", "—", "✓"],
                ["Checklist Management", "—", "—", "✓"],
                ["PDF/Excel Export", "—", "—", "✓"],
                ["Advanced Analytics", "—", "—", "✓"],
                ["Email Notifications", "—", "—", "✓"],
                ["Multi-Branch", "—", "—", "✓"],
                ["Priority Support", "—", "—", "✓"],
              ].map(([feature, basic, pro, enterprise]) => (
                <tr key={feature} className="border-b hover:bg-muted/30">
                  <td className="p-4 font-medium">{feature}</td>
                  <td className="p-4 text-center text-muted-foreground">{basic}</td>
                  <td className="p-4 text-center text-muted-foreground">{pro}</td>
                  <td className="p-4 text-center font-semibold text-amber-700">{enterprise}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
