import { useState, useRef } from "react";
import { useAuth } from "@/context/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { Loader2, User, Lock, Building2, CheckCircle, Store, Upload, ImageIcon, Gift, Copy, Check } from "lucide-react";
import { BUSINESS_TYPES, BUSINESS_TYPE_LIST, type BusinessType } from "@/lib/business-types";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

const ROLE_LABELS: Record<string, string> = {
  superadmin: "Super Admin",
  admin: "Owner",
  manager: "Manager",
  staff: "Staff",
};

function ReferralCard({ referralCode, storeName }: { referralCode: string | null; storeName: string }) {
  const [copied, setCopied] = useState(false);
  const code = referralCode ?? "—";
  const shareText = `Sign up for RetailPulse using my referral code ${code} and start your free trial: https://retailpulsepos.com/signup`;

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Gift className="w-4 h-4" /> Referral Programme
        </CardTitle>
        <CardDescription>
          Share your code with other retailers. When they sign up using it, you get <strong>+10 days free</strong> added to your trial — automatically.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="bg-muted/50 rounded-xl border border-border p-4 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs text-muted-foreground mb-1">Your referral code</p>
            <p className="text-2xl font-mono font-bold tracking-widest">{code}</p>
          </div>
          <button
            onClick={() => handleCopy(code)}
            className="flex items-center gap-1.5 text-sm text-primary hover:underline font-medium"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
            {copied ? "Copied!" : "Copy code"}
          </button>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => handleCopy(shareText)}
            className="flex-1 text-sm border border-border rounded-lg px-4 py-2.5 text-left text-muted-foreground hover:bg-muted/50 transition-colors truncate"
          >
            {shareText}
          </button>
          <button
            onClick={() => handleCopy(shareText)}
            className="flex-shrink-0 text-sm text-primary font-medium hover:underline"
          >
            Copy message
          </button>
        </div>
        <p className="text-xs text-muted-foreground">
          Every time someone signs up with your code you earn +10 free days. There's no limit — refer as many stores as you like.
        </p>
      </CardContent>
    </Card>
  );
}

