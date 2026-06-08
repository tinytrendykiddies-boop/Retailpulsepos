import { useState } from "react";
import { useLocation, useRoute, Link } from "wouter";
import { useAuth } from "@/context/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Loader2, ArrowRight, ArrowLeft, Info, Eye, EyeOff } from "lucide-react";
import { BUSINESS_TYPES, type BusinessType } from "@/lib/business-types";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
const LOGO = `${import.meta.env.BASE_URL}logo.png`;

const ACCENT_MAP: Record<string, string> = {
  emerald: "from-emerald-900 to-slate-900",
  purple: "from-purple-900 to-slate-900",
  orange: "from-orange-900 to-slate-900",
  red: "from-red-900 to-slate-900",
  pink: "from-pink-900 to-slate-900",
};

export default function BusinessLogin() {
  const [, params] = useRoute("/login/:type");
  const type = params?.type as BusinessType | undefined;
  const config = type && BUSINESS_TYPES[type] ? BUSINESS_TYPES[type] : null;

  const [, setLocation] = useLocation();
  const { refetch } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showDemo, setShowDemo] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch(`${BASE}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error || "Login failed"); return; }
      await refetch();
      setLocation("/");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = () => {
    if (config) {
      setEmail(config.demoEmail);
      setPassword(config.demoPassword);
    }
  };

  const gradientClass = config ? (ACCENT_MAP[config.accentClass] ?? "from-slate-900 to-indigo-950") : "from-slate-900 to-indigo-950";

  return (
    <div className={`min-h-screen bg-gradient-to-br ${gradientClass} flex items-center justify-center p-4`}>
      <div className="w-full max-w-md">

        {/* Header */}
        <div className="text-center mb-8">
          <div className="flex items-center justify-center gap-3 mb-6">
            <img src={LOGO} alt="RetailPulse" className="w-10 h-10 rounded-xl object-cover" />
            <span className="text-2xl font-bold text-white">RetailPulse</span>
          </div>
          {config ? (
            <>
              <div className="text-5xl mb-3">{config.emoji}</div>
              <h1 className="text-2xl font-bold text-white mb-1">{config.label}</h1>
              <p className="text-slate-400 text-sm">{config.tagline}</p>
            </>
          ) : (
            <h1 className="text-2xl font-bold text-white">Sign in to RetailPulse</h1>
          )}
        </div>

        {/* Demo account banner */}
        {config && (
          <div className="mb-4">
            <button
              onClick={() => setShowDemo(v => !v)}
              className="w-full flex items-center gap-2 px-4 py-2.5 bg-white/10 border border-white/20 rounded-lg text-sm text-white/80 hover:bg-white/15 transition-colors"
            >
              <Info className="w-4 h-4 text-white/60 flex-shrink-0" />
              <span>Try the {config.shortLabel} demo account</span>
              <span className="ml-auto text-white/40">{showDemo ? "▲" : "▼"}</span>
            </button>
            {showDemo && (
              <div className="mt-2 px-4 py-3 bg-white/5 border border-white/10 rounded-lg text-sm">
                <div className="text-white/60 mb-2">Demo credentials:</div>
                <div className="text-white font-mono text-xs mb-1">📧 {config.demoEmail}</div>
                <div className="text-white font-mono text-xs mb-3">🔑 {config.demoPassword}</div>
                <Button size="sm" variant="outline" className="w-full border-white/20 text-white hover:bg-white/10 text-xs" onClick={fillDemo}>
                  Fill demo credentials
                </Button>
              </div>
            )}
          </div>
        )}

        {/* Login form */}
        <Card>
          <CardContent className="pt-6">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="text-sm font-medium">Email</label>
                <Input
                  type="email"
                  placeholder="you@yourstore.com"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  required className="mt-1"
                  autoComplete="email"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-sm font-medium">Password</label>
                  <Link href="/forgot-password" className="text-xs text-muted-foreground hover:text-primary transition-colors">
                    Forgot password?
                  </Link>
                </div>
                <div className="relative mt-1">
                  <Input
                    type={showPassword ? "text" : "password"}
                    placeholder="••••••••"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    required
                    autoComplete="current-password"
                    className="pr-10"
                  />
                  <button type="button" onClick={() => setShowPassword(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors" tabIndex={-1}>
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              {error && <p className="text-sm text-destructive bg-destructive/10 px-3 py-2 rounded-md">{error}</p>}
              <Button type="submit" className={`w-full gap-2 ${config ? `${config.bgClass} hover:opacity-90 text-white border-0` : ""}`} disabled={loading}>
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
                Sign In to {config?.shortLabel || "RetailPulse"}
              </Button>
              <p className="text-center text-sm text-muted-foreground">
                No account?{" "}
                <Link href="/signup" className="text-primary font-medium hover:underline">
                  Start free trial
                </Link>
              </p>
            </form>
          </CardContent>
        </Card>

        {/* Back link */}
        <div className="text-center mt-6">
          <Link href="/login" className="inline-flex items-center gap-1.5 text-sm text-slate-400 hover:text-white transition-colors">
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to all business types
          </Link>
        </div>
      </div>
    </div>
  );
}
