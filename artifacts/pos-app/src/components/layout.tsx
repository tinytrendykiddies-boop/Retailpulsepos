import { Link, useLocation } from "wouter";
import { useAuth } from "@/context/auth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  LayoutDashboard,
  Package,
  Tags,
  ShoppingCart,
  PlusCircle,
  Truck,
  Users,
  Receipt,
  Undo,
  BarChart3,
  Store,
  ChevronDown,
  LogOut,
  UserCircle,
  Shield,
  AlertTriangle,
  Clock,
  ClipboardList,
  Sparkles,
} from "lucide-react";

export function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { user, store, logout, trialDaysLeft, hasActiveSubscription } = useAuth();
  const isEnterprise = store?.plan === "enterprise";

  const navigation = [
    { name: "Dashboard", href: "/", icon: LayoutDashboard },
    { name: "Inventory", href: "/inventory", icon: Package },
    { name: "Categories", href: "/categories", icon: Tags },
    { name: "Sales History", href: "/sales", icon: ShoppingCart },
    { name: "New Sale", href: "/sales/new", icon: PlusCircle },
    { name: "Purchases", href: "/purchases", icon: Truck },
    { name: "Suppliers", href: "/suppliers", icon: Store },
    { name: "Staff", href: "/staff", icon: Users },
    { name: "Expenses", href: "/expenses", icon: Receipt },
    { name: "Returns", href: "/returns", icon: Undo },
    { name: "Reports", href: "/reports", icon: BarChart3 },
  ];

  const enterpriseNav = [
    { name: "Attendance", href: "/attendance", icon: Clock },
    { name: "Checklists", href: "/checklists", icon: ClipboardList },
  ];

  const adminNav = [
    ...(user?.role === "admin" || user?.role === "superadmin"
      ? [{ name: "Admin", href: "/admin", icon: Shield }]
      : []),
  ];

  const isActive = (href: string) => {
    if (href === "/") return location === "/";
    return location.startsWith(href);
  };

  const NavLink = ({ item }: { item: { name: string; href: string; icon: any } }) => {
    const active = isActive(item.href);
    return (
      <Link
        href={item.href}
        className={`flex items-center px-3 py-2.5 rounded-md transition-colors text-sm font-medium ${
          active
            ? "bg-sidebar-primary text-sidebar-primary-foreground"
            : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
        }`}
      >
        <item.icon className="mr-3 h-5 w-5" />
        {item.name}
      </Link>
    );
  };

  return (
    <div className="flex h-screen w-full overflow-hidden bg-background">
      <aside className="w-64 bg-sidebar text-sidebar-foreground flex flex-col">
        {/* Logo */}
        <div className="h-16 flex items-center px-6 border-b border-sidebar-border font-bold text-xl tracking-tight text-white gap-2">
          <div className="w-8 h-8 bg-primary rounded-md flex items-center justify-center text-white">
            <BarChart3 size={18} strokeWidth={2.5} />
          </div>
          RetailPulse
        </div>

        {/* Trial banner */}
        {store?.subscriptionStatus === "trial" && trialDaysLeft <= 3 && (
          <div className="mx-3 mt-3 px-3 py-2 bg-amber-500/20 border border-amber-500/30 rounded-md text-xs text-amber-300 flex items-center gap-2">
            <AlertTriangle className="w-3 h-3 flex-shrink-0" />
            <span>{trialDaysLeft === 0 ? "Trial expires today!" : `${trialDaysLeft} day${trialDaysLeft === 1 ? "" : "s"} left in trial`}</span>
          </div>
        )}

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
          {navigation.map((item) => <NavLink key={item.name} item={item} />)}

          {/* Enterprise section */}
          <div className="pt-3 pb-1">
            <div className="flex items-center gap-1.5 px-3 mb-1">
              <span className="text-xs font-semibold text-sidebar-foreground/50 uppercase tracking-wider">Enterprise</span>
              {!isEnterprise && <span className="text-xs bg-amber-500/20 text-amber-300 px-1.5 py-0.5 rounded">Pro</span>}
            </div>
            {enterpriseNav.map((item) => <NavLink key={item.name} item={item} />)}
            <NavLink item={{ name: "Add-ons", href: "/addons", icon: Sparkles }} />
          </div>

          {adminNav.map((item) => <NavLink key={item.name} item={item} />)}
        </nav>

        {/* User menu */}
        <div className="border-t border-sidebar-border p-3">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="w-full flex items-center gap-3 px-3 py-2 rounded-md hover:bg-sidebar-accent transition-colors text-left">
                <div className="w-8 h-8 bg-primary/30 rounded-full flex items-center justify-center flex-shrink-0">
                  <UserCircle className="w-5 h-5 text-primary-foreground" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-white truncate">{user?.name}</p>
                  <p className="text-xs text-sidebar-foreground/60 truncate">{store?.name}</p>
                </div>
                <ChevronDown className="w-4 h-4 text-sidebar-foreground/50 flex-shrink-0" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel>
                <div>
                  <p className="font-medium">{user?.name}</p>
                  <p className="text-xs text-muted-foreground font-normal">{user?.email}</p>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuLabel className="font-normal text-xs text-muted-foreground">
                {store?.name} · <span className="capitalize">{store?.plan}</span>
                {store?.subscriptionStatus === "trial" && (
                  <Badge variant="secondary" className="ml-1 text-xs">Trial</Badge>
                )}
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <Link href="/subscribe">
                <DropdownMenuItem>
                  <CreditCardIcon className="w-4 h-4 mr-2" />
                  Manage Subscription
                </DropdownMenuItem>
              </Link>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="text-destructive focus:text-destructive"
                onClick={async () => { await logout(); window.location.href = "/login"; }}
              >
                <LogOut className="w-4 h-4 mr-2" />
                Sign Out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </aside>

      <main className="flex-1 flex flex-col overflow-hidden">
        {/* Trial warning bar */}
        {store?.subscriptionStatus === "trial" && trialDaysLeft <= 7 && trialDaysLeft > 3 && (
          <div className="bg-amber-50 border-b border-amber-200 px-6 py-2 flex items-center justify-between">
            <p className="text-sm text-amber-800 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4" />
              Your free trial expires in {trialDaysLeft} days.
            </p>
            <Link href="/subscribe">
              <Button size="sm" variant="outline" className="h-7 text-xs border-amber-300 text-amber-800 hover:bg-amber-100">
                Choose a Plan
              </Button>
            </Link>
          </div>
        )}
        <div className="flex-1 overflow-auto p-6 md:p-8">
          {children}
        </div>
      </main>
    </div>
  );
}

function CreditCardIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <rect x="2" y="5" width="20" height="14" rx="2" />
      <line x1="2" y1="10" x2="22" y2="10" />
    </svg>
  );
}
