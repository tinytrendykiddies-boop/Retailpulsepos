import { useState } from "react";
import { Link } from "wouter";
import heroImg from "@assets/Black_African_business_owner_using_a_modern_POS_terminal_in_a__1779730872541.jpg";
import teamImg from "@assets/Diverse_African_tech_team_smiling_in_office,_text_'Meet_the_Te_1779730890757.jpg";
import featureCloudImg from "@assets/African_business_owner_reviewing_secure_cloud_dashboard,_text__1779730919350.jpg";
import featureReceiptImg from "@assets/African_cashier_handing_customer_a_receipt_with_discount_code,_1779730919364.jpg";
import featureMobileImg from "@assets/African_entrepreneur_using_smartphone_showing_POS_dashboard,_t_1779730919366.jpg";
import featureJoinImg from "@assets/African_retail_business_owner_smiling_confidently,_text_'Join__1779730919388.jpg";
import testimonialImg1 from "@assets/Black_African_female_boutique_owner_smiling_beside_POS_termina_1779730988710.jpg";
import testimonialImg2 from "@assets/Black_African_female_boutique_owner_smiling_beside_POS_termina_1779730988730.jpg";
import holidayImg1 from "@assets/Festive_Nigerian_retail_shop_decorated_for_Christmas,_POS_term_1779731005134.jpg";
import holidayImg2 from "@assets/Festive_Nigerian_retail_shop_decorated_for_Christmas,_POS_term_1779731005138.jpg";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Package,
  ShoppingCart,
  Users,
  BarChart3,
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
  Mail,
  Phone,
  MapPin,
  ChevronDown,
  ChevronUp,
  Twitter,
  Linkedin,
  Instagram,
  Facebook,
  MessageCircle,
} from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
const LOGO = `${import.meta.env.BASE_URL}logo.png`;

// ─── Data ──────────────────────────────────────────────────────────────────

const PLANS = [
  {
    name: "Basic",
    price: "₦7,500",
    period: "/month",
    description: "Perfect for small retailers just getting started.",
    features: [
      "Up to 1,500 products",
      "Full POS & sales management",
      "Inventory tracking & alerts",
      "Supplier & purchase orders",
      "Staff management",
      "Basic expense tracking",
      "Sales history & receipts",
      "10-day free trial",
    ],
    cta: "Start Free Trial",
    highlight: false,
  },
  {
    name: "Pro",
    price: "₦12,000",
    period: "/month",
    description: "Advanced analytics and reporting for growing stores.",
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
    price: "₦28,000",
    period: "/month",
    description: "Full suite with premium features for large operations.",
    features: [
      "Unlimited products",
      "Everything in Pro",
      "Balance Sheet",
      "Loyalty & Discount Management",
      "Staff Clock-in / Clock-out",
      "Checklists & Operations",
      "Add-ons & Integrations",
      "Dedicated support",
    ],
    cta: "Contact Sales",
    highlight: false,
  },
];

const FEATURES = [
  {
    icon: ShoppingCart,
    title: "Point of Sale",
    description:
      "Fast, intuitive POS built for Nigerian retail. Process sales, apply discounts, accept cash/card/transfer, and print receipts instantly.",
  },
  {
    icon: Package,
    title: "Inventory Management",
    description:
      "Track stock levels in real-time. Set reorder points, get low-stock alerts, and never run out of your best-selling products.",
  },
  {
    icon: Users,
    title: "Staff & Customers",
    description:
      "Manage your team with role-based access, track performance, and build customer loyalty with points and discount rates.",
  },
  {
    icon: Landmark,
    title: "Full Accounting",
    description:
      "Expenses, payments, P&L, balance sheet, and cash flow — a complete back-office accounting suite in one dashboard.",
  },
  {
    icon: BarChart3,
    title: "Reports & Analytics",
    description:
      "Understand your business with detailed sales reports, revenue trends, category breakdowns, and profit analysis.",
  },
  {
    icon: TruckIcon,
    title: "Purchases & Suppliers",
    description:
      "Create purchase orders, track deliveries from suppliers, manage returns, and analyse your cost of goods.",
  },
];

