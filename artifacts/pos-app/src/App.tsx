import { Switch, Route, Router as WouterRouter, Redirect } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Layout } from "@/components/layout";
import { AuthProvider, useAuth } from "@/context/auth";
import NotFound from "@/pages/not-found";

import Dashboard from "@/pages/dashboard";
import Inventory from "@/pages/inventory";
import Customers from "@/pages/customers";
import Unpaid from "@/pages/unpaid";
import PaymentHub from "@/pages/payment-hub";
import SupplierLedger from "@/pages/supplier-ledger";
import FundTransfers from "@/pages/fund-transfers";
import SmsPage from "@/pages/sms";
import VouchersPage from "@/pages/vouchers";

import AccountingPayments from "@/pages/accounting-payments";
import AccountingExpenseReports from "@/pages/accounting-expense-reports";
import AccountingPaymentReports from "@/pages/accounting-payment-reports";
import AccountingProfitLoss from "@/pages/accounting-profit-loss";
import AccountingBalanceSheet from "@/pages/accounting-balance-sheet";
import AccountingCashFlow from "@/pages/accounting-cash-flow";

import PeopleStaffPerformance from "@/pages/people-staff-performance";
import PeopleSupplierReports from "@/pages/people-supplier-reports";
import PeopleCustomerReports from "@/pages/people-customer-reports";
import PeopleLoyalty from "@/pages/people-loyalty";
import Categories from "@/pages/categories";
import Brands from "@/pages/brands";
import Sales from "@/pages/sales";
import NewSale from "@/pages/new-sale";
import Purchases from "@/pages/purchases";
import Suppliers from "@/pages/suppliers";
import Staff from "@/pages/staff";
import Expenses from "@/pages/expenses";
import Returns from "@/pages/returns";
import Reports from "@/pages/reports";
import Admin from "@/pages/admin";
import Settings from "@/pages/settings";
import Attendance from "@/pages/attendance";
import Checklists from "@/pages/checklists";
import Addons from "@/pages/addons";
import Login from "@/pages/login";
import BusinessLogin from "@/pages/business-login";
import Signup from "@/pages/signup";
import ForgotPassword from "@/pages/forgot-password";
import ResetPassword from "@/pages/reset-password";
import Subscribe from "@/pages/subscribe";
import Landing from "@/pages/landing";
import GiftRegistry from "@/pages/gift-registry";
import EcommerceComingSoon from "@/pages/ecommerce-coming-soon";
import EcommercePage from "@/pages/ecommerce";
import Storefront from "@/pages/storefront";
import Marketplace from "@/pages/marketplace";
import SupermarketDashboard from "@/pages/dashboards/supermarket";
import FashionDashboard from "@/pages/dashboards/fashion";
import FoodDashboard from "@/pages/dashboards/food";
import ReadyToWearDashboard from "@/pages/dashboards/ready-to-wear";
import SalonDashboard from "@/pages/dashboards/salon";
import TailorDashboard from "@/pages/dashboards/tailor";
import { OnboardingChecklist } from "@/components/onboarding-checklist";
import { WelcomeModal } from "@/components/welcome-modal";
import { Loader2 } from "lucide-react";

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
});

function LoadingScreen() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <Loader2 className="w-8 h-8 animate-spin text-primary" />
    </div>
  );
}

function SmartDashboard() {
  const { user } = useAuth();
  let content: React.ReactNode;
  switch (user?.businessType) {
    case "supermarket": content = <SupermarketDashboard />; break;
    case "fashion":     content = <FashionDashboard />; break;
    case "food":        content = <FoodDashboard />; break;
    case "ready_to_wear": content = <ReadyToWearDashboard />; break;
    case "salon":       content = <SalonDashboard />; break;
    case "tailor":      content = <TailorDashboard />; break;
    default:            content = <Dashboard />; break;
  }
  return (
    <>
      <WelcomeModal />
      <OnboardingChecklist />
      {content}
    </>
  );
}

