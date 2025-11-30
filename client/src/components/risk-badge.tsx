import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import type { RiskLevel } from "@shared/schema";
import { AlertTriangle, AlertCircle, CheckCircle, XCircle } from "lucide-react";

interface RiskBadgeProps {
  level: RiskLevel;
  score?: number;
  showScore?: boolean;
  size?: "sm" | "md" | "lg";
}

const riskConfig: Record<RiskLevel, {
  label: string;
  className: string;
  icon: typeof CheckCircle;
}> = {
  low: {
    label: "Low Risk",
    className: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30",
    icon: CheckCircle,
  },
  medium: {
    label: "Medium Risk",
    className: "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30",
    icon: AlertCircle,
  },
  high: {
    label: "High Risk",
    className: "bg-orange-500/15 text-orange-600 dark:text-orange-400 border-orange-500/30",
    icon: AlertTriangle,
  },
  critical: {
    label: "Critical",
    className: "bg-destructive/15 text-destructive border-destructive/30",
    icon: XCircle,
  },
};

export function RiskBadge({ level, score, showScore = false, size = "md" }: RiskBadgeProps) {
  const config = riskConfig[level];
  const Icon = config.icon;

  const sizeClasses = {
    sm: "text-xs px-2 py-0.5",
    md: "text-sm px-2.5 py-1",
    lg: "text-base px-3 py-1.5",
  };

  return (
    <Badge 
      variant="outline"
      className={cn(
        "font-semibold uppercase tracking-wide border gap-1.5",
        config.className,
        sizeClasses[size]
      )}
      data-testid={`badge-risk-${level}`}
    >
      <Icon className={cn(
        size === "sm" ? "h-3 w-3" : size === "lg" ? "h-5 w-5" : "h-4 w-4"
      )} />
      {config.label}
      {showScore && score !== undefined && (
        <span className="ml-1 font-mono">({score}%)</span>
      )}
    </Badge>
  );
}