export default function Settings() {
  const { user, store, refetch } = useAuth();
  const { toast } = useToast();

  const [profileName, setProfileName] = useState(user?.name ?? "");
  const [profileLoading, setProfileLoading] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordLoading, setPasswordLoading] = useState(false);

  const [btLoading, setBtLoading] = useState<string | null>(null);

  // Store branding state
  const [storeName, setStoreName] = useState(store?.name ?? "");
  const [storeAddress, setStoreAddress] = useState(store?.address ?? "");
  const [storePhone, setStorePhone] = useState(store?.phone ?? "");
  const [receiptFooter, setReceiptFooter] = useState(store?.receiptFooter ?? "");
  const [receiptPrefix, setReceiptPrefix] = useState(store?.receiptPrefix ?? "");
  const [brandingLoading, setBrandingLoading] = useState(false);
  const [logoUploading, setLogoUploading] = useState(false);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);

  const handleSaveName = async () => {
    if (!profileName.trim()) return;
    setProfileLoading(true);
    try {
      const res = await fetch(`${BASE}/api/auth/profile`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ name: profileName.trim() }),
      });
      const data = await res.json();
      if (!res.ok) { toast({ title: "Error", description: data.error, variant: "destructive" }); return; }
      await refetch();
      toast({ title: "Profile updated", description: "Your name has been saved." });
    } catch {
      toast({ title: "Error", description: "Network error. Please try again.", variant: "destructive" });
    } finally {
      setProfileLoading(false);
    }
  };

  const handleChangePassword = async () => {
    if (!currentPassword || !newPassword || !confirmPassword) {
      toast({ title: "Error", description: "All password fields are required.", variant: "destructive" }); return;
    }
    if (newPassword !== confirmPassword) {
      toast({ title: "Error", description: "New passwords don't match.", variant: "destructive" }); return;
    }
    if (newPassword.length < 8) {
      toast({ title: "Error", description: "Password must be at least 8 characters.", variant: "destructive" }); return;
    }
    setPasswordLoading(true);
    try {
      const res = await fetch(`${BASE}/api/auth/profile`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) { toast({ title: "Error", description: data.error, variant: "destructive" }); return; }
      setCurrentPassword(""); setNewPassword(""); setConfirmPassword("");
      toast({ title: "Password changed", description: "Your password has been updated." });
    } catch {
      toast({ title: "Error", description: "Network error. Please try again.", variant: "destructive" });
    } finally {
      setPasswordLoading(false);
    }
  };

  const handleLogoUpload = async (file: File) => {
    if (!file.type.startsWith("image/")) {
      toast({ title: "Error", description: "Please select an image file.", variant: "destructive" }); return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast({ title: "Error", description: "Image must be under 2MB.", variant: "destructive" }); return;
    }
    setLogoUploading(true);
    try {
      const urlRes = await fetch(`${BASE}/api/storage/uploads/request-url`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ name: file.name, size: file.size, contentType: file.type }),
      });
      const { uploadURL, objectPath } = await urlRes.json();
      await fetch(uploadURL, { method: "PUT", body: file, headers: { "Content-Type": file.type } });
      const saveRes = await fetch(`${BASE}/api/auth/store`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ logoUrl: objectPath }),
      });
      if (!saveRes.ok) throw new Error("Failed to save logo");
      setLogoPreview(URL.createObjectURL(file));
      await refetch();
      toast({ title: "Logo updated", description: "Your store logo has been saved." });
    } catch {
      toast({ title: "Error", description: "Failed to upload logo. Please try again.", variant: "destructive" });
    } finally {
      setLogoUploading(false);
    }
  };

  const handleSaveBranding = async () => {
    setBrandingLoading(true);
    try {
      const res = await fetch(`${BASE}/api/auth/store`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ name: storeName, address: storeAddress, phone: storePhone, receiptFooter, receiptPrefix }),
      });
      const data = await res.json();
      if (!res.ok) { toast({ title: "Error", description: data.error, variant: "destructive" }); return; }
      await refetch();
      toast({ title: "Store details saved", description: "Your store info will now appear on receipts." });
    } catch {
      toast({ title: "Error", description: "Network error. Please try again.", variant: "destructive" });
    } finally {
      setBrandingLoading(false);
    }
  };

  const handleBusinessType = async (type: string) => {
    if (type === user?.businessType) return;
    setBtLoading(type);
    try {
      const res = await fetch(`${BASE}/api/auth/business-type`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ businessType: type }),
      });
      const data = await res.json();
      if (!res.ok) { toast({ title: "Error", description: data.error, variant: "destructive" }); return; }
      await refetch();
      const config = BUSINESS_TYPES[type as BusinessType];
      toast({ title: "Business type updated", description: `Switched to ${config.emoji} ${config.label}. Your dashboard has been updated.` });
    } catch {
      toast({ title: "Error", description: "Network error. Please try again.", variant: "destructive" });
    } finally {
      setBtLoading(null);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted-foreground mt-1">Manage your profile and account preferences</p>
      </div>

      {/* Profile */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <User className="w-4 h-4" /> Profile
          </CardTitle>
          <CardDescription>Update your display name</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Full Name</Label>
              <Input value={profileName} onChange={e => setProfileName(e.target.value)} placeholder="Your name" />
            </div>
            <div className="space-y-1.5">
              <Label>Email</Label>
              <Input value={user?.email ?? ""} disabled className="bg-muted" />
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="space-y-1.5 flex-1">
              <Label>Role</Label>
              <div className="flex items-center h-10">
                <Badge variant="secondary">{ROLE_LABELS[user?.role ?? ""] ?? user?.role}</Badge>
              </div>
            </div>
            <div className="space-y-1.5 flex-1">
              <Label>Store</Label>
              <div className="flex items-center h-10">
                <span className="text-sm">{store?.name}</span>
              </div>
            </div>
          </div>
          <div className="flex justify-end pt-2">
            <Button onClick={handleSaveName} disabled={profileLoading || profileName === user?.name}>
              {profileLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Save Name
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Change Password */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Lock className="w-4 h-4" /> Change Password
          </CardTitle>
          <CardDescription>Update your login password</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label>Current Password</Label>
            <Input type="password" value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} placeholder="••••••••" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>New Password</Label>
              <Input type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} placeholder="••••••••" />
            </div>
            <div className="space-y-1.5">
              <Label>Confirm New Password</Label>
              <Input type="password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} placeholder="••••••••" />
            </div>
          </div>
          <div className="flex justify-end pt-2">
            <Button onClick={handleChangePassword} disabled={passwordLoading} variant="outline">
              {passwordLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Update Password
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Business Type */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Building2 className="w-4 h-4" /> Business Type
          </CardTitle>
          <CardDescription>
            Your business type controls the dashboard layout and which features are shown in the sidebar
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-3">
            {BUSINESS_TYPE_LIST.map(({ type, emoji, label, tagline }) => {
              const isActive = user?.businessType === type;
              return (
                <button
                  key={type}
                  onClick={() => handleBusinessType(type)}
                  disabled={!!btLoading}
                  className={`flex items-center justify-between w-full px-4 py-3 rounded-xl border text-left transition-all ${
                    isActive
                      ? "border-primary bg-primary/5 ring-1 ring-primary"
                      : "border-border hover:border-primary/50 hover:bg-muted/50"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">{emoji}</span>
                    <div>
                      <p className="font-medium text-sm">{label}</p>
                      <p className="text-xs text-muted-foreground">{tagline}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0 ml-4">
                    {btLoading === type && <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />}
                    {isActive && !btLoading && <CheckCircle className="w-5 h-5 text-primary" />}
                  </div>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Store Branding */}
      {(user?.role === "admin" || user?.role === "superadmin") && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Store className="w-4 h-4" /> Store Details & Branding
            </CardTitle>
            <CardDescription>
              Your logo, address and contact info will appear on printed receipts and invoices
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {/* Logo */}
            <div className="space-y-2">
              <Label>Store Logo</Label>
              <div className="flex items-center gap-4">
                <div
                  className="w-20 h-20 rounded-xl border-2 border-dashed border-border flex items-center justify-center bg-muted/40 cursor-pointer hover:border-primary/50 transition-colors overflow-hidden flex-shrink-0"
                  onClick={() => logoInputRef.current?.click()}
                >
                  {logoPreview || store?.logoUrl ? (
                    <img
                      src={logoPreview ?? `${BASE}/api/storage${store?.logoUrl}`}
                      alt="Store logo"
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <ImageIcon className="w-8 h-8 text-muted-foreground" />
                  )}
                </div>
                <div className="space-y-1">
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-2"
                    disabled={logoUploading}
                    onClick={() => logoInputRef.current?.click()}
                  >
                    {logoUploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                    {logoUploading ? "Uploading…" : "Upload Logo"}
                  </Button>
                  <p className="text-xs text-muted-foreground">PNG, JPG or SVG · max 2 MB</p>
                </div>
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={e => { const f = e.target.files?.[0]; if (f) handleLogoUpload(f); e.target.value = ""; }}
                />
              </div>
            </div>

            <Separator />

            {/* Store name + phone */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Store Name</Label>
                <Input value={storeName} onChange={e => setStoreName(e.target.value)} placeholder="Your store name" />
              </div>
              <div className="space-y-1.5">
                <Label>Phone Number</Label>
                <Input value={storePhone} onChange={e => setStorePhone(e.target.value)} placeholder="+234 800 000 0000" />
              </div>
            </div>

            {/* Address */}
            <div className="space-y-1.5">
              <Label>Store Address</Label>
              <Textarea
                value={storeAddress}
                onChange={e => setStoreAddress(e.target.value)}
                placeholder="12 Market Street, Ikeja, Lagos"
                rows={2}
                className="resize-none"
              />
            </div>

            {/* Receipt number prefix */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Receipt Number Prefix</Label>
                <Input
                  value={receiptPrefix}
                  onChange={e => setReceiptPrefix(e.target.value.replace(/[^a-zA-Z0-9]/g, "").toUpperCase().slice(0, 6))}
                  placeholder="e.g. GLD, ABK, MRT"
                  maxLength={6}
                />
                <p className="text-xs text-muted-foreground">
                  2–6 letters. Receipts will look like <span className="font-mono font-medium">{receiptPrefix || "GLD"}001-000001</span>
                </p>
              </div>
              <div className="space-y-1.5">
                <Label>Receipt Footer Message</Label>
                <Input
                  value={receiptFooter}
                  onChange={e => setReceiptFooter(e.target.value)}
                  placeholder="Thank you for shopping with us!"
                />
                <p className="text-xs text-muted-foreground">Shown at the bottom of every printed receipt</p>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <Button onClick={handleSaveBranding} disabled={brandingLoading} className="gap-2">
                {brandingLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                Save Store Details
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Referral Programme */}
      {(user?.role === "admin" || user?.role === "superadmin") && (
        <ReferralCard referralCode={store?.referralCode ?? null} storeName={store?.name ?? ""} />
      )}

      {/* Store info */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            Subscription
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Plan</span>
            <Badge variant="outline" className="capitalize">{store?.plan}</Badge>
          </div>
          <Separator />
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Status</span>
            <Badge variant={store?.subscriptionStatus === "active" ? "default" : "secondary"} className="capitalize">
              {store?.subscriptionStatus}
            </Badge>
          </div>
          {store?.subscriptionStatus === "trial" && (
            <>
              <Separator />
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Trial ends</span>
                <span>{new Date(store.trialEndsAt).toLocaleDateString("en-NG", { year: "numeric", month: "long", day: "numeric" })}</span>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
