import { Switch, Route, Router as WouterRouter, Redirect } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Layout } from "@/components/layout";
import { AuthProvider, useAuth } from "@/context/auth";
import NotFound from "@/pages/not-found";

import Dashboard from "@/pages/dashboard";
import Inventory from "@/pages/inventory";
import Categories from "@/pages/categories";
import Sales from "@/pages/sales";
import NewSale from "@/pages/new-sale";
import Purchases from "@/pages/purchases";
import Suppliers from "@/pages/suppliers";
import Staff from "@/pages/staff";
import Expenses from "@/pages/expenses";
import Returns from "@/pages/returns";
import Reports from "@/pages/reports";
import Admin from "@/pages/admin";
import Attendance from "@/pages/attendance";
import Checklists from "@/pages/checklists";
import Addons from "@/pages/addons";
import Login from "@/pages/login";
import Signup from "@/pages/signup";
import Subscribe from "@/pages/subscribe";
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

function AppRoutes() {
  const { isAuthenticated, isLoading, hasActiveSubscription } = useAuth();

  if (isLoading) return <LoadingScreen />;

  if (!isAuthenticated) {
    return (
      <Switch>
        <Route path="/login" component={Login} />
        <Route path="/signup" component={Signup} />
        <Route component={() => <Redirect to="/login" />} />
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
        <Route path="/" component={Dashboard} />
        <Route path="/inventory" component={Inventory} />
        <Route path="/categories" component={Categories} />
        <Route path="/sales/new" component={NewSale} />
        <Route path="/sales" component={Sales} />
        <Route path="/purchases" component={Purchases} />
        <Route path="/suppliers" component={Suppliers} />
        <Route path="/staff" component={Staff} />
        <Route path="/expenses" component={Expenses} />
        <Route path="/returns" component={Returns} />
        <Route path="/reports" component={Reports} />
        <Route path="/attendance" component={Attendance} />
        <Route path="/checklists" component={Checklists} />
        <Route path="/addons" component={Addons} />
        <Route path="/admin" component={Admin} />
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
