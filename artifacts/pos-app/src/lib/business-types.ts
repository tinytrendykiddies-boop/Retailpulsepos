export type BusinessType = "supermarket" | "supermarket_wholesale" | "fashion" | "ready_to_wear" | "food" | "food_wholesale" | "salon" | "tailor";

export interface BusinessTypeConfig {
  label: string;
  shortLabel: string;
  emoji: string;
  tagline: string;
  description: string;
  accentClass: string;
  bgClass: string;
  textClass: string;
  borderClass: string;
  lightBgClass: string;
  badgeClass: string;
  modules: {
    inventory: boolean;
    purchases: boolean;
    suppliers: boolean;
    customers: boolean;
    loyalty: boolean;
    accounting: boolean;
    returns: boolean;
    attendance: boolean;
    checklists: boolean;
  };
  quickActions: Array<{ label: string; href: string }>;
  demoEmail: string;
  demoPassword: string;
}

export const BUSINESS_TYPES: Record<BusinessType, BusinessTypeConfig> = {
  supermarket: {
    label: "Supermarket / Grocery",
    shortLabel: "Supermarket",
    emoji: "🛒",
    tagline: "Retail & wholesale grocery, supermarket & provision shop",
    description: "Manage high-volume stock, multiple POS terminals, and supplier relationships with ease.",
    accentClass: "emerald",
    bgClass: "bg-emerald-500",
    textClass: "text-emerald-600",
    borderClass: "border-emerald-200",
    lightBgClass: "bg-emerald-50",
    badgeClass: "bg-emerald-100 text-emerald-700 border-emerald-200",
    modules: {
      inventory: true, purchases: true, suppliers: true,
      customers: true, loyalty: true, accounting: true,
      returns: true, attendance: true, checklists: true,
    },
    quickActions: [
      { label: "New Sale", href: "/sales/new" },
      { label: "Add Product", href: "/inventory?add=1" },
      { label: "Purchase Order", href: "/purchases?add=1" },
      { label: "P&L Report", href: "/accounting/profit-loss" },
    ],
    demoEmail: "demo@supermarket.retailpulse.ng",
    demoPassword: "Demo1234!",
  },
  supermarket_wholesale: {
    label: "Supermart / Grocery (Wholesaler)",
    shortLabel: "Wholesale Grocery",
    emoji: "🏭",
    tagline: "Bulk distribution, warehouse stock & trade customers",
    description: "For wholesale grocery distributors and bulk food suppliers. Track large stock volumes, manage trade customers, bulk purchase orders, and wholesale pricing.",
    accentClass: "teal",
    bgClass: "bg-teal-600",
    textClass: "text-teal-600",
    borderClass: "border-teal-200",
    lightBgClass: "bg-teal-50",
    badgeClass: "bg-teal-100 text-teal-700 border-teal-200",
    modules: {
      inventory: true, purchases: true, suppliers: true,
      customers: true, loyalty: false, accounting: true,
      returns: true, attendance: true, checklists: true,
    },
    quickActions: [
      { label: "New Sale", href: "/sales/new" },
      { label: "Purchase Order", href: "/purchases?add=1" },
      { label: "Inventory", href: "/inventory" },
      { label: "P&L Report", href: "/accounting/profit-loss" },
    ],
    demoEmail: "demo@supermarket.retailpulse.ng",
    demoPassword: "Demo1234!",
  },
  fashion: {
    label: "Fashion & Clothing",
    shortLabel: "Fashion",
    emoji: "👗",
    tagline: "Boutiques, kiddies stores, adult & children's clothing",
    description: "Perfect for clothing boutiques, kiddies stores (like Carters), adult fashion (like Zara), and any apparel retailer. Track sizes, styles, returns, and loyal customers.",
    accentClass: "purple",
    bgClass: "bg-purple-500",
    textClass: "text-purple-600",
    borderClass: "border-purple-200",
    lightBgClass: "bg-purple-50",
    badgeClass: "bg-purple-100 text-purple-700 border-purple-200",
    modules: {
      inventory: true, purchases: true, suppliers: true,
      customers: true, loyalty: true, accounting: true,
      returns: true, attendance: true, checklists: false,
    },
    quickActions: [
      { label: "New Sale", href: "/sales/new" },
      { label: "Add Style", href: "/inventory?add=1" },
      { label: "Customers", href: "/customers" },
      { label: "Returns", href: "/returns" },
    ],
    demoEmail: "demo@fashion.retailpulse.ng",
    demoPassword: "Demo1234!",
  },
  ready_to_wear: {
    label: "Open Market / Clothing Trader",
    shortLabel: "Clothing Trader",
    emoji: "👔",
    tagline: "Market stalls, bale traders & open-market clothing sellers",
    description: "Built for open-market cloth traders, bale sellers, and market stall owners. Quick sales, stock tracking, and daily cash management — no loyalty programmes needed.",
    accentClass: "orange",
    bgClass: "bg-orange-500",
    textClass: "text-orange-600",
    borderClass: "border-orange-200",
    lightBgClass: "bg-orange-50",
    badgeClass: "bg-orange-100 text-orange-700 border-orange-200",
    modules: {
      inventory: true, purchases: true, suppliers: true,
      customers: false, loyalty: false, accounting: true,
      returns: true, attendance: true, checklists: false,
    },
    quickActions: [
      { label: "New Sale", href: "/sales/new" },
      { label: "Inventory", href: "/inventory" },
      { label: "Returns", href: "/returns" },
      { label: "Expenses", href: "/expenses" },
    ],
    demoEmail: "demo@readytowear.retailpulse.ng",
    demoPassword: "Demo1234!",
  },
  food: {
    label: "Food & Restaurant",
    shortLabel: "Food & Restaurant",
    emoji: "🍽️",
    tagline: "Restaurant, canteen, fast food, food retail & distribution",
    description: "Track food orders, manage your menu, monitor daily revenue, and coordinate your kitchen staff.",
    accentClass: "red",
    bgClass: "bg-red-500",
    textClass: "text-red-600",
    borderClass: "border-red-200",
    lightBgClass: "bg-red-50",
    badgeClass: "bg-red-100 text-red-700 border-red-200",
    modules: {
      inventory: true, purchases: true, suppliers: true,
      customers: true, loyalty: false, accounting: true,
      returns: false, attendance: true, checklists: true,
    },
    quickActions: [
      { label: "New Order", href: "/sales/new" },
      { label: "Daily Sales", href: "/sales" },
      { label: "Expenses", href: "/expenses" },
      { label: "Staff Rota", href: "/attendance" },
    ],
    demoEmail: "demo@food.retailpulse.ng",
    demoPassword: "Demo1234!",
  },
  food_wholesale: {
    label: "Food Business (Wholesaler / Distributor)",
    shortLabel: "Food Wholesale",
    emoji: "🧊",
    tagline: "Frozen foods, food distribution & bulk food supply",
    description: "For frozen food distributors, bulk food suppliers, and food wholesalers. Track bulk stock, manage trade buyers, purchase orders, and wholesale pricing.",
    accentClass: "cyan",
    bgClass: "bg-cyan-600",
    textClass: "text-cyan-600",
    borderClass: "border-cyan-200",
    lightBgClass: "bg-cyan-50",
    badgeClass: "bg-cyan-100 text-cyan-700 border-cyan-200",
    modules: {
      inventory: true, purchases: true, suppliers: true,
      customers: true, loyalty: false, accounting: true,
      returns: true, attendance: true, checklists: true,
    },
    quickActions: [
      { label: "New Sale", href: "/sales/new" },
      { label: "Purchase Order", href: "/purchases?add=1" },
      { label: "Inventory", href: "/inventory" },
      { label: "P&L Report", href: "/accounting/profit-loss" },
    ],
    demoEmail: "demo@food.retailpulse.ng",
    demoPassword: "Demo1234!",
  },
  salon: {
    label: "Salon & Spa",
    shortLabel: "Salon & Spa",
    emoji: "✂️",
    tagline: "Appointments, spa services, staff schedules & beauty catalog",
    description: "Schedule client appointments, manage salon and spa services, track staff performance, and grow your clientele.",
    accentClass: "pink",
    bgClass: "bg-pink-500",
    textClass: "text-pink-600",
    borderClass: "border-pink-200",
    lightBgClass: "bg-pink-50",
    badgeClass: "bg-pink-100 text-pink-700 border-pink-200",
    modules: {
      inventory: false, purchases: false, suppliers: false,
      customers: true, loyalty: true, accounting: true,
      returns: false, attendance: true, checklists: true,
    },
    quickActions: [
      { label: "New Booking", href: "/sales/new" },
      { label: "Clients", href: "/customers" },
      { label: "Staff Schedule", href: "/attendance" },
      { label: "Revenue", href: "/reports" },
    ],
    demoEmail: "demo@salon.retailpulse.ng",
    demoPassword: "Demo1234!",
  },
  tailor: {
    label: "Fashion Designer",
    shortLabel: "Fashion Designer",
    emoji: "🧵",
    tagline: "Custom orders, fabric tracking & client measurements",
    description: "For fashion designers, tailors, and seamstresses who sew and sell. Take custom orders, track fabric & materials, manage client measurements, and invoice completed pieces.",
    accentClass: "teal",
    bgClass: "bg-teal-500",
    textClass: "text-teal-600",
    borderClass: "border-teal-200",
    lightBgClass: "bg-teal-50",
    badgeClass: "bg-teal-100 text-teal-700 border-teal-200",
    modules: {
      inventory: true, purchases: true, suppliers: true,
      customers: true, loyalty: true, accounting: true,
      returns: false, attendance: true, checklists: true,
    },
    quickActions: [
      { label: "New Order", href: "/sales/new" },
      { label: "Clients", href: "/customers" },
      { label: "Fabric Stock", href: "/inventory" },
      { label: "Expenses", href: "/expenses" },
    ],
    demoEmail: "demo@tailor.retailpulse.ng",
    demoPassword: "Demo1234!",
  },
};

export const BUSINESS_TYPE_LIST = (Object.entries(BUSINESS_TYPES) as [BusinessType, BusinessTypeConfig][]).map(
  ([type, config]) => ({ type, ...config })
);
