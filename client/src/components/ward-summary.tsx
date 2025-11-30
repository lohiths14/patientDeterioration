import { Card, CardContent } from "@/components/ui/card";
import { 
  Users, 
  ShieldCheck, 
  AlertCircle, 
  AlertTriangle, 
  XCircle,
  Bell
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { WardSummary as WardSummaryType } from "@shared/schema";

interface WardSummaryProps {
  summary: WardSummaryType;
}

interface StatCardProps {
  icon: typeof Users;
  label: string;
  value: number;
  colorClass: string;
  bgClass: string;
}

function StatCard({ icon: Icon, label, value, colorClass, bgClass }: StatCardProps) {
  return (
    <Card className="hover-elevate" data-testid={`stat-card-${label.toLowerCase().replace(/\s/g, "-")}`}>
      <CardContent className="p-4">
        <div className="flex items-center gap-3">
          <div className={cn("p-2.5 rounded-lg", bgClass)}>
            <Icon className={cn("h-5 w-5", colorClass)} />
          </div>
          <div>
            <p className="text-2xl font-bold font-mono">{value}</p>
            <p className="text-sm text-muted-foreground">{label}</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export function WardSummary({ summary }: WardSummaryProps) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
      <StatCard
        icon={Users}
        label="Total Patients"
        value={summary.totalPatients}
        colorClass="text-primary"
        bgClass="bg-primary/10"
      />
      <StatCard
        icon={ShieldCheck}
        label="Low Risk"
        value={summary.lowRisk}
        colorClass="text-emerald-500"
        bgClass="bg-emerald-500/10"
      />
      <StatCard
        icon={AlertCircle}
        label="Medium Risk"
        value={summary.mediumRisk}
        colorClass="text-amber-500"
        bgClass="bg-amber-500/10"
      />
      <StatCard
        icon={AlertTriangle}
        label="High Risk"
        value={summary.highRisk}
        colorClass="text-orange-500"
        bgClass="bg-orange-500/10"
      />
      <StatCard
        icon={XCircle}
        label="Critical"
        value={summary.criticalRisk}
        colorClass="text-destructive"
        bgClass="bg-destructive/10"
      />
      <StatCard
        icon={Bell}
        label="Active Alerts"
        value={summary.activeAlerts}
        colorClass="text-violet-500"
        bgClass="bg-violet-500/10"
      />
    </div>
  );
}
