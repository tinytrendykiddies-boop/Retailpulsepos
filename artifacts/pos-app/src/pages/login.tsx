import { useState } from "react";
import { useLocation, Link } from "wouter";
import { useAuth } from "@/context/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2, ArrowRight, ChevronDown, Sparkles, Eye, EyeOff } from "lucide-react";
import { BUSINESS_TYPE_LIST } from "@/lib/business-types";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
const LOGO = `${import.meta.env.BASE_URL}logo.png`;

const DEMO_EMAIL = "demo@retailpulsepos.com";
const DEMO_PASSWORD = "Demo1234!";

export default function Login() {
  const [, setLocation] = useLocation();
  const { refetch } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [showDirect, setShowDirect] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const doLogin = async (loginEmail: string, loginPassword: string) => {
    const res = await fetch(`${BASE}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ email: loginEmail, password: loginPassword }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Login failed");
    await refetch();
    setLocation("/");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await doLogin(email, password);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleTryDemo = async () => {
    setError("");
    setDemoLoading(true);
    try {
      await doLogin(DEMO_EMAIL, DEMO_PASSWORD);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not load demo. Please try again.");
      setDemoLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 to-indigo-950 flex items-center justify-center p-4">
      <div className="w-full max-w-xl">
        <div className="flex items-center justify-center gap-3 mb-8">
          <img src={LOGO} alt="RetailPulse" className="w-10 h-10 rounded-xl object-cover" />
          <span className="text-2xl font-bold text-white">RetailPulse</span>
        </div>

        <h2 className="text-2xl font-bold text-white text-center mb-2">Welcome back</h2>
        <p className="text-slate-400 text-center mb-6">Select your store type to sign in</p>

        {/* Try Demo banner */}
        <button
          onClick={handleTryDemo}
          disabled={demoLoading}
          className="w-full mb-6 flex items-center justify-center gap-2.5 rounded-xl border border-indigo-400/40 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-300 hover:text-indigo-200 transition-all py-3 px-4 text-sm font-medium disabled:opacity-60"
        >
          {demoLoading
            ? <Loader2 className="w-4 h-4 animate-spin" />
            : <Sparkles className="w-4 h-4" />}
          Try the live demo — no signup needed
        </button>

        {/* Business type tiles */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-6">
          {BUSINESS_TYPE_LIST.map(bt => (
            <Link key={bt.type} href={`/login/${bt.type}`}>
              <div className="group rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 hover:border-white/25 p-4 cursor-pointer transition-all text-center">
                <div className="text-2xl mb-2">{bt.emoji}</div>
                <div className="text-sm font-medium text-white">{bt.shortLabel}</div>
                <div className="text-xs text-slate-500 mt-0.5 group-hover:text-slate-400">Sign in →</div>
              </div>
            </Link>
          ))}
        </div>

        {/* Direct sign-in toggle */}
        <button
          onClick={() => setShowDirect(v => !v)}
          className="w-full flex items-center justify-center gap-2 text-sm text-slate-400 hover:text-slate-300 mb-4 transition-colors"
        >
          <ChevronDown className={`w-4 h-4 transition-transform ${showDirect ? "rotate-180" : ""}`} />
          Sign in directly with email
        </button>

        {showDirect && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Direct sign-in</CardTitle>
              <CardDescription>Use your email and password</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="text-sm font-medium">Email</label>
                  <Input type="email" placeholder="you@yourstore.com" value={email} onChange={e => setEmail(e.target.value)} required className="mt-1" />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-sm font-medium">Password</label>
                    <Link href="/forgot-password" className="text-xs text-muted-foreground hover:text-primary transition-colors">
                      Forgot password?
                    </Link>
                  </div>
                  <div className="relative mt-1">
                    <Input type={showPassword ? "text" : "password"} placeholder="••••••••" value={password} onChange={e => setPassword(e.target.value)} required autoComplete="current-password" className="pr-10" />
                    <button type="button" onClick={() => setShowPassword(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors" tabIndex={-1}>
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                {error && <p className="text-sm text-destructive bg-destructive/10 px-3 py-2 rounded-md">{error}</p>}
                <Button type="submit" className="w-full gap-2" disabled={loading}>
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
                  Sign In
                </Button>
              </form>
            </CardContent>
          </Card>
        )}

        {error && !showDirect && (
          <p className="text-sm text-red-400 bg-red-400/10 px-3 py-2 rounded-md text-center mt-2">{error}</p>
        )}

        <p className="text-center text-sm text-slate-500 mt-6">
          No account?{" "}
          <Link href="/signup" className="text-indigo-400 hover:underline">Start free trial</Link>
        </p>
      </div>
    </div>
  );
}
