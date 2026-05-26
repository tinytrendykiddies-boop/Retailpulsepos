import { useState } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/context/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2, CheckCircle, RefreshCw, Eye, EyeOff, Copy, Check, ArrowLeft, ArrowRight } from "lucide-react";
import { Link } from "wouter";
import { BUSINESS_TYPE_LIST, type BusinessType } from "@/lib/business-types";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
const LOGO = `${import.meta.env.BASE_URL}logo.png`;

function generatePassword(length = 12): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghjkmnpqrstuvwxyz";
  const digits = "23456789";
  const special = "!@#$%&";
  const all = upper + lower + digits + special;
  const required = [
    upper[Math.floor(Math.random() * upper.length)],
    lower[Math.floor(Math.random() * lower.length)],
    digits[Math.floor(Math.random() * digits.length)],
    special[Math.floor(Math.random() * special.length)],
  ];
  const rest = Array.from({ length: length - 4 }, () => all[Math.floor(Math.random() * all.length)]);
  return [...required, ...rest].sort(() => Math.random() - 0.5).join("");
}

function PasswordStrength({ password }: { password: string }) {
  const checks = [
    { label: "8+ chars", ok: password.length >= 8 },
    { label: "Uppercase", ok: /[A-Z]/.test(password) },
    { label: "Number", ok: /\d/.test(password) },
    { label: "Special", ok: /[^a-zA-Z0-9]/.test(password) },
  ];
  const score = checks.filter(c => c.ok).length;
  const color = score <= 1 ? "bg-destructive" : score === 2 ? "bg-amber-500" : score === 3 ? "bg-yellow-400" : "bg-emerald-500";
  return (
    <div className="mt-2 space-y-1">
      <div className="flex gap-1">
        {[1, 2, 3, 4].map(i => (
          <div key={i} className={`h-1 flex-1 rounded-full ${i <= score ? color : "bg-muted"}`} />
        ))}
      </div>
      <div className="flex gap-3">
        {checks.map(c => (
          <span key={c.label} className={`text-xs ${c.ok ? "text-emerald-600" : "text-muted-foreground"}`}>
            {c.ok ? "✓" : "○"} {c.label}
          </span>
        ))}
      </div>
    </div>
  );
}