const STATS = [
  { value: "10,000+", label: "Products Tracked" },
  { value: "500+", label: "Nigerian Retailers" },
  { value: "₦2B+", label: "Sales Processed" },
  { value: "99.9%", label: "Uptime" },
];

const TESTIMONIALS = [
  {
    name: "Adaeze Okonkwo",
    role: "Owner, FreshMart Superstore · Lagos",
    body: "RetailPulse transformed how we run our store. The P&L report alone saved us hours every month — we now know exactly where our money is going.",
    stars: 5,
  },
  {
    name: "Emeka Chukwu",
    role: "Manager, ChukwuMart Provisions · Abuja",
    body: "The inventory alerts are a lifesaver. We used to run out of fast-moving goods every week. Now we reorder on time every time.",
    stars: 5,
  },
  {
    name: "Fatima Aliyu",
    role: "Owner, Aliyu General Stores · Kano",
    body: "I love that everything is in Naira and the interface is simple. My staff learned the POS in under an hour. Best investment I've made for my business.",
    stars: 5,
  },
];

const FAQS = [
  {
    q: "Do I need a credit card to start the free trial?",
    a: "No. Your 10-day free trial starts the moment you sign up — no card required. You'll only be asked for payment details when you choose a plan after the trial.",
  },
  {
    q: "Can I use RetailPulse on my phone?",
    a: "Yes. RetailPulse is fully responsive and works on smartphones, tablets, and desktops. Your staff can use it at the till on any device.",
  },
  {
    q: "How is payment processed?",
    a: "All payments are handled securely by Paystack, Nigeria's leading payment gateway. You can pay with your debit card or via bank transfer.",
  },
  {
    q: "Can I add multiple staff with different access levels?",
    a: "Yes. You can create admin, manager, and staff accounts. Each level has appropriate access — staff can process sales, managers can view reports, and admins control everything.",
  },
  {
    q: "What happens to my data if I cancel?",
    a: "Your data is safe for 30 days after cancellation. You can export all your sales, inventory, and financial records as CSV at any time.",
  },
  {
    q: "Is there a limit on the number of sales transactions?",
    a: "No — all plans include unlimited sales transactions. The product limits only apply to the number of distinct products in your catalogue.",
  },
];

const FOOTER_LINKS = {
  Product: [
    { label: "Features", action: "features" },
    { label: "Pricing", action: "pricing" },
    { label: "Demo", action: "demo" },
    { label: "Changelog", href: "#" },
    { label: "Roadmap", href: "#" },
  ],
  Company: [
    { label: "About Us", action: "about" },
    { label: "Blog", action: "blog" },
    { label: "Careers", href: "#" },
    { label: "Press Kit", href: "#" },
    { label: "Partners", href: "#" },
  ],
  Support: [
    { label: "Help Centre", href: "#" },
    { label: "Contact Us", href: "#" },
    { label: "System Status", href: "#" },
    { label: "API Docs", href: "#" },
    { label: "Video Tutorials", href: "#" },
  ],
  Legal: [
    { label: "Privacy Policy", href: "#" },
    { label: "Terms of Service", href: "#" },
    { label: "Cookie Policy", href: "#" },
    { label: "Refund Policy", href: "#" },
    { label: "Security", href: "#" },
  ],
};

// ─── Small helpers ─────────────────────────────────────────────────────────

function TruckIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 18.75a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m3 0h6m-9 0H3.375a1.125 1.125 0 01-1.125-1.125V14.25m17.25 4.5a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m3 0h1.125c.621 0 1.129-.504 1.09-1.124a17.902 17.902 0 00-3.213-9.193 2.056 2.056 0 00-1.58-.86H14.25M16.5 18.75h-2.25m0-11.177v-.958c0-.568-.422-1.048-.987-1.106a48.554 48.554 0 00-10.026 0 1.106 1.106 0 00-.987 1.106v7.635m12-6.677v6.677m0 4.5v-4.5m0 0h-12" />
    </svg>
  );
}

function StarRating({ count }: { count: number }) {
  return (
    <div className="flex gap-0.5">
      {Array.from({ length: count }).map((_, i) => (
        <Star key={i} className="w-4 h-4 fill-amber-400 text-amber-400" />
      ))}
    </div>
  );
}

