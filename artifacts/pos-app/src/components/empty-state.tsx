import { type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: {
    label: string;
    href?: string;
    onClick?: () => void;
  };
  secondaryAction?: {
    label: string;
    href?: string;
    onClick?: () => void;
  };
  tip?: string;
}

export function EmptyState({ icon: Icon, title, description, action, secondaryAction, tip }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-6 text-center space-y-4">
      <div className="w-14 h-14 rounded-2xl bg-muted flex items-center justify-center">
        <Icon className="w-7 h-7 text-muted-foreground/60" />
      </div>
      <div className="space-y-1 max-w-sm">
        <p className="font-semibold text-base">{title}</p>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      {(action || secondaryAction) && (
        <div className="flex items-center gap-2 pt-1">
          {action && (
            action.href ? (
              <Link href={action.href}>
                <Button size="sm" className="gap-2">{action.label}</Button>
              </Link>
            ) : (
              <Button size="sm" className="gap-2" onClick={action.onClick}>{action.label}</Button>
            )
          )}
          {secondaryAction && (
            secondaryAction.href ? (
              <Link href={secondaryAction.href}>
                <Button size="sm" variant="outline">{secondaryAction.label}</Button>
              </Link>
            ) : (
              <Button size="sm" variant="outline" onClick={secondaryAction.onClick}>{secondaryAction.label}</Button>
            )
          )}
        </div>
      )}
      {tip && (
        <p className="text-xs text-muted-foreground/70 max-w-xs pt-1">
          💡 {tip}
        </p>
      )}
    </div>
  );
}
