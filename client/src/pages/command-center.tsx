import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Header } from "@/components/header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@/components/ui/select";
import { Link } from "wouter";
import {
  Activity,
  AlertTriangle,
  TrendingUp,
  TrendingDown,
  Minus,
  Users,
  Zap,
  Clock,
  ArrowRight,
  LayoutDashboard
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { Patient, Alert, WardSummary as WardSummaryType, RiskLevel, VitalSigns } from "@shared/schema";

const riskColors: Record<RiskLevel, string> = {
  low: "bg-emerald-500",
  medium: "bg-amber-500",
  high: "bg-orange-500",
  critical: "bg-red-500",
};

const riskBgColors: Record<RiskLevel, string> = {
  low: "bg-emerald-500/20 border-emerald-500/30",
  medium: "bg-amber-500/20 border-amber-500/30",
  high: "bg-orange-500/20 border-orange-500/30",
  critical: "bg-red-500/20 border-red-500/30 animate-pulse",
};

function RiskSparkline({ history, riskLevel }: { history: Patient["vitalsHistory"]; riskLevel: RiskLevel }) {
  if (!history || history.length < 2) return null;

  const recentHR = history.slice(-12).map((v: any) => (v as VitalSigns).heartRate);
  const min = Math.min(...recentHR);
  const max = Math.max(...recentHR);
  const range = max - min || 1;

  const points = recentHR.map((val, i) => {
    const x = (i / (recentHR.length - 1)) * 60;
    const y = 20 - ((val - min) / range) * 16;
    return `${x},${y}`;
  }).join(" ");

  const color = riskLevel === "critical" ? "#ef4444" :
    riskLevel === "high" ? "#f97316" :
      riskLevel === "medium" ? "#eab308" : "#22c55e";

  return (
    <svg width="60" height="24" className="opacity-80">
      <polyline
        points={points}
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function PatientHeatmapCell({ patient }: { patient: Patient }) {
  const getTrendIcon = () => {
    if (!patient.vitalsHistory || patient.vitalsHistory.length < 2) {
      return <Minus className="h-3 w-3" />;
    }
    const latest = (patient.vitalsHistory as any)[(patient.vitalsHistory as any).length - 1];
    const prev = (patient.vitalsHistory as any)[(patient.vitalsHistory as any).length - 2];

    const latestScore = (latest.heartRate > 100 ? 1 : 0) + (latest.oxygenSaturation < 95 ? 2 : 0);
    const prevScore = (prev.heartRate > 100 ? 1 : 0) + (prev.oxygenSaturation < 95 ? 2 : 0);

    if (latestScore > prevScore) return <TrendingUp className="h-3 w-3 text-red-400" />;
    if (latestScore < prevScore) return <TrendingDown className="h-3 w-3 text-emerald-400" />;
    return <Minus className="h-3 w-3 text-muted-foreground" />;
  };

  return (
    <Link href={`/patient/${patient.id}`}>
      <div
        className={cn(
          "p-3 rounded-lg border-2 cursor-pointer transition-all hover:scale-105 hover-elevate",
          riskBgColors[patient.riskLevel as RiskLevel]
        )}
        data-testid={`heatmap-cell-${patient.id}`}
      >
        <div className="flex items-center justify-between mb-2">
          <span className="font-semibold text-sm truncate max-w-[100px]">
            {patient.name.split(" ")[0]}
          </span>
          {getTrendIcon()}
        </div>
        <div className="flex items-center justify-between">
          <Badge
            variant="outline"
            className={cn(
              "text-xs px-1.5",
              patient.riskLevel === "critical" && "border-red-500 text-red-500",
              patient.riskLevel === "high" && "border-orange-500 text-orange-500"
            )}
          >
            {patient.roomNumber}
          </Badge>
          <RiskSparkline history={patient.vitalsHistory as any} riskLevel={patient.riskLevel as RiskLevel} />
        </div>
        <div className="mt-2 text-xs text-muted-foreground">
          <div className="flex justify-between">
            <span>HR: {patient.currentVitals.heartRate}</span>
            <span>SpO2: {patient.currentVitals.oxygenSaturation}%</span>
          </div>
        </div>
      </div>
    </Link>
  );
}

function RiskDistributionBar({ summary }: { summary: WardSummaryType }) {
  const total = summary.totalPatients || 1;

  return (
    <div className="space-y-2">
      <div className="flex h-4 rounded-full overflow-hidden">
        <div
          className="bg-red-500 transition-all"
          style={{ width: `${(summary.criticalRisk / total) * 100}%` }}
        />
        <div
          className="bg-orange-500 transition-all"
          style={{ width: `${(summary.highRisk / total) * 100}%` }}
        />
        <div
          className="bg-amber-500 transition-all"
          style={{ width: `${(summary.mediumRisk / total) * 100}%` }}
        />
        <div
          className="bg-emerald-500 transition-all"
          style={{ width: `${(summary.lowRisk / total) * 100}%` }}
        />
      </div>
      <div className="flex justify-between text-xs text-muted-foreground">
        <div className="flex items-center gap-1">
          <div className="w-2 h-2 rounded-full bg-red-500" />
          <span>Critical: {summary.criticalRisk}</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-2 h-2 rounded-full bg-orange-500" />
          <span>High: {summary.highRisk}</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-2 h-2 rounded-full bg-amber-500" />
          <span>Medium: {summary.mediumRisk}</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-2 h-2 rounded-full bg-emerald-500" />
          <span>Low: {summary.lowRisk}</span>
        </div>
      </div>
    </div>
  );
}

export default function CommandCenter() {
  const [selectedWard, setSelectedWard] = useState<string>("all");

  const { data: patients, isLoading: patientsLoading } = useQuery<Patient[]>({
    queryKey: ["/api/patients"],
    refetchInterval: 5000,
  });

  const { data: alerts } = useQuery<Alert[]>({
    queryKey: ["/api/alerts"],
    refetchInterval: 5000,
  });

  const { data: summary } = useQuery<WardSummaryType>({
    queryKey: ["/api/summary"],
    refetchInterval: 5000,
  });

  const activeAlerts = alerts?.filter(a => a.status === "active") || [];

  const filteredPatients = patients?.filter(p =>
    selectedWard === "all" || p.ward === selectedWard
  ) || [];

  const criticalPatients = filteredPatients.filter(p => p.riskLevel === "critical");
  const highRiskPatients = filteredPatients.filter(p => p.riskLevel === "high");
  const otherPatients = filteredPatients.filter(p => p.riskLevel !== "critical" && p.riskLevel !== "high");

  const wards = Array.from(new Set(patients?.map(p => p.ward) || []));

  return (
    <div className="min-h-screen bg-background">
      <Header alertCount={activeAlerts.length} />

      <main className="container mx-auto px-4 py-6 max-w-screen-2xl">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-xl bg-primary/10">
              <Zap className="h-8 w-8 text-primary" />
            </div>
            <div>
              <h2 className="text-2xl font-bold">Command Center</h2>
              <p className="text-muted-foreground">Real-time ward monitoring and risk overview</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Select value={selectedWard} onValueChange={setSelectedWard}>
              <SelectTrigger className="w-[180px]" data-testid="select-ward-filter">
                <SelectValue placeholder="Select Ward" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Wards</SelectItem>
                {wards.map(ward => (
                  <SelectItem key={ward} value={ward}>{ward}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Link href="/">
              <Button variant="outline">
                <LayoutDashboard className="h-4 w-4 mr-2" />
                Dashboard
              </Button>
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 mb-6">
          <Card className="lg:col-span-3">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2">
                <Activity className="h-5 w-5" />
                Ward Risk Distribution
              </CardTitle>
            </CardHeader>
            <CardContent>
              {summary ? (
                <RiskDistributionBar summary={summary} />
              ) : (
                <Skeleton className="h-12 w-full" />
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5" />
                Quick Stats
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Total Patients</span>
                <span className="font-bold text-2xl">{summary?.totalPatients || 0}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Active Alerts</span>
                <Badge variant="destructive">{activeAlerts.length}</Badge>
              </div>
            </CardContent>
          </Card>
        </div>

        {criticalPatients.length > 0 && (
          <Card className="mb-6 border-red-500/50 bg-red-500/5">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-red-500">
                <AlertTriangle className="h-5 w-5 animate-pulse" />
                Critical Patients - Immediate Attention Required
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
                {criticalPatients.map(patient => (
                  <PatientHeatmapCell key={patient.id} patient={patient} />
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {highRiskPatients.length > 0 && (
          <Card className="mb-6 border-orange-500/30">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-orange-500">
                <TrendingUp className="h-5 w-5" />
                High Risk Patients - Close Monitoring
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
                {highRiskPatients.map(patient => (
                  <PatientHeatmapCell key={patient.id} patient={patient} />
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              All Patients Overview
            </CardTitle>
          </CardHeader>
          <CardContent>
            {patientsLoading ? (
              <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
                {Array.from({ length: 12 }).map((_, i) => (
                  <Skeleton key={i} className="h-28 w-full rounded-lg" />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
                {filteredPatients
                  .sort((a, b) => {
                    const order = { critical: 0, high: 1, medium: 2, low: 3 };
                    return order[a.riskLevel as RiskLevel] - order[b.riskLevel as RiskLevel];
                  })
                  .map(patient => (
                    <PatientHeatmapCell key={patient.id} patient={patient} />
                  ))}
              </div>
            )}
          </CardContent>
        </Card>

        {activeAlerts.length > 0 && (
          <Card className="mt-6">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-5 w-5" />
                Recent Alert Timeline
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {activeAlerts.slice(0, 5).map((alert, index) => (
                  <div
                    key={alert.id}
                    className="flex items-center gap-4 p-3 rounded-lg bg-muted/50"
                  >
                    <div className={cn(
                      "w-2 h-2 rounded-full",
                      alert.severity === "critical" ? "bg-red-500 animate-pulse" : "bg-orange-500"
                    )} />
                    <div className="flex-1">
                      <p className="font-medium text-sm">{alert.patientName}</p>
                      <p className="text-xs text-muted-foreground">{alert.message}</p>
                    </div>
                    <Link href={`/patient/${alert.patientId}`}>
                      <Button size="sm" variant="ghost">
                        <ArrowRight className="h-4 w-4" />
                      </Button>
                    </Link>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
}