function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b border-border last:border-0">
      <button
        className="w-full flex items-center justify-between py-5 text-left gap-4"
        onClick={() => setOpen(!open)}
      >
        <span className="font-medium text-base">{q}</span>
        {open ? (
          <ChevronUp className="w-5 h-5 text-muted-foreground flex-shrink-0" />
        ) : (
          <ChevronDown className="w-5 h-5 text-muted-foreground flex-shrink-0" />
        )}
      </button>
      {open && (
        <p className="text-muted-foreground text-sm leading-relaxed pb-5 pr-8">{a}</p>
      )}
    </div>
  );
}

// ─── Page ──────────────────────────────────────────────────────────────────

export default function Landing() {
  const [email, setEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);

  const scrollTo = (id: string) =>
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });

  return (
    <div className="min-h-screen bg-background text-foreground">

      {/* ══ Sticky Nav ══════════════════════════════════════════════ */}
      <header className="sticky top-0 z-50 bg-background/95 backdrop-blur border-b border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-xl">
            <img src={LOGO} alt="RetailPulse" className="w-8 h-8 rounded-md object-cover" />
            <span>RetailPulse</span>
          </div>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-muted-foreground">
            <button onClick={() => scrollTo("features")} className="hover:text-foreground transition-colors">Features</button>
            <button onClick={() => scrollTo("pricing")} className="hover:text-foreground transition-colors">Pricing</button>
            <button onClick={() => scrollTo("testimonials")} className="hover:text-foreground transition-colors">Reviews</button>
            <button onClick={() => scrollTo("faq")} className="hover:text-foreground transition-colors">FAQ</button>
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

      {/* ══ Hero ════════════════════════════════════════════════════ */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/10 via-background to-background pointer-events-none" />
        <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-primary/5 rounded-full blur-3xl pointer-events-none -translate-y-1/2 translate-x-1/3" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 pt-24 pb-12 text-center">
          <h1 className="text-5xl sm:text-6xl lg:text-7xl font-bold tracking-tight leading-tight mb-6">
            The Smart POS for<br />
            <span className="text-primary">Modern Retailers</span>
          </h1>

          <p className="text-xl text-muted-foreground max-w-2xl mx-auto mb-10 leading-relaxed">
            Smart POS for modern retailers. Sell faster, track inventory, manage staff, and grow your business —
            all from one powerful dashboard built for Nigerian retail.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-12">
            <Link href={`${BASE}/signup`}>
              <Button size="lg" className="h-12 px-8 text-base gap-2">
                Start 10-Day Free Trial <ArrowRight className="w-4 h-4" />
              </Button>
            </Link>
            <Button size="lg" variant="outline" className="h-12 px-8 text-base" onClick={() => scrollTo("demo")}>
              Watch Demo
            </Button>
          </div>

          {/* Hero banner image */}
          <div className="relative max-w-4xl mx-auto rounded-2xl overflow-hidden shadow-2xl mb-14">
            <img
              src={heroImg}
              alt="Nigerian business owner using RetailPulsePOS terminal in a retail store"
              className="w-full h-auto object-cover"
              loading="eager"
            />
          </div>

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

      {/* ══ Features ════════════════════════════════════════════════ */}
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

          {/* Feature highlight image grid */}
          <div className="mt-16 grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { src: featureCloudImg, alt: "Business owner reviewing secure cloud dashboard with analytics", caption: "Secure Cloud Dashboard" },
              { src: featureReceiptImg, alt: "Cashier handing customer a receipt — smart receipts that boost sales", caption: "Smart Receipt Management" },
              { src: featureMobileImg, alt: "Entrepreneur using smartphone to manage store POS dashboard anywhere", caption: "Manage From Anywhere" },
              { src: featureJoinImg, alt: "Confident African retail business owner — join the future of retail", caption: "Join the Future of Retail" },
            ].map(img => (
              <div key={img.caption} className="group relative rounded-xl overflow-hidden shadow-md aspect-square">
                <img
                  src={img.src}
                  alt={img.alt}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  loading="lazy"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                <p className="absolute bottom-3 left-3 right-3 text-white text-sm font-semibold leading-snug">{img.caption}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ══ About Us ════════════════════════════════════════════════ */}
      <section id="about" className="py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="grid lg:grid-cols-2 gap-16 items-center">
            <div className="relative rounded-2xl overflow-hidden shadow-xl aspect-[4/3]">
              <img
                src={teamImg}
                alt="The diverse African tech team behind RetailPulsePOS smiling in the office"
                className="w-full h-full object-cover"
                loading="lazy"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-primary/30 to-transparent" />
              <div className="absolute bottom-6 left-6 right-6">
                <span className="inline-block bg-white/90 text-primary text-sm font-semibold px-4 py-2 rounded-full shadow">
                  Meet the Team Behind RetailPulsePOS
                </span>
              </div>
            </div>
            <div>
              <Badge className="mb-4">About Us</Badge>
              <h2 className="text-4xl font-bold tracking-tight mb-6">Built by retailers, for retailers</h2>
              <p className="text-muted-foreground text-lg mb-6 leading-relaxed">
                RetailPulsePOS was born out of frustration with slow, expensive, and foreign-built POS systems that
                don't understand Nigerian retail. Our team of engineers and retail operators built a system that
                speaks your language — in Naira, in your workflow, for your business.
              </p>
              <p className="text-muted-foreground text-lg mb-8 leading-relaxed">
                From boutiques in Lagos to provisions stores in Kano, we're on a mission to give every Nigerian
                retailer the tools that were previously only available to big chains.
              </p>
              <div className="grid grid-cols-2 gap-6">
                {[
                  { value: "2023", label: "Founded" },
                  { value: "500+", label: "Active Stores" },
                  { value: "₦2B+", label: "Sales Processed" },
                  { value: "24/7", label: "Support Available" },
                ].map(s => (
                  <div key={s.label} className="bg-muted/40 rounded-xl p-4 border border-border">
                    <div className="text-2xl font-bold text-primary">{s.value}</div>
                    <div className="text-sm text-muted-foreground mt-0.5">{s.label}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ══ Why RetailPulse ═════════════════════════════════════════ */}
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
                  { icon: Store, text: "Multi-store ready with fully isolated store data" },
                  { icon: Star, text: "Loyalty points and per-customer discount management" },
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

            {/* Mock dashboard */}
            <div className="bg-muted/50 rounded-2xl p-8 border border-border">
              <div className="space-y-4">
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
                  {[
                    ["Indomie Noodles", "x140", "₦56,000"],
                    ["Zobo Drink 50cl", "x96", "₦28,800"],
                    ["Semovita 2kg", "x73", "₦43,800"],
                  ].map(([name, qty, rev]) => (
                    <div key={name} className="flex items-center justify-between py-1.5 border-b border-border/40 last:border-0">
                      <span className="text-sm">{name}</span>
                      <span className="text-xs text-muted-foreground">{qty}</span>
                      <span className="text-xs font-medium">{rev}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ══ Pricing ═════════════════════════════════════════════════ */}
      <section id="pricing" className="py-24 bg-muted/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold tracking-tight mb-4">Simple, transparent pricing</h2>
            <p className="text-muted-foreground text-lg">
              All plans start with a 10-day free trial. No credit card required to begin.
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

          {/* Pricing footnote */}
          <p className="text-center text-sm text-muted-foreground mt-10">
            All prices are in Nigerian Naira (₦) and billed monthly. Annual billing available — save up to 20%.
            Payments processed securely by <span className="font-medium text-foreground">Paystack</span>.
          </p>
        </div>
      </section>

      {/* ══ Testimonials ════════════════════════════════════════════ */}
      <section id="testimonials" className="py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold tracking-tight mb-4">Trusted by retailers across Nigeria</h2>
            <p className="text-muted-foreground text-lg">
              Hear from store owners who transformed their business with RetailPulse.
            </p>
          </div>

          {/* Customer spotlight — two photo cards */}
          <div className="grid md:grid-cols-2 gap-8 mb-12">
            {[
              {
                img: testimonialImg1,
                name: "Olaide Ajayi",
                role: "Owner, TinyTrendyKiddies Fashion · Lagos",
                body: "RetailPulse made stock management effortless. I can see exactly what's selling, reorder fast-moving items, and my end-of-month reports now take minutes instead of hours.",
                stars: 5,
              },
              {
                img: testimonialImg2,
                name: "Ngozi Eze",
                role: "Owner, Ngozi Boutique · Port Harcourt",
                body: "The POS is so smooth — my cashiers picked it up in under an hour. I love getting daily revenue summaries and low-stock alerts without having to check manually.",
                stars: 5,
              },
            ].map(t => (
              <div key={t.name} className="bg-muted/40 rounded-2xl border border-border overflow-hidden flex flex-col sm:flex-row">
                <div className="sm:w-44 flex-shrink-0 aspect-square sm:aspect-auto">
                  <img
                    src={t.img}
                    alt={`${t.name} — happy RetailPulse customer`}
                    className="w-full h-full object-cover object-top"
                    loading="lazy"
                  />
                </div>
                <div className="p-6 flex flex-col gap-3 flex-1">
                  <StarRating count={t.stars} />
                  <p className="text-muted-foreground leading-relaxed flex-1 text-sm">"{t.body}"</p>
                  <div>
                    <div className="font-semibold">{t.name}</div>
                    <div className="text-sm text-muted-foreground">{t.role}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Regular text testimonials */}
          <div className="grid md:grid-cols-3 gap-8">
            {TESTIMONIALS.map(t => (
              <div key={t.name} className="bg-muted/40 rounded-2xl p-8 border border-border flex flex-col gap-4">
                <StarRating count={t.stars} />
                <p className="text-muted-foreground leading-relaxed flex-1">"{t.body}"</p>
                <div>
                  <div className="font-semibold">{t.name}</div>
                  <div className="text-sm text-muted-foreground">{t.role}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ══ Demo ════════════════════════════════════════════════════ */}
      <section id="demo" className="py-24 bg-muted/30">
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

      {/* ══ FAQ ═════════════════════════════════════════════════════ */}
      <section id="faq" className="py-24">
        <div className="max-w-3xl mx-auto px-4 sm:px-6">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold tracking-tight mb-4">Frequently asked questions</h2>
            <p className="text-muted-foreground text-lg">
              Everything you need to know before getting started.
            </p>
          </div>
          <div className="bg-background border border-border rounded-2xl px-8">
            {FAQS.map(faq => (
              <FaqItem key={faq.q} q={faq.q} a={faq.a} />
            ))}
          </div>
          <p className="text-center text-muted-foreground text-sm mt-8">
            Still have questions?{" "}
            <a href="mailto:support@retailpulsepos.com" className="text-primary font-medium hover:underline">
              Email our support team
            </a>
            {" "}or{" "}
            <a href="https://wa.me/2349040460813" target="_blank" rel="noopener noreferrer" className="text-green-600 font-medium hover:underline">
              chat on WhatsApp
            </a>
          </p>
        </div>
      </section>

      {/* ══ Blog / Updates ══════════════════════════════════════════ */}
      <section id="blog" className="py-24 bg-muted/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="text-center mb-12">
            <Badge className="mb-4">Retail Tips & Updates</Badge>
            <h2 className="text-4xl font-bold tracking-tight mb-4">From the RetailPulse blog</h2>
            <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
              Practical guides, seasonal strategies, and product news to help you run a smarter store.
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
            {/* Photo blog cards */}
            {[
              {
                img: holidayImg1,
                date: "November 2024",
                tag: "Seasonal Strategy",
                title: "How to prepare your POS for the Christmas rush",
                excerpt: "Stock up, staff up, and set up automatic reorder alerts before the festive season hits. Here's your 5-step holiday readiness checklist.",
              },
              {
                img: holidayImg2,
                date: "December 2024",
                tag: "Business Growth",
                title: "Turn festive foot traffic into repeat customers",
                excerpt: "The holidays bring new shoppers to your store. Learn how to use RetailPulse's loyalty features to convert them into year-round regulars.",
              },
            ].map(post => (
              <div key={post.title} className="bg-background rounded-2xl border border-border overflow-hidden hover:shadow-md transition-shadow flex flex-col">
                <div className="aspect-video overflow-hidden">
                  <img
                    src={post.img}
                    alt={post.title}
                    className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                    loading="lazy"
                  />
                </div>
                <div className="p-6 flex flex-col gap-3 flex-1">
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary" className="text-xs">{post.tag}</Badge>
                    <span className="text-xs text-muted-foreground">{post.date}</span>
                  </div>
                  <h3 className="font-semibold text-lg leading-snug">{post.title}</h3>
                  <p className="text-muted-foreground text-sm leading-relaxed flex-1">{post.excerpt}</p>
                  <a href="mailto:hello@retailpulsepos.com" className="text-primary text-sm font-medium hover:underline inline-flex items-center gap-1">
                    Read more <ArrowRight className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            ))}

            {/* Text-only "newsletter" card */}
            <div className="bg-primary rounded-2xl p-8 flex flex-col justify-between text-primary-foreground">
              <div>
                <Badge className="mb-4 bg-white/20 text-white border-0 hover:bg-white/30">Newsletter</Badge>
                <h3 className="text-2xl font-bold mb-3 leading-snug">Get retail tips in your inbox</h3>
                <p className="text-primary-foreground/80 text-sm leading-relaxed mb-6">
                  Join 1,000+ Nigerian store owners who receive our weekly round-up of retail strategies,
                  product updates, and growth ideas.
                </p>
              </div>
              <Link href={`${BASE}/signup`}>
                <Button className="w-full bg-white text-primary hover:bg-white/90" size="lg">
                  Start Free Trial → Get Tips
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ══ CTA Banner ══════════════════════════════════════════════ */}
      <section className="py-20 bg-primary text-primary-foreground">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center">
          <h2 className="text-4xl font-bold tracking-tight mb-4">Ready to grow your retail business?</h2>
          <p className="text-primary-foreground/80 text-lg mb-8">
            Join hundreds of Nigerian retailers using RetailPulse to run smarter stores.
            Start your free 10-day trial today — no credit card needed.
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

      {/* ══ Newsletter ══════════════════════════════════════════════ */}
      <section className="py-16 border-b border-border bg-muted/20">
        <div className="max-w-2xl mx-auto px-4 sm:px-6 text-center">
          <Mail className="w-8 h-8 text-primary mx-auto mb-4" />
          <h3 className="text-2xl font-bold mb-2">Stay in the loop</h3>
          <p className="text-muted-foreground mb-6">
            Get product updates, retail tips, and early access to new features — delivered to your inbox.
          </p>
          {subscribed ? (
            <div className="flex items-center justify-center gap-2 text-emerald-600 font-medium">
              <CheckCircle2 className="w-5 h-5" />
              You're subscribed! We'll be in touch soon.
            </div>
          ) : (
            <form
              className="flex flex-col sm:flex-row gap-3 max-w-md mx-auto"
              onSubmit={e => { e.preventDefault(); if (email) setSubscribed(true); }}
            >
              <Input
                type="email"
                placeholder="Enter your email address"
                value={email}
                onChange={e => setEmail(e.target.value)}
                className="h-11 flex-1"
                required
              />
              <Button type="submit" className="h-11 px-6 whitespace-nowrap">
                Subscribe
              </Button>
            </form>
          )}
          <p className="text-xs text-muted-foreground mt-3">No spam, ever. Unsubscribe at any time.</p>
        </div>
      </section>

      {/* ══ Footer ══════════════════════════════════════════════════ */}
      <footer className="bg-background pt-16 pb-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">

          {/* Top: brand + columns */}
          <div className="grid grid-cols-2 md:grid-cols-6 gap-10 pb-12 border-b border-border">

            {/* Brand column */}
            <div className="col-span-2">
              <div className="flex items-center gap-2 font-bold text-xl mb-4">
                <img src={LOGO} alt="RetailPulse" className="w-8 h-8 rounded-md object-cover" />
                RetailPulse
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed mb-5">
                Smart POS for modern Nigerian retailers. Sell, track, manage, and grow —
                all from one dashboard. From ₦7,500/month.
              </p>

              {/* Contact info */}
              <ul className="space-y-2 text-sm text-muted-foreground mb-6">
                <li className="flex items-center gap-2">
                  <Mail className="w-3.5 h-3.5 text-primary" />
                  <a href="mailto:hello@retailpulsepos.com" className="hover:text-foreground transition-colors">hello@retailpulsepos.com</a>
                </li>
                <li className="flex items-center gap-2">
                  <Mail className="w-3.5 h-3.5 text-primary" />
                  <a href="mailto:support@retailpulsepos.com" className="hover:text-foreground transition-colors">support@retailpulsepos.com</a>
                </li>
                <li className="flex items-center gap-2">
                  <Phone className="w-3.5 h-3.5 text-primary" />
                  <a href="tel:+2349040460813" className="hover:text-foreground transition-colors">+234 904 046 0813</a>
                </li>
              </ul>

              {/* Social icons */}
              <div className="flex items-center gap-3">
                {[
                  { icon: Twitter, label: "Twitter / X" },
                  { icon: Facebook, label: "Facebook" },
                  { icon: Instagram, label: "Instagram" },
                  { icon: Linkedin, label: "LinkedIn" },
                  { icon: MessageCircle, label: "WhatsApp" },
                ].map(s => (
                  <a
                    key={s.label}
                    href="#"
                    aria-label={s.label}
                    className="w-8 h-8 rounded-full bg-muted flex items-center justify-center hover:bg-primary hover:text-primary-foreground transition-colors text-muted-foreground"
                  >
                    <s.icon className="w-4 h-4" />
                  </a>
                ))}
              </div>
            </div>

            {/* Link columns */}
            {Object.entries(FOOTER_LINKS).map(([heading, links]) => (
              <div key={heading}>
                <h4 className="font-semibold text-sm mb-4">{heading}</h4>
                <ul className="space-y-2.5">
                  {links.map(link => (
                    <li key={link.label}>
                      {"action" in link ? (
                        <button
                          onClick={() => scrollTo(link.action!)}
                          className="text-sm text-muted-foreground hover:text-foreground transition-colors"
                        >
                          {link.label}
                        </button>
                      ) : (
                        <a href={link.href} className="text-sm text-muted-foreground hover:text-foreground transition-colors">
                          {link.label}
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          {/* Bottom bar */}
          <div className="py-6 flex flex-col sm:flex-row items-center justify-between gap-4">
            <p className="text-sm text-muted-foreground">
              © 2026 RetailPulse Technologies Ltd. All rights reserved. RC 1234567. Made with ❤️ in Nigeria 🇳🇬
            </p>
            <div className="flex items-center gap-4">
              <span className="text-xs text-muted-foreground">Payments secured by</span>
              <div className="flex items-center gap-1.5 px-3 py-1.5 bg-muted rounded-md">
                <Shield className="w-3.5 h-3.5 text-emerald-500" />
                <span className="text-xs font-semibold">Paystack</span>
              </div>
              <div className="flex items-center gap-1.5 px-3 py-1.5 bg-muted rounded-md">
                <Shield className="w-3.5 h-3.5 text-blue-500" />
                <span className="text-xs font-semibold">SSL Secured</span>
              </div>
            </div>
          </div>
        </div>
      </footer>

      {/* ── Floating WhatsApp button ── */}
      <a
        href="https://wa.me/2349040460813"
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat with us on WhatsApp"
        className="fixed bottom-6 right-6 z-50 flex items-center gap-2 bg-green-500 hover:bg-green-600 text-white rounded-full shadow-lg px-4 py-3 transition-all hover:scale-105 group"
      >
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5 flex-shrink-0">
          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/>
          <path d="M12 0C5.373 0 0 5.373 0 12c0 2.123.554 4.112 1.523 5.84L.057 23.57a.5.5 0 0 0 .611.611l5.73-1.466A11.943 11.943 0 0 0 12 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 21.9a9.887 9.887 0 0 1-5.031-1.373l-.36-.214-3.733.955.972-3.648-.234-.374A9.857 9.857 0 0 1 2.1 12C2.1 6.534 6.534 2.1 12 2.1S21.9 6.534 21.9 12 17.466 21.9 12 21.9z"/>
        </svg>
        <span className="text-sm font-medium whitespace-nowrap overflow-hidden max-w-0 group-hover:max-w-xs transition-all duration-300">Chat with us</span>
      </a>

    </div>
  );
}
