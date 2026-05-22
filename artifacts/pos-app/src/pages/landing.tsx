import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Package,
  ShoppingCart,
  Users,
  BarChart3,
  Receipt,
  Landmark,
  CheckCircle2,
  Star,
  ArrowRight,
  Store,
  TrendingUp,
  Shield,
  Zap,
  Clock,
  RefreshCcw,
} from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

const PLANS = [
  {
    name: "Basic",
    price: "₦9,900",
    period: "/month",
    description: "Great for small retailers getting started.",
    features: [
      "Up to 1,500 products",
      "Sales & inventory management",
      "Supplier & purchase orders",
      "Staff management",
      "Basic expense tracking",
      "7-day free trial",
    ],
    cta: "Start Free Trial",
    highlight: false,
  },
  {
    name: "Pro",
    price: "₦24,900",
    period: "/month",
    description: "Powerful reporting and analytics for growing stores.",
    features: [
      "Up to 2,000 products",
      "Everything in Basic",
      "Expense Reports & Analytics",
      "Payment Reports",
      "Profit & Loss Statement",
      "Cash Flow Statement",
      "Staff Performance Reports",
      "Supplier Performance Reports",
      "Customer Reports",
    ],
    cta: "Start Free Trial",
    highlight: true,
  },
  {
    name: "Enterprise",
    price: "₦49,900",
    period: "/month",
    description: "Full suite with advanced features for large operations.",
    features: [
      "Unlimited products",
      "Everything in Pro",
      "Balance Sheet",
      "Loyalty & Discount Management",
      "Staff Clock-in / Clock-out",
      "Checklists & Operations",
      "Add-ons & Integrations",
      "Priority support",
    ],
    cta: "Contact Sales",
    highlight: false,
  },
];

const FEATURES = [
  {
    icon: ShoppingCart,
    title: "Point of Sale",
    description: "Fast, intuitive POS built for Nigerian retail. Process sales, apply discounts, and print receipts instantly.",
  },
  {
    icon: Package,
    title: "Inventory Management",
    description: "Track stock levels in real-time. Get low-stock alerts and never run out of your best-selling products.",
  },
  {
    icon: Users,
    title: "Staff & Customers",
    description: "Manage your team, track performance, and build customer loyalty with discount rates and points.",
  },
  {
    icon: Landmark,
    title: "Accounting",
    description: "Full accounting suite — expenses, payments, P&L, balance sheet, and cash flow all in one place.",
  },
  {
    icon: BarChart3,
    title: "Reports & Analytics",
    description: "Understand your business with detailed sales reports, revenue trends, and category breakdowns.",
  },
  {
    icon: Truck,
    title: "Purchases & Suppliers",
    description: "Create purchase orders, track deliveries, and analyse spend per supplier.",
  },
];

function Truck({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 18.75a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m3 0h6m-9 0H3.375a1.125 1.125 0 01-1.125-1.125V14.25m17.25 4.5a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m3 0h1.125c.621 0 1.129-.504 1.09-1.124a17.902 17.902 0 00-3.213-9.193 2.056 2.056 0 00-1.58-.86H14.25M16.5 18.75h-2.25m0-11.177v-.958c0-.568-.422-1.048-.987-1.106a48.554 48.554 0 00-10.026 0 1.106 1.106 0 00-.987 1.106v7.635m12-6.677v6.677m0 4.5v-4.5m0 0h-12" />
    </svg>
  );
}

const STATS = [
  { value: "10,000+", label: "Products Tracked" },
  { value: "500+", label: "Nigerian Retailers" },
  { value: "₦2B+", label: "Sales Processed" },
  { value: "99.9%", label: "Uptime" },
];

