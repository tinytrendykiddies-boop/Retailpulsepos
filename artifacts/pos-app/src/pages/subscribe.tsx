import { useState, useEffect } from "react";
import { useAuth } from "@/context/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CheckCircle, Loader2, BarChart3, AlertTriangle, Crown, Zap, Sparkles } from "lucide-react";
import { useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";

const PLANS = [
  {
    id: "basic",
    name: "Basic",
    price: 7500,
    description: "Perfect for small shops",
    features: [
      "1,500 product limit",
      "Sales & Inventory",
      "P&L Reports",
      "Basic Reports",
      "1 Staff Account",
      "1,500-product CSV import",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    price: 12000,
    description: "For growing businesses",
    features: [
      "2,500 product limit",
      "Full POS Features",
      "P&L Analytics",
      "5 Staff Accounts",
      "2,500-product CSV import",
    ],
    popular: true,
  },
  {
    id: "enterprise",
    name: "Enterprise",
    price: 28000,
    description: "For large operations",
    features: [
      "Unlimited products",
      "Unlimited Staff",
      "Unlimited CSV/Excel Import",
      "Attendance Tracking",
      "Checklist Management",
      "PDF/Excel Export",
      "Advanced Analytics",
      "Email Notifications",
      "Multi-Branch Management",
      "Priority Support",
    ],
    enterprise: true,
  },
];

const PLAN_UPGRADE: Record<string, string> = { basic: "Pro", pro: "Enterprise", enterprise: "Enterprise" };

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

export default function Subscribe() {
  const { store, refetch } = useAuth();
  const [, setLocation] = useLocation();
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [billingCycle, setBillingCycle] = useState<"monthly" | "quarterly" | "annual">("monthly");
  const [upgraded, setUpgraded] = useState<string | null>(null);

  const { data: promo } = useQuery<{ total: number; count: number; remaining: number }>({
    queryKey: ["annual-promo"],
    queryFn: async () => {
      const res = await fetch(`${BASE}/api/subscriptions/annual-promo`);
      return res.json();
    },
    staleTime: 60_000,
  });

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const reference = params.get("reference");
    if (reference) verifyPayment(reference);
  }, []);

  const verifyPayment = async (reference: string) => {
    setLoading("verifying");
    try {
      const res = await fetch(`${BASE}/api/subscriptions/verify/${reference}`, { credentials: "include" });
      const data = await res.json();
      if (res.ok) {
        await refetch();
        if (data.upgraded) {
          setUpgraded(data.plan);
          setTimeout(() => setLocation("/"), 3500);
        } else {
          setLocation("/");
        }
      } else {
        setError(data.error || "Payment verification failed");
      }
    } catch {
      setError("Verification failed. Please contact support.");
    } finally {
      setLoading(null);
    }
  };

  const handleSubscribe = async (planId: string) => {
    setLoading(planId); setError("");
    try {
      const callbackUrl = `${window.location.origin}${BASE}/subscribe`;
      const res = await fetch(`${BASE}/api/subscriptions/initialize`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ planId, callbackUrl, billingCycle }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error || "Failed to initialize payment"); return; }
      window.location.href = data.authorizationUrl;
    } catch {
      setError("Payment initialization failed. Please try again.");
    } finally {
      setLoading(null);
    }
  };

  const trialEndsAt = store?.trialEndsAt ? new Date(store.trialEndsAt) : null;
  const trialExpired = trialEndsAt && trialEndsAt < new Date();
  const trialDays = trialEndsAt && !trialExpired
    ? Math.ceil((trialEndsAt.getTime() - Date.now()) / 86400000)
    : 0;

  const quarterlyPrice = (monthly: number) => monthly * 3;
  const annualPrice = (monthly: number) => monthly * 10;
  const annualSaving = (monthly: number) => monthly * 2;
  const spotsLeft = promo?.remaining ?? 0;
  const promoActive = spotsLeft > 0;

  if (loading === "verifying") {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 to-indigo-950 flex flex-col items-center justify-center p-6">
        <div className="flex flex-col items-center gap-4 py-16">
          <Loader2 className="w-10 h-10 animate-spin text-indigo-400" />
          <p className="text-slate-300">Verifying your payment...</p>
        </div>
      </div>
    );
  }

  if (upgraded) {
    const upgradedPlanName = PLANS.find(p => p.id === upgraded)?.name ?? upgraded;
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 to-indigo-950 flex flex-col items-center justify-center p-6">
        <div className="flex flex-col items-center gap-4 py-16 text-center max-w-md">
          <div className="w-16 h-16 bg-amber-500/20 rounded-full flex items-center justify-center">
            <Sparkles className="w-8 h-8 text-amber-400" />
          </div>
          <h2 className="text-2xl font-bold text-white">You're an Early Bird! 🎉</h2>
          <p className="text-slate-300 text-lg">
            You've been <strong className="text-amber-300">upgraded to {upgradedPlanName}</strong> for free — as one of our first 100 annual subscribers!
          </p>
          <p className="text-slate-400 text-sm">Redirecting you to your dashboard…</p>
          <Loader2 className="w-6 h-6 animate-spin text-indigo-400 mt-2" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 to-indigo-950 flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-5xl">
        <div className="flex items-center justify-center gap-3 mb-8">
          <img src={`${import.meta.env.BASE_URL}logo.png`} alt="RetailPulse" className="w-10 h-10 rounded-xl object-cover" />
          <span className="text-2xl font-bold text-white">RetailPulse</span>
        </div>

        <div className="text-center mb-6">
          {trialExpired ? (
            <>
              <div className="inline-flex items-center gap-2 bg-amber-500/20 text-amber-300 px-4 py-2 rounded-full text-sm mb-4">
                <AlertTriangle className="w-4 h-4" />
                Your 10-day free trial has ended
              </div>
              <h1 className="text-3xl font-bold text-white mb-2">Choose a plan to continue</h1>
              <p className="text-slate-400">Your data is safe — subscribe to regain full access.</p>
            </>
          ) : trialDays > 0 ? (
            <>
              <div className="inline-flex items-center gap-2 bg-emerald-500/20 text-emerald-300 px-4 py-2 rounded-full text-sm mb-4">
                <CheckCircle className="w-4 h-4" />
                {trialDays} day{trialDays !== 1 ? "s" : ""} left in your free trial
              </div>
              <h1 className="text-3xl font-bold text-white mb-2">Upgrade your plan</h1>
              <p className="text-slate-400">Unlock more features and scale your business.</p>
            </>
          ) : (
            <>
              <h1 className="text-3xl font-bold text-white mb-2">Choose your plan</h1>
              <p className="text-slate-400">All plans include a 10-day free trial.</p>
            </>
          )}
        </div>

        {/* Billing cycle toggle */}
        <div className="flex items-center justify-center mb-6">
          <div className="inline-flex items-center bg-slate-800 rounded-xl p-1 gap-1">
            <button
              onClick={() => setBillingCycle("monthly")}
              className={`px-5 py-2 rounded-lg text-sm font-medium transition-all ${
                billingCycle === "monthly"
                  ? "bg-white text-slate-900 shadow"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              Monthly
            </button>
            <button
              onClick={() => setBillingCycle("quarterly")}
              className={`px-5 py-2 rounded-lg text-sm font-medium transition-all flex items-center gap-2 ${
                billingCycle === "quarterly"
                  ? "bg-white text-slate-900 shadow"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              Quarterly
            </button>
            <button
              onClick={() => setBillingCycle("annual")}
              className={`px-5 py-2 rounded-lg text-sm font-medium transition-all flex items-center gap-2 ${
                billingCycle === "annual"
                  ? "bg-white text-slate-900 shadow"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              Annual
              <span className="bg-emerald-500 text-white text-xs px-1.5 py-0.5 rounded-full">
                Save 17%
              </span>
            </button>
          </div>
        </div>

        {/* Early bird promo banner */}
        {billingCycle === "annual" && promoActive && (
          <div className="max-w-2xl mx-auto mb-6 flex items-start gap-3 bg-amber-500/15 border border-amber-500/30 rounded-xl px-5 py-4">
            <Zap className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-amber-300 font-semibold text-sm">Early Bird Offer — {spotsLeft} of 100 spots left</p>
              <p className="text-amber-200/80 text-sm mt-0.5">
                The first 100 annual subscribers get automatically <strong>upgraded to the next plan</strong> for free. Basic → Pro, Pro → Enterprise.
              </p>
            </div>
          </div>
        )}
        {billingCycle === "annual" && !promoActive && (
          <div className="max-w-2xl mx-auto mb-6 text-center text-slate-400 text-sm">
            Early bird spots are all taken — but you still save 17% with annual billing!
          </div>
        )}

        {error && (
          <div className="max-w-lg mx-auto mb-6 bg-destructive/20 text-red-300 px-4 py-3 rounded-lg text-sm text-center">{error}</div>
        )}

        <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-6 mb-8">
          {PLANS.map(plan => {
            const displayPrice =
              billingCycle === "annual" ? annualPrice(plan.price) :
              billingCycle === "quarterly" ? quarterlyPrice(plan.price) :
              plan.price;
            const saving = billingCycle === "annual" ? annualSaving(plan.price) : 0;
            const upgradeLabel = billingCycle === "annual" && promoActive ? PLAN_UPGRADE[plan.id] : null;

            return (
              <Card
                key={plan.id}
                className={`relative ${
                  plan.popular
                    ? "border-2 border-primary shadow-lg shadow-primary/20"
                    : plan.enterprise
                    ? "border-2 border-amber-400 shadow-lg shadow-amber-400/20"
                    : ""
                }`}
              >
                {plan.popular && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                    <Badge className="bg-primary text-white px-3">Most Popular</Badge>
                  </div>
                )}
                {plan.enterprise && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                    <Badge className="bg-amber-500 text-white px-3 gap-1"><Crown className="w-3 h-3" /> Enterprise</Badge>
                  </div>
                )}

                <CardHeader>
                  <CardTitle className="text-xl">{plan.name}</CardTitle>
                  <CardDescription>{plan.description}</CardDescription>
                  <div className="mt-2">
                    <div className="flex items-end gap-1.5">
                      <span className="text-3xl font-bold">₦{displayPrice.toLocaleString("en-NG")}</span>
                      <span className="text-muted-foreground text-sm pb-0.5">
                        {billingCycle === "annual" ? "/year" : billingCycle === "quarterly" ? "/quarter" : "/month"}
                      </span>
                    </div>
                    {billingCycle === "annual" && (
                      <p className="text-emerald-600 text-xs mt-1 font-medium">
                        Save ₦{saving.toLocaleString("en-NG")}/year · 2 months free
                      </p>
                    )}
                    {billingCycle === "quarterly" && (
                      <p className="text-slate-400 text-xs mt-1">
                        ₦{plan.price.toLocaleString("en-NG")}/mo · billed every 3 months
                      </p>
                    )}
                  </div>
                </CardHeader>

                <CardContent className="space-y-4">
                  {upgradeLabel && upgradeLabel !== plan.name && (
                    <div className="flex items-center gap-1.5 bg-amber-500/10 border border-amber-500/20 rounded-lg px-3 py-2 text-xs text-amber-700 dark:text-amber-300 font-medium">
                      <Sparkles className="w-3.5 h-3.5 shrink-0" />
                      Early Bird: you'll get <strong>{upgradeLabel}</strong> free!
                    </div>
                  )}
                  <ul className="space-y-2">
                    {plan.features.map(f => (
                      <li key={f} className="flex items-center gap-2 text-sm">
                        <CheckCircle className={`w-4 h-4 flex-shrink-0 ${plan.enterprise ? "text-amber-500" : "text-emerald-500"}`} />
                        {f}
                      </li>
                    ))}
                  </ul>
                  <Button
                    className={`w-full ${plan.enterprise ? "bg-amber-500 hover:bg-amber-600 text-white" : ""}`}
                    variant={plan.popular ? "default" : "outline"}
                    onClick={() => handleSubscribe(plan.id)}
                    disabled={!!loading}
                  >
                    {loading === plan.id ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                    {plan.enterprise
                      ? <><Crown className="w-4 h-4 mr-1" /> Subscribe</>
                      : billingCycle === "annual"
                      ? "Subscribe Annually"
                      : billingCycle === "quarterly"
                      ? "Subscribe Quarterly"
                      : "Subscribe with Paystack"}
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>

        <div className="text-center text-slate-400 text-sm">
          Secure payments powered by Paystack · {billingCycle === "annual" ? "Billed once per year" : billingCycle === "quarterly" ? "Billed every 3 months" : "Cancel anytime"}
        </div>
      </div>
    </div>
  );
}
