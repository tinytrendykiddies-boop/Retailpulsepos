import { useState, useEffect, useMemo } from "react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/context/auth";
import { BUSINESS_TYPES, type BusinessType } from "@/lib/business-types";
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
import { Settings as SettingsIcon } from "lucide-react";
import {
  LayoutDashboard,
  Package,
  Tags,
  ShoppingCart,
  PlusCircle,
  Truck,
  Store,
  Users,
  UserPlus,
  UserCheck,
  Receipt,
  Undo,
  BarChart3,
  ChevronDown,
  ChevronRight,
  LogOut,
  UserCircle,
  Shield,
  AlertTriangle,
  Clock,
  ClipboardList,
  Sparkles,
  Lock,
  Wallet,
  TrendingUp,
  Scale,
  ArrowLeftRight,
  Star,
  Landmark,
  Plus,
  Tag,
  MessageSquare,
  Globe,
  Ticket,
  Gift,
} from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────

type LockLevel = "pro" | "enterprise";

type NavLeaf = {
  name: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  lock?: LockLevel;
  permission?: string;
};

type NavGroup = {
  label: string;
  items: NavLeaf[];
};

type FlatSection = {
  kind: "flat";
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  href: string;
  lock?: LockLevel;
};

type CollapsibleSection = {
  kind: "collapsible";
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  items?: NavLeaf[];
  groups?: NavGroup[];
};

type NavSection = FlatSection | CollapsibleSection;

// ─── Nav definition ───────────────────────────────────────────────────────────

function filterSectionsForBusiness(sections: NavSection[], businessType: string | null | undefined): NavSection[] {
  if (!businessType || !(businessType in BUSINESS_TYPES)) return sections;
  const m = BUSINESS_TYPES[businessType as BusinessType].modules;

  return sections.flatMap((section): NavSection[] => {
    if (section.id === "inventory") {
      if (!m.inventory) return [];
      if (section.kind === "collapsible" && section.items) {
        return [{ ...section, items: section.items.filter(item => {
          if (item.href === "/purchases" && !m.purchases) return false;
          if (item.href === "/returns" && !m.returns) return false;
          return true;
        })}];
      }
    }

    if (section.id === "people" && section.kind === "collapsible" && section.groups) {
      const filteredGroups = section.groups.flatMap((group): NavGroup[] => {
        if (group.label === "Suppliers" && !m.suppliers) return [];
        if (group.label === "Customers") {
          if (!m.customers) return [];
          return [{ ...group, items: group.items.filter(item => {
            if (item.href.includes("loyalty") && !m.loyalty) return false;
            return true;
          })}];
        }
        if (group.label === "Staff") {
          return [{ ...group, items: group.items.filter(item => {
            if (item.href === "/attendance" && !m.attendance) return false;
            return true;
          })}];
        }
        return [group];
      });
      return [{ ...section, groups: filteredGroups }];
    }

    if (section.id === "accounting" && !m.accounting) return [];

    if (section.id === "sales" && section.kind === "collapsible" && section.items) {
      return [{ ...section, items: section.items.filter(item => {
        if (item.href === "/gift-registry" && !m.giftRegistry) return false;
        return true;
      })}];
    }

    return [section];
  });
}