export default function Signup() {
  const [, setLocation] = useLocation();
  const { refetch } = useAuth();
  const [step, setStep] = useState<1 | 2>(1);
  const [businessType, setBusinessType] = useState<BusinessType | "">("");
  const [form, setForm] = useState({ storeName: "", name: "", email: "", password: "", confirmPassword: "", referralCode: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleGenerate = () => {
    const pwd = generatePassword(14);
    setForm(p => ({ ...p, password: pwd, confirmPassword: pwd }));
    setShowPassword(true);
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(form.password);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (form.password !== form.confirmPassword) { setError("Passwords do not match"); return; }
    if (form.password.length < 8) { setError("Password must be at least 8 characters"); return; }
    setLoading(true);
    try {
      const res = await fetch(`${BASE}/api/auth/signup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          storeName: form.storeName,
          name: form.name,
          email: form.email,
          password: form.password,
          businessType: businessType || undefined,
          referralCode: form.referralCode.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error || "Signup failed"); return; }
      await refetch();
      setLocation("/");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const selectedConfig = businessType ? BUSINESS_TYPE_LIST.find(b => b.type === businessType) : null;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 to-indigo-950 flex items-center justify-center p-4">
      <div className="w-full max-w-4xl">

        {/* Step 1: Choose business type */}
        {step === 1 && (
          <div className="text-center">
            <div className="flex items-center justify-center gap-3 mb-8">
              <img src={LOGO} alt="RetailPulse" className="w-10 h-10 rounded-xl object-cover" />
              <span className="text-2xl font-bold text-white">RetailPulse</span>
            </div>
            <h1 className="text-3xl font-bold text-white mb-2">What type of business do you run?</h1>
            <p className="text-slate-400 mb-8">We'll personalise your dashboard and tools for your industry.</p>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
              {BUSINESS_TYPE_LIST.map(bt => (
                <button
                  key={bt.type}
                  onClick={() => setBusinessType(bt.type)}
                  className={`group relative rounded-2xl border-2 p-5 text-left transition-all ${
                    businessType === bt.type
                      ? `border-white bg-white/20`
                      : "border-white/10 bg-white/5 hover:border-white/30 hover:bg-white/10"
                  }`}
                >
                  {businessType === bt.type && (
                    <div className="absolute top-3 right-3">
                      <CheckCircle className="w-5 h-5 text-white" />
                    </div>
                  )}
                  <div className="text-3xl mb-3">{bt.emoji}</div>
                  <div className="font-bold text-white text-base mb-1">{bt.label}</div>
                  <div className="text-slate-400 text-xs leading-relaxed">{bt.tagline}</div>
                </button>
              ))}
              <button
                onClick={() => { setBusinessType(""); setStep(2); }}
                className="rounded-2xl border-2 border-dashed border-white/10 bg-transparent p-5 text-left hover:border-white/20 hover:bg-white/5 transition-all"
              >
                <div className="text-3xl mb-3">⚙️</div>
                <div className="font-bold text-white text-base mb-1">Other / Skip</div>
                <div className="text-slate-400 text-xs leading-relaxed">Set up your store without a specific template</div>
              </button>
            </div>

            <Button
              size="lg"
              className="gap-2 px-8"
              disabled={!businessType}
              onClick={() => businessType && setStep(2)}
            >
              Continue <ArrowRight className="w-4 h-4" />
            </Button>
            <p className="mt-4 text-sm text-slate-500">
              Already have an account?{" "}
              <Link href="/login" className="text-indigo-400 hover:underline">Sign in</Link>
            </p>
          </div>
        )}

        {/* Step 2: Fill in details */}
        {step === 2 && (
          <div className="grid md:grid-cols-2 gap-8 items-start">
            {/* Left branding */}
            <div className="hidden md:block pt-4">
              <div className="flex items-center gap-3 mb-6">
                <img src={LOGO} alt="RetailPulse" className="w-10 h-10 rounded-xl object-cover" />
                <span className="text-2xl font-bold text-white">RetailPulse</span>
              </div>
              {selectedConfig ? (
                <div>
                  <div className="text-4xl mb-3">{selectedConfig.emoji}</div>
                  <h2 className="text-2xl font-bold text-white mb-2">{selectedConfig.label}</h2>
                  <p className="text-slate-400 mb-6">{selectedConfig.description}</p>
                </div>
              ) : (
                <div>
                  <h2 className="text-3xl font-bold text-white mb-3">Run your store smarter.</h2>
                  <p className="text-slate-400 mb-6">The complete POS & inventory management system for Nigerian retailers.</p>
                </div>
              )}
              <div className="space-y-3">
                {["10-day free trial", "No credit card required", "Full access to all features", "Cancel anytime"].map(f => (
                  <div key={f} className="flex items-center gap-3 text-slate-300">
                    <CheckCircle className="w-5 h-5 text-emerald-400 flex-shrink-0" />
                    <span>{f}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Right form */}
            <div>
              <button
                onClick={() => setStep(1)}
                className="flex items-center gap-1.5 text-slate-400 hover:text-white text-sm mb-5 transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                {selectedConfig ? `Change from ${selectedConfig.shortLabel}` : "Choose business type"}
              </button>

              <Card>
                <CardHeader>
                  <CardTitle className="text-xl flex items-center gap-2">
                    {selectedConfig && <span>{selectedConfig.emoji}</span>}
                    Create your store
                  </CardTitle>
                  <CardDescription>
                    {selectedConfig
                      ? `Setting up your ${selectedConfig.label} store — 10-day free trial`
                      : "Start your 10-day free trial — no credit card needed"}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                      <label className="text-sm font-medium">Store Name</label>
                      <Input
                        placeholder={selectedConfig ? `${selectedConfig.shortLabel} Store Name` : "My Awesome Store"}
                        value={form.storeName}
                        onChange={e => setForm(p => ({ ...p, storeName: e.target.value }))}
                        required className="mt-1"
                      />
                    </div>
                    <div>
                      <label className="text-sm font-medium">Your Name</label>
                      <Input
                        placeholder="John Doe"
                        value={form.name}
                        onChange={e => setForm(p => ({ ...p, name: e.target.value }))}
                        required className="mt-1"
                      />
                    </div>
                    <div>
                      <label className="text-sm font-medium">Email</label>
                      <Input
                        type="email"
                        placeholder="you@yourstore.com"
                        value={form.email}
                        onChange={e => setForm(p => ({ ...p, email: e.target.value }))}
                        required className="mt-1" autoComplete="email"
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-sm font-medium">Password</label>
                        <Button type="button" variant="ghost" size="sm" className="h-6 text-xs gap-1 text-primary" onClick={handleGenerate}>
                          <RefreshCw className="w-3 h-3" /> Generate
                        </Button>
                      </div>
                      <div className="relative">
                        <Input
                          type={showPassword ? "text" : "password"}
                          placeholder="Min 8 characters"
                          value={form.password}
                          onChange={e => setForm(p => ({ ...p, password: e.target.value }))}
                          required autoComplete="new-password" className="pr-20 font-mono"
                        />
                        <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                          {form.password && (
                            <button type="button" onClick={handleCopy} className="text-muted-foreground hover:text-foreground p-1 rounded">
                              {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                            </button>
                          )}
                          <button type="button" onClick={() => setShowPassword(v => !v)} className="text-muted-foreground hover:text-foreground p-1 rounded">
                            {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </div>
                      {form.password && <PasswordStrength password={form.password} />}
                    </div>
                    <div>
                      <label className="text-sm font-medium">Confirm Password</label>
                      <Input
                        type="password" placeholder="Repeat password"
                        value={form.confirmPassword}
                        onChange={e => setForm(p => ({ ...p, confirmPassword: e.target.value }))}
                        required autoComplete="new-password" className="mt-1"
                      />
                    </div>

                    <div>
                      <label className="text-sm font-medium">Referral Code <span className="text-muted-foreground font-normal">(optional)</span></label>
                      <Input
                        placeholder="e.g. TINYT7K"
                        value={form.referralCode}
                        onChange={e => setForm(p => ({ ...p, referralCode: e.target.value.toUpperCase() }))}
                        className="mt-1 font-mono tracking-widest uppercase"
                        maxLength={8}
                      />
                      <p className="text-xs text-muted-foreground mt-1">Have a code from a friend? Enter it to give them a bonus.</p>
                    </div>

                    {error && <p className="text-sm text-destructive bg-destructive/10 px-3 py-2 rounded-md">{error}</p>}

                    <Button type="submit" className="w-full" disabled={loading}>
                      {loading && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
                      Start Free Trial
                    </Button>
                    <p className="text-center text-sm text-muted-foreground">
                      Already have an account?{" "}
                      <Link href="/login" className="text-primary font-medium hover:underline">Sign in</Link>
                    </p>
                  </form>
                </CardContent>
              </Card>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
