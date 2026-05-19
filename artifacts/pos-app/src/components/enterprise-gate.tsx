import { ReactNode } from "react";
import { useAuth } from "@/context/auth";
import { Button } from "@/components/ui/button";
import { Crown, Lock } from "lucide-react";
import { Link } from "wouter";

interface EnterpriseGateProps {
  children: ReactNode;
  feature: string;
  description?: string;
}

export function EnterpriseGate({ children, feature, description }: EnterpriseGateProps) {
  const { store } = useAuth();

  if (store?.plan === "enterprise") {
    return <>{children}</>;
  }

  return (
    <div className="flex flex-col items-center justify-center py-16 px-8 text-center border-2 border-dashed border-border rounded-2xl bg-muted/30">
      <div className="w-16 h-16 bg-amber-100 rounded-full flex items-center justify-center mb-4">
        <Crown className="w-8 h-8 text-amber-600" />
      </div>
      <h3 className="text-xl font-bold mb-2">{feature}</h3>
      <p className="text-muted-foreground mb-1 max-w-md">
        {description || `${feature} is an Enterprise-only feature.`}
      </p>
      <p className="text-sm text-muted-foreground mb-6">
        Your current plan: <span className="font-medium capitalize">{store?.plan || "trial"}</span>
      </p>
      <Link href="/subscribe">
        <Button className="gap-2">
          <Crown className="w-4 h-4" />
          Upgrade to Enterprise
        </Button>
      </Link>
    </div>
  );
}

interface PlanGateProps {
  children: ReactNode;
  allowedPlans: string[];
  feature: string;
}

export function PlanGate({ children, allowedPlans, feature }: PlanGateProps) {
  const { store } = useAuth();
  if (allowedPlans.includes(store?.plan || "trial")) return <>{children}</>;

  return (
    <div className="flex flex-col items-center justify-center py-10 px-8 text-center border-2 border-dashed border-border rounded-xl bg-muted/20">
      <Lock className="w-10 h-10 text-muted-foreground mb-3" />
      <h3 className="text-lg font-bold mb-2">{feature}</h3>
      <p className="text-sm text-muted-foreground mb-4">
        Available on higher plans. Current plan: <span className="capitalize font-medium">{store?.plan || "trial"}</span>
      </p>
      <Link href="/subscribe">
        <Button variant="outline" size="sm">View Plans</Button>
      </Link>
    </div>
  );
}