const ALL_SECTIONS: NavSection[] = [
  {
    kind: "flat",
    id: "dashboard",
    label: "Dashboard",
    icon: LayoutDashboard,
    href: "/",
  },
  {
    kind: "collapsible",
    id: "people",
    label: "People",
    icon: Users,
    groups: [
      {
        label: "Staff",
        items: [
          { name: "Staff List", href: "/staff", icon: Users, permission: "staff" },
          { name: "Add Staff", href: "/staff?add=1", icon: UserPlus, permission: "staff" },
          { name: "Clock-in / Clock-out", href: "/attendance", icon: Clock, lock: "enterprise", permission: "attendance" },
          { name: "Performance Reports", href: "/people/staff-performance", icon: BarChart3, lock: "pro", permission: "staff" },
        ],
      },
      {
        label: "Customers",
        items: [
          { name: "Customer List", href: "/customers", icon: UserCheck, permission: "customers" },
          { name: "Add Customer", href: "/customers?add=1", icon: UserPlus, permission: "customers" },
          { name: "Unpaid Balances", href: "/unpaid", icon: AlertTriangle, permission: "customers" },
          { name: "Loyalty / Discounts", href: "/people/loyalty", icon: Star, lock: "enterprise", permission: "customers" },
          { name: "Customer Reports", href: "/people/customer-reports", icon: BarChart3, lock: "pro", permission: "customers" },
        ],
      },
      {
        label: "Suppliers",
        items: [
          { name: "Supplier List", href: "/suppliers", icon: Store, permission: "suppliers" },
          { name: "Add Supplier", href: "/suppliers?add=1", icon: Plus, permission: "suppliers" },
          { name: "Payments", href: "/accounting/payments", icon: Wallet, lock: "pro", permission: "accounting" },
          { name: "Performance Reports", href: "/people/supplier-reports", icon: BarChart3, lock: "pro", permission: "suppliers" },
        ],
      },
    ],
  },
  {
    kind: "collapsible",
    id: "inventory",
    label: "Inventory",
    icon: Package,
    items: [
      { name: "Products", href: "/inventory", icon: Package, permission: "inventory" },
      { name: "Add Product", href: "/inventory?add=1", icon: Plus, permission: "inventory" },
      { name: "Categories", href: "/categories", icon: Tags, permission: "inventory" },
      { name: "Add Category", href: "/categories?add=1", icon: Plus, permission: "inventory" },
      { name: "Brands", href: "/brands", icon: Tag, permission: "brands" },
      { name: "Purchases", href: "/purchases", icon: Truck, permission: "purchases" },
      { name: "Returns", href: "/returns", icon: Undo, permission: "returns" },
    ],
  },
  {
    kind: "collapsible",
    id: "sales",
    label: "Sales",
    icon: ShoppingCart,
    items: [
      { name: "New Sale", href: "/sales/new", icon: PlusCircle, permission: "pos" },
      { name: "Sales History", href: "/sales", icon: Receipt, permission: "sales" },
      { name: "Gift Vouchers", href: "/vouchers", icon: Ticket, permission: "sales" },
      { name: "Gift Registry", href: "/gift-registry", icon: Gift, permission: "sales" },
    ],
  },
  {
    kind: "flat",
    id: "payment-hub",
    label: "Payment Hub",
    icon: Wallet,
    href: "/payment-hub",
  },
  {
    kind: "flat",
    id: "sms",
    label: "Bulk SMS",
    icon: MessageSquare,
    href: "/sms",
    lock: "pro" as const,
  },
  {
    kind: "collapsible",
    id: "accounting",
    label: "Accounting",
    icon: Landmark,
    groups: [
      {
        label: "Expenses",
        items: [
          { name: "Expense List", href: "/expenses", icon: Receipt, permission: "expenses" },
          { name: "Add Expense", href: "/expenses?add=1", icon: Plus, permission: "expenses" },
          { name: "Expense Reports", href: "/accounting/expense-reports", icon: BarChart3, lock: "pro", permission: "expenses" },
        ],
      },
      {
        label: "Payments",
        items: [
          { name: "Record Payment", href: "/accounting/payments?add=1", icon: PlusCircle, permission: "accounting" },
          { name: "Payment History", href: "/accounting/payments", icon: Wallet, permission: "accounting" },
          { name: "Payment Reports", href: "/accounting/payment-reports", icon: BarChart3, lock: "pro", permission: "accounting" },
        ],
      },
      {
        label: "Financial Reports",
        items: [
          { name: "Profit & Loss", href: "/accounting/profit-loss", icon: TrendingUp, permission: "accounting" },
          { name: "Balance Sheet", href: "/accounting/balance-sheet", icon: Scale, lock: "enterprise", permission: "accounting" },
          { name: "Cash Flow", href: "/accounting/cash-flow", icon: ArrowLeftRight, lock: "pro", permission: "accounting" },
        ],
      },
    ],
  },
  {
    kind: "flat",
    id: "reports",
    label: "Reports",
    icon: BarChart3,
    href: "/reports",
  },
  {
    kind: "flat",
    id: "ecommerce",
    label: "Online Store",
    icon: Globe,
    href: "/ecommerce",
  },
];

// ─── Permission filter ─────────────────────────────────────────────────────────

// Maps flat section ids → permission key required
const FLAT_SECTION_PERMISSIONS: Record<string, string> = {
  dashboard: "dashboard",
  reports: "reports",
  "payment-hub": "payment_hub",
  sms: "sms",
};

