import { 
  Heart, 
  Activity, 
  Thermometer, 
  Wind, 
  Droplets,
  TrendingUp,
  TrendingDown,
  Minus
} from "lucide-react";
import { cn } from "@/lib/utils";
import { vitalRanges } from "@shared/schema";

type VitalType = "heartRate" | "bloodPressure" | "oxygenSaturation" | "temperature" | "respiratoryRate";

interface VitalSignCardProps {
  type: VitalType;
  value: number | string;
  unit: string;
  trend?: "up" | "down" | "stable";
  isAbnormal?: boolean;
  compact?: boolean;
  previousValue?: number;
}

const vitalConfig: Record<VitalType, { 
  icon: typeof Heart; 
  label: string; 
  colorNormal: string;
  colorAbnormal: string;
}> = {
  heartRate: {
    icon: Heart,
    label: "Heart Rate",
    colorNormal: "text-rose-500",
    colorAbnormal: "text-rose-600",
  },
  bloodPressure: {
    icon: Activity,
    label: "Blood Pressure",
    colorNormal: "text-violet-500",
    colorAbnormal: "text-violet-600",
  },
  oxygenSaturation: {
    icon: Droplets,
    label: "SpO2",
    colorNormal: "text-sky-500",
    colorAbnormal: "text-sky-600",
  },
  temperature: {
    icon: Thermometer,
    label: "Temperature",
    colorNormal: "text-amber-500",
    colorAbnormal: "text-amber-600",
  },
  respiratoryRate: {
    icon: Wind,
    label: "Resp Rate",
    colorNormal: "text-emerald-500",
    colorAbnormal: "text-emerald-600",
  },
};

export function VitalSignCard({ 
  type, 
  value, 
  unit, 
  trend = "stable", 
  isAbnormal = false,
  compact = false,
  previousValue
}: VitalSignCardProps) {
  const config = vitalConfig[type];
  const Icon = config.icon;

  const TrendIcon = trend === "up" ? TrendingUp : trend === "down" ? TrendingDown : Minus;

  const range = type === "bloodPressure" 
    ? vitalRanges.bloodPressureSystolic 
    : vitalRanges[type as keyof typeof vitalRanges];

  if (compact) {
    return (
      <div 
        className={cn(
          "flex items-center justify-between p-3 rounded-md",
          isAbnormal 
            ? "bg-destructive/10 border border-destructive/30" 
            : "bg-muted/50"
        )}
        data-testid={`vital-card-compact-${type}`}
      >
        <div className="flex items-center gap-2">
          <Icon className={cn("h-4 w-4", isAbnormal ? config.colorAbnormal : config.colorNormal)} />
          <span className="text-sm text-muted-foreground">{config.label}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className={cn(
            "font-mono text-lg font-semibold",
            isAbnormal && "text-destructive"
          )}>
            {value}
          </span>
          <span className="text-xs text-muted-foreground">{unit}</span>
          {trend !== "stable" && (
            <TrendIcon className={cn(
              "h-3 w-3",
              trend === "up" ? "text-rose-500" : "text-emerald-500"
            )} />
          )}
        </div>
      </div>
    );
  }

  return (
    <div 
      className={cn(
        "relative p-4 rounded-lg transition-all duration-200",
        isAbnormal 
          ? "bg-destructive/10 border-2 border-destructive/40" 
          : "bg-card border border-card-border"
      )}
      data-testid={`vital-card-${type}`}
    >
      {isAbnormal && (
        <div className="absolute top-2 right-2">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-destructive opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-destructive"></span>
          </span>
        </div>
      )}
      
      <div className="flex items-start justify-between mb-3">
        <div className={cn(
          "p-2 rounded-lg",
          isAbnormal ? "bg-destructive/20" : "bg-muted"
        )}>
          <Icon className={cn(
            "h-5 w-5",
            isAbnormal ? "text-destructive" : config.colorNormal
          )} />
        </div>
        {trend !== "stable" && (
          <TrendIcon className={cn(
            "h-4 w-4",
            trend === "up" ? "text-rose-500" : "text-emerald-500"
          )} />
        )}
      </div>

      <p className="text-sm text-muted-foreground mb-1">{config.label}</p>
      
      <div className="flex items-baseline gap-1">
        <span className={cn(
          "font-mono text-3xl font-bold tracking-tight",
          isAbnormal && "text-destructive"
        )}>
          {value}
        </span>
        <span className="text-sm text-muted-foreground">{unit}</span>
      </div>

      {range && type !== "bloodPressure" && (
        <div className="mt-3">
          <div className="flex justify-between text-xs text-muted-foreground mb-1">
            <span>{range.min}</span>
            <span>Normal Range</span>
            <span>{range.max}</span>
          </div>
          <div className="h-1.5 bg-muted rounded-full overflow-hidden">
            <div 
              className={cn(
                "h-full rounded-full transition-all",
                isAbnormal ? "bg-destructive" : "bg-primary"
              )}
              style={{
                width: `${Math.min(100, Math.max(0, ((Number(value) - range.min) / (range.max - range.min)) * 100))}%`
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