export default function Landing() {
  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* ── Sticky Nav ──────────────────────────────────────────── */}
      <header className="sticky top-0 z-50 bg-background/95 backdrop-blur border-b border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-xl">
            <div className="w-8 h-8 bg-primary rounded-md flex items-center justify-center">
              <BarChart3 className="w-4 h-4 text-primary-foreground" strokeWidth={2.5} />
            </div>
            <span>RetailPulse</span>
          </div>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-muted-foreground">
            <button onClick={() => scrollTo("features")} className="hover:text-foreground transition-colors">Features</button>
            <button onClick={() => scrollTo("pricing")} className="hover:text-foreground transition-colors">Pricing</button>
            <button onClick={() => scrollTo("demo")} className="hover:text-foreground transition-colors">Demo</button>
          </nav>

          <div className="flex items-center gap-3">
            <Link href={`${BASE}/login`}>
              <Button variant="ghost" size="sm">Sign In</Button>
            </Link>
            <Link href={`${BASE}/signup`}>
              <Button size="sm" className="gap-1.5">
                Start Free Trial <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* ── Hero ────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden">
        {/* Background gradient */}
        <div className="absolute inset-0 bg-gradient-to-br from-primary/10 via-background to-background pointer-events-none" />
        <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-primary/5 rounded-full blur-3xl pointer-events-none -translate-y-1/2 translate-x-1/3" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 pt-24 pb-20 text-center">
          <Badge variant="secondary" className="mb-6 gap-1.5 px-3 py-1 text-sm">
            <Zap className="w-3.5 h-3.5 text-amber-500" />
            Built for Nigerian retailers · Prices in Naira
          </Badge>

          <h1 className="text-5xl sm:text-6xl lg:text-7xl font-bold tracking-tight leading-tight mb-6">
            Simplify Your<br />
            <span className="text-primary">Retail Business</span>
          </h1>

          <p className="text-xl text-muted-foreground max-w-2xl mx-auto mb-10 leading-relaxed">
            The all-in-one POS, inventory, and accounting platform built for Nigerian retailers.
            Manage sales, staff, and finances — all from one dashboard.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-16">
            <Link href={`${BASE}/signup`}>
              <Button size="lg" className="h-12 px-8 text-base gap-2">
                Start 7-Day Free Trial <ArrowRight className="w-4 h-4" />
              </Button>
            </Link>
            <Button size="lg" variant="outline" className="h-12 px-8 text-base" onClick={() => scrollTo("demo")}>
              Watch Demo
            </Button>
          </div>

          {/* Social proof stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 max-w-3xl mx-auto">
            {STATS.map(s => (
              <div key={s.label} className="text-center">
                <div className="text-2xl font-bold text-primary">{s.value}</div>
                <div className="text-sm text-muted-foreground mt-0.5">{s.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Features ────────────────────────────────────────────── */}
      <section id="features" className="py-24 bg-muted/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold tracking-tight mb-4">Everything you need to run your store</h2>
            <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
              From the till to the back office — RetailPulse covers every part of your retail operation.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {FEATURES.map(f => (
              <div key={f.title} className="bg-background rounded-xl p-6 border border-border hover:shadow-md transition-shadow">
                <div className="w-11 h-11 bg-primary/10 rounded-lg flex items-center justify-center mb-4">
                  <f.icon className="w-5 h-5 text-primary" />
                </div>
                <h3 className="font-semibold text-lg mb-2">{f.title}</h3>
                <p className="text-muted-foreground text-sm leading-relaxed">{f.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Why RetailPulse ─────────────────────────────────────── */}
      <section className="py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="grid lg:grid-cols-2 gap-16 items-center">
            <div>
              <h2 className="text-4xl font-bold tracking-tight mb-6">
                Built for how Nigerian retail actually works
              </h2>
              <p className="text-muted-foreground text-lg mb-8 leading-relaxed">
                RetailPulse speaks your language — all prices in ₦, built-in support for cash, card, and transfer
                payments, and reports designed around the metrics that matter to your business.
              </p>
              <ul className="space-y-4">
                {[
                  { icon: TrendingUp, text: "Real-time P&L so you always know your margins" },
                  { icon: Shield, text: "Role-based access — admin, manager, and staff levels" },
                  { icon: Clock, text: "Staff clock-in/out with attendance tracking" },
                  { icon: RefreshCcw, text: "Sales returns and refund management built-in" },
                  { icon: Store, text: "Multi-store ready with isolated store data" },
                  { icon: Star, text: "Loyalty points and customer discount management" },
                ].map(item => (
                  <li key={item.text} className="flex items-start gap-3">
                    <div className="w-6 h-6 bg-emerald-100 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                      <item.icon className="w-3.5 h-3.5 text-emerald-600" />
                    </div>
                    <span className="text-muted-foreground">{item.text}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="bg-muted/50 rounded-2xl p-8 border border-border">
              <div className="space-y-4">
                {/* Simulated dashboard card */}
                <div className="bg-background rounded-lg p-4 border border-border">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-sm font-medium text-muted-foreground">Today's Revenue</span>
                    <TrendingUp className="w-4 h-4 text-emerald-500" />
                  </div>
                  <div className="text-2xl font-bold">₦284,500</div>
                  <div className="text-xs text-emerald-600 mt-1">↑ 12% from yesterday</div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-background rounded-lg p-4 border border-border">
                    <div className="text-xs text-muted-foreground mb-1">Transactions</div>
                    <div className="text-xl font-bold">47</div>
                  </div>
                  <div className="bg-background rounded-lg p-4 border border-border">
                    <div className="text-xs text-muted-foreground mb-1">Low Stock Items</div>
                    <div className="text-xl font-bold text-amber-600">3</div>
                  </div>
                </div>
                <div className="bg-background rounded-lg p-4 border border-border">
                  <div className="text-xs text-muted-foreground mb-2">Top Products Today</div>
                  {["Indomie Noodles (x140)", "Zobo Drink (x96)", "Semovita 2kg (x73)"].map(p => (
                    <div key={p} className="flex items-center justify-between py-1.5 border-b border-border/40 last:border-0">
                      <span className="text-sm">{p}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Pricing ─────────────────────────────────────────────── */}
      <section id="pricing" className="py-24 bg-muted/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold tracking-tight mb-4">Simple, transparent pricing</h2>
            <p className="text-muted-foreground text-lg">
              All plans include a 7-day free trial. No credit card required.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8 max-w-5xl mx-auto">
            {PLANS.map(plan => (
              <div
                key={plan.name}
                className={`relative rounded-2xl border p-8 flex flex-col ${
                  plan.highlight
                    ? "border-primary bg-primary text-primary-foreground shadow-xl scale-105"
                    : "border-border bg-background"
                }`}
              >
                {plan.highlight && (
                  <div className="absolute -top-4 left-1/2 -translate-x-1/2">
                    <Badge className="bg-amber-500 text-white border-0 px-4 py-1 text-sm shadow">
                      Most Popular
                    </Badge>
                  </div>
                )}

                <div className="mb-6">
                  <h3 className={`text-xl font-bold mb-1 ${plan.highlight ? "text-primary-foreground" : ""}`}>{plan.name}</h3>
                  <p className={`text-sm mb-4 ${plan.highlight ? "text-primary-foreground/70" : "text-muted-foreground"}`}>{plan.description}</p>
                  <div className="flex items-end gap-1">
                    <span className="text-4xl font-bold">{plan.price}</span>
                    <span className={`text-sm mb-1.5 ${plan.highlight ? "text-primary-foreground/70" : "text-muted-foreground"}`}>{plan.period}</span>
                  </div>
                </div>

                <ul className="space-y-3 flex-1 mb-8">
                  {plan.features.map(f => (
                    <li key={f} className="flex items-start gap-2.5 text-sm">
                      <CheckCircle2 className={`w-4 h-4 mt-0.5 flex-shrink-0 ${plan.highlight ? "text-primary-foreground/80" : "text-emerald-500"}`} />
                      <span className={plan.highlight ? "text-primary-foreground/90" : ""}>{f}</span>
                    </li>
                  ))}
                </ul>

                <Link href={`${BASE}/signup`}>
                  <Button
                    className={`w-full ${plan.highlight ? "bg-white text-primary hover:bg-white/90" : ""}`}
                    variant={plan.highlight ? "secondary" : "default"}
                    size="lg"
                  >
                    {plan.cta}
                  </Button>
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Demo ────────────────────────────────────────────────── */}
      <section id="demo" className="py-24">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center">
          <h2 className="text-4xl font-bold tracking-tight mb-4">See RetailPulse in action</h2>
          <p className="text-muted-foreground text-lg mb-10">
            Watch how easy it is to manage your store, process sales, and track your finances.
          </p>
          <div className="relative rounded-2xl overflow-hidden border border-border shadow-2xl bg-muted aspect-video flex items-center justify-center">
            <div className="text-center space-y-4">
              <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center mx-auto">
                <svg className="w-8 h-8 text-primary ml-1" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M8 5v14l11-7z" />
                </svg>
              </div>
              <p className="text-muted-foreground text-sm">Demo video coming soon</p>
              <Link href={`${BASE}/signup`}>
                <Button variant="outline" size="sm">Try it live instead →</Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ── CTA Banner ──────────────────────────────────────────── */}
      <section className="py-20 bg-primary text-primary-foreground">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center">
          <h2 className="text-4xl font-bold tracking-tight mb-4">Ready to grow your retail business?</h2>
          <p className="text-primary-foreground/80 text-lg mb-8">
            Join hundreds of Nigerian retailers using RetailPulse to run smarter stores.
            Start your free 7-day trial today — no credit card needed.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link href={`${BASE}/signup`}>
              <Button size="lg" className="bg-white text-primary hover:bg-white/90 h-12 px-8 text-base gap-2">
                Get Started Free <ArrowRight className="w-4 h-4" />
              </Button>
            </Link>
            <Link href={`${BASE}/login`}>
              <Button size="lg" variant="outline" className="border-white/30 text-white hover:bg-white/10 h-12 px-8 text-base">
                Sign In
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* ── Footer ──────────────────────────────────────────────── */}
      <footer className="border-t border-border py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-2 font-bold text-lg">
              <div className="w-7 h-7 bg-primary rounded-md flex items-center justify-center">
                <BarChart3 className="w-4 h-4 text-primary-foreground" strokeWidth={2.5} />
              </div>
              RetailPulse
            </div>
            <div className="flex items-center gap-6 text-sm text-muted-foreground">
              <button onClick={() => scrollTo("features")} className="hover:text-foreground transition-colors">Features</button>
              <button onClick={() => scrollTo("pricing")} className="hover:text-foreground transition-colors">Pricing</button>
              <button onClick={() => scrollTo("demo")} className="hover:text-foreground transition-colors">Demo</button>
              <Link href={`${BASE}/login`} className="hover:text-foreground transition-colors">Sign In</Link>
            </div>
            <p className="text-sm text-muted-foreground">© 2026 RetailPulse. Built for Nigerian retailers.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
