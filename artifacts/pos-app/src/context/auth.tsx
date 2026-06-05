import { createContext, useContext, useEffect, useState, ReactNode } from "react";

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: string;
  businessType?: string | null;
  permissions: string[];
}

export interface AuthStore {
  id: number;
  name: string;
  plan: string;
  subscriptionStatus: string;
  trialEndsAt: string;
  isActive: boolean;
  address?: string | null;
  phone?: string | null;
  logoUrl?: string | null;
  receiptFooter?: string | null;
  receiptPrefix?: string | null;
  referralCode?: string | null;
}

interface AuthState {
  user: AuthUser | null;
  store: AuthStore | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  hasActiveSubscription: boolean;
  trialDaysLeft: number;
  refetch: () => void;
  logout: () => Promise<void>;
  hasPermission: (perm: string) => boolean;
}

const AuthContext = createContext<AuthState>({
  user: null,
  store: null,
  isLoading: true,
  isAuthenticated: false,
  hasActiveSubscription: false,
  trialDaysLeft: 0,
  refetch: () => {},
  logout: async () => {},
  hasPermission: () => true,
});

function computeSubscriptionState(store: AuthStore | null) {
  if (!store) return { hasActiveSubscription: false, trialDaysLeft: 0 };
  const now = new Date();
  const trialEndsAt = new Date(store.trialEndsAt);
  const trialActive = store.subscriptionStatus === "trial" && trialEndsAt > now;
  const subscriptionActive = store.subscriptionStatus === "active";
  const trialDaysLeft = trialActive
    ? Math.max(0, Math.ceil((trialEndsAt.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)))
    : 0;
  return { hasActiveSubscription: trialActive || subscriptionActive, trialDaysLeft };
}

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [store, setStore] = useState<AuthStore | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const fetchMe = async () => {
    try {
      const res = await fetch(`${BASE}/api/auth/me`, { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user);
        setStore(data.store);
      } else {
        setUser(null);
        setStore(null);
      }
    } catch {
      setUser(null);
      setStore(null);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { fetchMe(); }, []);

  const logout = async () => {
    await fetch(`${BASE}/api/auth/logout`, { method: "POST", credentials: "include" });
    setUser(null);
    setStore(null);
  };

  const { hasActiveSubscription, trialDaysLeft } = computeSubscriptionState(store);

  const hasPermission = (perm: string) => {
    if (!user) return false;
    if (user.role === "admin" || user.role === "superadmin") return true;
    return user.permissions?.includes(perm) ?? false;
  };

  return (
    <AuthContext.Provider value={{
      user,
      store,
      isLoading,
      isAuthenticated: !!user,
      hasActiveSubscription,
      trialDaysLeft,
      refetch: fetchMe,
      logout,
      hasPermission,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