function AppRoutes() {
  const { isAuthenticated, isLoading, hasActiveSubscription } = useAuth();

  if (isLoading) return <LoadingScreen />;

  if (!isAuthenticated) {
    return (
      <Switch>
        <Route path="/" component={Landing} />
        <Route path="/login" component={Login} />
        <Route path="/login/:type" component={BusinessLogin} />
        <Route path="/signup" component={Signup} />
        <Route path="/shop" component={Marketplace} />
        <Route path="/shop/coming-soon" component={EcommerceComingSoon} />
        <Route path="/shop/:slug" component={Storefront} />
        <Route path="/forgot-password" component={ForgotPassword} />
        <Route path="/reset-password" component={ResetPassword} />
        <Route component={() => <Redirect to="/" />} />
      </Switch>
    );
  }

  if (!hasActiveSubscription) {
    return (
      <Switch>
        <Route path="/subscribe" component={Subscribe} />
        <Route component={() => <Redirect to="/subscribe" />} />
      </Switch>
    );
  }

  return (
    <Layout>
      <Switch>
        {/* Core — SmartDashboard routes based on businessType */}
        <Route path="/" component={SmartDashboard} />
        <Route path="/reports" component={Reports} />

        {/* Inventory */}
        <Route path="/inventory" component={Inventory} />
        <Route path="/categories" component={Categories} />
        <Route path="/brands" component={Brands} />
        <Route path="/purchases" component={Purchases} />
        <Route path="/returns" component={Returns} />

        {/* Sales */}
        <Route path="/sales/new" component={NewSale} />
        <Route path="/sales" component={Sales} />

        {/* People — Staff */}
        <Route path="/staff" component={Staff} />
        <Route path="/attendance" component={Attendance} />
        <Route path="/people/staff-performance" component={PeopleStaffPerformance} />

        {/* People — Customers */}
        <Route path="/customers" component={Customers} />
        <Route path="/unpaid" component={Unpaid} />
        <Route path="/people/loyalty" component={PeopleLoyalty} />
        <Route path="/people/customer-reports" component={PeopleCustomerReports} />

        {/* People — Suppliers */}
        <Route path="/suppliers" component={Suppliers} />
        <Route path="/people/supplier-reports" component={PeopleSupplierReports} />

        {/* Payment Hub */}
        <Route path="/payment-hub" component={PaymentHub} />
        <Route path="/supplier-ledger" component={SupplierLedger} />
        <Route path="/fund-transfers" component={FundTransfers} />
        <Route path="/sms" component={SmsPage} />
        <Route path="/vouchers" component={VouchersPage} />

        {/* Accounting */}
        <Route path="/expenses" component={Expenses} />
        <Route path="/accounting/payments" component={AccountingPayments} />
        <Route path="/accounting/expense-reports" component={AccountingExpenseReports} />
        <Route path="/accounting/payment-reports" component={AccountingPaymentReports} />
        <Route path="/accounting/profit-loss" component={AccountingProfitLoss} />
        <Route path="/accounting/balance-sheet" component={AccountingBalanceSheet} />
        <Route path="/accounting/cash-flow" component={AccountingCashFlow} />

        {/* Gift Registry */}
        <Route path="/gift-registry" component={GiftRegistry} />

        {/* Enterprise */}
        <Route path="/checklists" component={Checklists} />
        <Route path="/addons" component={Addons} />

        {/* E-commerce / Online Store */}
        <Route path="/ecommerce" component={EcommercePage} />
        <Route path="/shop" component={EcommerceComingSoon} />
        <Route path="/shop/coming-soon" component={EcommerceComingSoon} />
        <Route path="/shop/:slug" component={Storefront} />

        {/* Admin */}
        <Route path="/admin" component={Admin} />
        <Route path="/settings" component={Settings} />
        <Route path="/subscribe" component={Subscribe} />

        <Route component={NotFound} />
      </Switch>
    </Layout>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <AuthProvider>
            <AppRoutes />
          </AuthProvider>
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