function filterSectionsForPermissions(sections: NavSection[], permissions: string[], isAdmin: boolean): NavSection[] {
  if (isAdmin) return sections;
  const hasPerm = (p: string) => permissions.includes(p);

  return sections.flatMap((section): NavSection[] => {
    if (section.kind === "flat") {
      const perm = FLAT_SECTION_PERMISSIONS[section.id];
      if (perm && !hasPerm(perm)) return [];
      return [section];
    }

    if (section.items) {
      const filtered = section.items.filter(item => !item.permission || hasPerm(item.permission));
      if (filtered.length === 0) return [];
      return [{ ...section, items: filtered }];
    }

    if (section.groups) {
      const filteredGroups = section.groups.flatMap((group): NavGroup[] => {
        const filteredItems = group.items.filter(item => !item.permission || hasPerm(item.permission));
        if (filteredItems.length === 0) return [];
        return [{ ...group, items: filteredItems }];
      });
      if (filteredGroups.length === 0) return [];
      return [{ ...section, groups: filteredGroups }];
    }

    return [section];
  });
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function allLeavesOf(section: NavSection): NavLeaf[] {
  if (section.kind === "flat") return [];
  if (section.items) return section.items;
  if (section.groups) return section.groups.flatMap(g => g.items);
  return [];
}

function isActivePath(href: string, location: string): boolean {
  const path = href.split("?")[0];
  if (path === "/") return location === "/";
  return location === path || location.startsWith(path + "/");
}

function isSectionActive(section: NavSection, location: string): boolean {
  if (section.kind === "flat") return isActivePath(section.href, location);
  return allLeavesOf(section).some(item => isActivePath(item.href, location));
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function LeafLink({ item, location }: { item: NavLeaf; location: string }) {
  const active = isActivePath(item.href, location);
  return (
    <Link
      href={item.href}
      className={`flex items-center justify-between px-3 py-2 rounded-md transition-colors text-sm ${
        active
          ? "bg-sidebar-primary text-sidebar-primary-foreground font-medium"
          : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
      }`}
    >
      <span className="flex items-center gap-2.5 min-w-0">
        <item.icon className="w-4 h-4 flex-shrink-0" />
        <span className="truncate">{item.name}</span>
      </span>
      {item.lock && (
        <Lock className="w-3 h-3 flex-shrink-0 text-sidebar-foreground/40 ml-1" />
      )}
    </Link>
  );
}

function CollapsibleNav({
  section,
  isOpen,
  onToggle,
  location,
}: {
  section: CollapsibleSection;
  isOpen: boolean;
  onToggle: () => void;
  location: string;
}) {
  const active = isSectionActive(section, location);

  return (
    <div>
      <button
        onClick={onToggle}
        className={`w-full flex items-center justify-between px-3 py-2.5 rounded-md transition-colors text-sm font-medium ${
          active && !isOpen
            ? "bg-sidebar-accent text-sidebar-accent-foreground"
            : "text-sidebar-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground"
        }`}
      >
        <span className="flex items-center gap-3">
          <section.icon className="w-5 h-5" />
          {section.label}
        </span>
        {isOpen ? (
          <ChevronDown className="w-4 h-4 text-sidebar-foreground/50" />
        ) : (
          <ChevronRight className="w-4 h-4 text-sidebar-foreground/50" />
        )}
      </button>

      {isOpen && (
        <div className="ml-2 mt-0.5 border-l border-sidebar-border/40 pl-2 space-y-0.5 mb-1">
          {/* Flat items */}
          {section.items?.map(item => (
            <LeafLink key={item.href} item={item} location={location} />
          ))}

          {/* Grouped items */}
          {section.groups?.map(group => (
            <div key={group.label}>
              <div className="px-3 pt-3 pb-1">
                <span className="text-[10px] font-semibold uppercase tracking-widest text-sidebar-foreground/40">
                  {group.label}
                </span>
              </div>
              <div className="space-y-0.5">
                {group.items.map(item => (
                  <LeafLink key={item.href} item={item} location={location} />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Main Layout ──────────────────────────────────────────────────────────────

export function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { user, store, logout, trialDaysLeft, hasActiveSubscription } = useAuth();
  const isEnterprise = store?.plan === "enterprise";
  const isAdmin = user?.role === "admin" || user?.role === "superadmin";
  const businessType = user?.businessType as BusinessType | undefined;
  const btConfig = businessType ? BUSINESS_TYPES[businessType] : undefined;
  const userPermissions = user?.permissions ?? [];

  const SECTIONS = useMemo(() => {
    const byBusiness = filterSectionsForBusiness(ALL_SECTIONS, businessType);
    return filterSectionsForPermissions(byBusiness, userPermissions, isAdmin);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [businessType, isAdmin, JSON.stringify(userPermissions)]);

  // Sections that start open: those whose child is currently active
  const [openSections, setOpenSections] = useState<Set<string>>(() => {
    const initial = new Set<string>();
    for (const s of ALL_SECTIONS) {
      if (s.kind === "collapsible" && isSectionActive(s, location)) {
        initial.add(s.id);
      }
    }
    return initial;
  });

  // Auto-expand active section when route changes
  useEffect(() => {
    setOpenSections(prev => {
      const next = new Set(prev);
      for (const s of SECTIONS) {
        if (s.kind === "collapsible" && isSectionActive(s, location)) {
          next.add(s.id);
        }
      }
      return next;
    });
  }, [location, SECTIONS]);

  const toggle = (id: string) => {
    setOpenSections(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const FlatLink = ({ href, label, icon: Icon }: { href: string; label: string; icon: React.ComponentType<{ className?: string }> }) => {
    const active = isActivePath(href, location);
    return (
      <Link
        href={href}
        className={`flex items-center px-3 py-2.5 rounded-md transition-colors text-sm font-medium ${
          active
            ? "bg-sidebar-primary text-sidebar-primary-foreground"
            : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
        }`}
      >
        <Icon className="mr-3 h-5 w-5" />
        {label}
      </Link>
    );
  };

  return (
    <div className="flex h-screen w-full overflow-hidden bg-background">
      <aside className="w-64 bg-sidebar text-sidebar-foreground flex flex-col">
        {/* Logo */}
        <div className="h-16 flex items-center px-6 border-b border-sidebar-border font-bold text-xl tracking-tight text-white gap-2 flex-shrink-0">
          <img src={`${import.meta.env.BASE_URL}logo.png`} alt="RetailPulsePOS" className="w-8 h-8 rounded-md object-cover flex-shrink-0" />
          RetailPulsePOS
        </div>

        {/* Trial banner */}
        {store?.subscriptionStatus === "trial" && (
          <Link href="/subscribe" className="mx-3 mt-3 block flex-shrink-0">
            <div className={`px-3 py-2 rounded-md text-xs flex items-center gap-2 transition-colors hover:opacity-90 ${
              trialDaysLeft <= 3
                ? "bg-red-500/20 border border-red-500/30 text-red-300"
                : "bg-indigo-500/15 border border-indigo-500/25 text-indigo-300"
            }`}>
              <AlertTriangle className="w-3 h-3 flex-shrink-0" />
              <span className="flex-1">
                {trialDaysLeft === 0
                  ? "Trial expires today — upgrade now"
                  : trialDaysLeft <= 3
                  ? `${trialDaysLeft} day${trialDaysLeft === 1 ? "" : "s"} left — upgrade now`
                  : `${trialDaysLeft} days left in trial`}
              </span>
            </div>
          </Link>
        )}

        {/* Scrollable nav */}
        <nav className="flex-1 overflow-y-auto py-3 px-3 space-y-0.5">
          {SECTIONS.map(section => {
            if (section.kind === "flat") {
              return <FlatLink key={section.id} href={section.href} label={section.label} icon={section.icon} />;
            }
            return (
              <CollapsibleNav
                key={section.id}
                section={section}
                isOpen={openSections.has(section.id)}
                onToggle={() => toggle(section.id)}
                location={location}
              />
            );
          })}

          {/* Enterprise separator */}
          <div className="pt-3 pb-1">
            <div className="flex items-center gap-1.5 px-3 mb-1">
              <span className="text-[10px] font-semibold text-sidebar-foreground/40 uppercase tracking-widest">Enterprise</span>
              {!isEnterprise && <Lock className="w-3 h-3 text-sidebar-foreground/40" />}
            </div>
            {(!businessType || BUSINESS_TYPES[businessType]?.modules.checklists) && (
              <FlatLink href="/checklists" label="Checklists" icon={ClipboardList} />
            )}
            <FlatLink href="/addons" label="Add-ons" icon={Sparkles} />
          </div>

          {isAdmin && (
            <FlatLink href="/admin" label="Admin" icon={Shield} />
          )}
        </nav>

        {/* User menu */}
        <div className="border-t border-sidebar-border p-3 flex-shrink-0">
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
              {btConfig && (
                <>
                  <DropdownMenuLabel className="font-normal text-xs">
                    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-muted text-muted-foreground border text-[11px]">
                      <span>{btConfig.emoji}</span>
                      <span>{btConfig.shortLabel}</span>
                    </span>
                  </DropdownMenuLabel>
                </>
              )}
              <DropdownMenuSeparator />
              <Link href="/settings">
                <DropdownMenuItem>
                  <SettingsIcon className="w-4 h-4 mr-2" />
                  Settings
                </DropdownMenuItem>
              </Link>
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
          <div className="bg-amber-50 border-b border-amber-200 px-6 py-2 flex items-center justify-between flex-shrink-0">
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
