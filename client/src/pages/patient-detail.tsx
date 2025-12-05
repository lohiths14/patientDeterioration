import { useRoute, Link } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Header } from "@/components/header";
import { VitalSignCard } from "@/components/vital-sign-card";
import { VitalsChart } from "@/components/vitals-chart";
import { RiskBadge } from "@/components/risk-badge";
import { AICopilotPanel } from "@/components/ai-copilot-panel";
import { ScenarioSimulator } from "@/components/scenario-simulator";
import { Medications } from "@/components/medications";
import { Prescriptions } from "@/components/prescriptions";
import { ReportUpload } from "@/components/report-upload";
import { DailyCheckComponent } from "@/components/daily-check";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  ArrowLeft,
  MapPin,
  Calendar,
  Stethoscope,
  Clock,
  Brain,
  TrendingUp,
  AlertTriangle,
  FileText,
  Beaker,
  Sparkles,
  Download,
  CheckCircle,
  AlertOctagon,
  ShieldAlert
} from "lucide-react";
import { format, formatDistanceToNow } from "date-fns";
import type { Patient, RiskLevel, Medication, Prescription } from "@shared/schema";
import { vitalRanges } from "@shared/schema";
import { generatePatientReport } from "@/lib/pdf-export";

function isVitalAbnormal(type: keyof typeof vitalRanges, value: number): boolean {
  const range = vitalRanges[type];
  return value < range.min || value > range.max;
}

function getVitalTrend(history: Patient["vitalsHistory"], type: string): "up" | "down" | "stable" {
  if (!history || history.length < 2) return "stable";
  const latest = history[history.length - 1];
  const previous = history[history.length - 2];
  const latestVal = latest[type as keyof typeof latest] as number;
  const prevVal = previous[type as keyof typeof previous] as number;
  if (latestVal > prevVal + 1) return "up";
  if (latestVal < prevVal - 1) return "down";
  return "stable";
}

export default function PatientDetail() {
  const [, params] = useRoute("/patient/:id");
  const patientId = params?.id;

  const { data: patient, isLoading, error } = useQuery<Patient>({
    queryKey: ["/api/patients", patientId],
    enabled: !!patientId,
    refetchInterval: 5000,
  });

  const { data: medications } = useQuery<Medication[]>({
    queryKey: [`/api/patients/${patientId}/medications`],
    enabled: !!patientId,
  });

  const { data: prescriptions } = useQuery<Prescription[]>({
    queryKey: [`/api/patients/${patientId}/prescriptions`],
    enabled: !!patientId,
  });

  const { toast } = useToast();
  const queryClient = useQueryClient();

  const markNormalMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/patients/${patientId}/mark-normal`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/patients", patientId] });
      toast({ title: "Patient marked as normal", description: "Risk level reset and alerts resolved." });
    },
  });

  const markCriticalMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/patients/${patientId}/mark-critical`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/patients", patientId] });
      toast({ title: "Patient marked as critical", description: "Risk level set to critical. Alert created.", variant: "destructive" });
    },
  });

  const markHighRiskMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/patients/${patientId}/mark-high-risk`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/patients", patientId] });
      toast({ title: "Patient marked as high risk", description: "Risk level set to high. Alert created." });
    },
  });

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="container mx-auto px-4 py-6 max-w-screen-2xl">
          <Skeleton className="h-10 w-48 mb-6" />
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Card>
              <CardContent className="p-6">
                <Skeleton className="h-20 w-20 rounded-full mb-4" />
                <Skeleton className="h-8 w-3/4 mb-2" />
                <Skeleton className="h-4 w-1/2 mb-4" />
                <Skeleton className="h-24 w-full" />
              </CardContent>
            </Card>
            <div className="lg:col-span-2">
              <Card>
                <CardContent className="p-6">
                  <Skeleton className="h-[400px] w-full" />
                </CardContent>
              </Card>
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (error || !patient) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="container mx-auto px-4 py-6 max-w-screen-2xl">
          <Link href="/">
            <Button variant="ghost" className="mb-6">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Dashboard
            </Button>
          </Link>
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-16">
              <AlertTriangle className="h-16 w-16 text-destructive mb-4" />
              <h2 className="text-xl font-semibold mb-2">Patient Not Found</h2>
              <p className="text-muted-foreground mb-4">
                The patient you're looking for doesn't exist or has been removed.
              </p>
              <Link href="/">
                <Button>Return to Dashboard</Button>
              </Link>
            </CardContent>
          </Card>
        </main>
      </div>
    );
  }

  const vitals = patient.currentVitals;
  const initials = patient.name.split(" ").map(n => n[0]).join("").toUpperCase();
  const admissionDate = new Date(patient.admissionDate);

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <main className="container mx-auto px-4 py-6 max-w-screen-2xl">
        <div className="flex items-center justify-between mb-6">
          <Link href="/">
            <Button variant="ghost" data-testid="button-back">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Dashboard
            </Button>
          </Link>
          <div className="flex items-center gap-3 flex-wrap">
            <Button
              onClick={() => generatePatientReport(patient, medications || [], prescriptions || [])}
              className="gap-2"
            >
              Export PDF
            </Button>
            <Button
              variant="outline"
              className="gap-2 text-green-600 hover:text-green-700 hover:bg-green-50"
              onClick={() => markNormalMutation.mutate()}
              disabled={markNormalMutation.isPending || patient.riskLevel === "low"}
            >
              <CheckCircle className="h-4 w-4" />
              Mark as Normal
            </Button>
            <Button
              variant="outline"
              className="gap-2 text-amber-600 hover:text-amber-700 hover:bg-amber-50"
              onClick={() => markHighRiskMutation.mutate()}
              disabled={markHighRiskMutation.isPending || patient.riskLevel === "high"}
            >
              <ShieldAlert className="h-4 w-4" />
              Mark as High Risk
            </Button>
            <Button
              variant="outline"
              className="gap-2 text-red-600 hover:text-red-700 hover:bg-red-50"
              onClick={() => markCriticalMutation.mutate()}
              disabled={markCriticalMutation.isPending || patient.riskLevel === "critical"}
            >
              <AlertOctagon className="h-4 w-4" />
              Mark as Critical
            </Button>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Clock className="h-4 w-4" />
              <span>Last updated: {format(new Date(vitals.timestamp), "HH:mm:ss")}</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="space-y-6">
            <Card data-testid="card-patient-info">
              <CardContent className="p-6">
                <div className="flex items-start gap-4 mb-6">
                  <Avatar className="h-16 w-16 border-2 border-muted">
                    <AvatarFallback className="bg-primary/10 text-primary text-xl font-semibold">
                      {initials}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1">
                    <h2 className="text-xl font-semibold" data-testid="text-patient-name">
                      {patient.name}
                    </h2>
                    <p className="text-muted-foreground">
                      {patient.age} years old, {patient.gender.charAt(0).toUpperCase() + patient.gender.slice(1)}
                    </p>
                    <div className="mt-2">
                      <RiskBadge level={patient.riskLevel as RiskLevel} score={patient.riskScore} showScore size="lg" />
                    </div>
                  </div>
                </div>

                <div className="space-y-3 text-sm">
                  <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                    <MapPin className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <p className="text-muted-foreground">Room Number</p>
                      <p className="font-medium">{patient.roomNumber}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                    <Stethoscope className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <p className="text-muted-foreground">Ward</p>
                      <p className="font-medium">{patient.ward}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                    <Calendar className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <p className="text-muted-foreground">Admitted</p>
                      <p className="font-medium">
                        {format(admissionDate, "MMM d, yyyy")}
                        <span className="text-muted-foreground ml-1">
                          ({formatDistanceToNow(admissionDate, { addSuffix: true })})
                        </span>
                      </p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-lg">
                  <FileText className="h-5 w-5" />
                  Diagnosis
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm leading-relaxed">{patient.diagnosis}</p>
              </CardContent>
            </Card>

            <ScenarioSimulator patientId={patient.id} currentVitals={vitals} />
          </div>

          <div className="lg:col-span-2 space-y-6">
            <Card data-testid="card-current-vitals">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2">
                  <TrendingUp className="h-5 w-5" />
                  Current Vital Signs
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                  <VitalSignCard
                    type="heartRate"
                    value={vitals.heartRate}
                    unit="bpm"
                    trend={getVitalTrend(patient.vitalsHistory, "heartRate")}
                    isAbnormal={isVitalAbnormal("heartRate", vitals.heartRate)}
                  />
                  <VitalSignCard
                    type="bloodPressure"
                    value={`${vitals.bloodPressureSystolic}/${vitals.bloodPressureDiastolic}`}
                    unit="mmHg"
                    trend={getVitalTrend(patient.vitalsHistory, "bloodPressureSystolic")}
                    isAbnormal={isVitalAbnormal("bloodPressureSystolic", vitals.bloodPressureSystolic) ||
                      isVitalAbnormal("bloodPressureDiastolic", vitals.bloodPressureDiastolic)}
                  />
                  <VitalSignCard
                    type="oxygenSaturation"
                    value={vitals.oxygenSaturation}
                    unit="%"
                    trend={getVitalTrend(patient.vitalsHistory, "oxygenSaturation")}
                    isAbnormal={isVitalAbnormal("oxygenSaturation", vitals.oxygenSaturation)}
                  />
                  <VitalSignCard
                    type="temperature"
                    value={vitals.temperature.toFixed(1)}
                    unit="°C"
                    trend={getVitalTrend(patient.vitalsHistory, "temperature")}
                    isAbnormal={isVitalAbnormal("temperature", vitals.temperature)}
                  />
                  <VitalSignCard
                    type="respiratoryRate"
                    value={vitals.respiratoryRate}
                    unit="/min"
                    trend={getVitalTrend(patient.vitalsHistory, "respiratoryRate")}
                    isAbnormal={isVitalAbnormal("respiratoryRate", vitals.respiratoryRate)}
                  />
                </div>
              </CardContent>
            </Card>

            <Tabs defaultValue="insights" className="w-full">
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="insights" className="gap-2" data-testid="tab-ai-insights">
                  <Sparkles className="h-4 w-4" />
                  AI Insights
                </TabsTrigger>
                <TabsTrigger value="history" className="gap-2" data-testid="tab-vital-history">
                  <TrendingUp className="h-4 w-4" />
                  Vital History
                </TabsTrigger>
                <TabsTrigger value="clinical" className="gap-2">
                  <Stethoscope className="h-4 w-4" />
                  Clinical Care
                </TabsTrigger>
              </TabsList>
              <TabsContent value="insights" className="mt-4">
                <AICopilotPanel patientId={patient.id} />
              </TabsContent>
              <TabsContent value="history" className="mt-4">
                {patient.vitalsHistory && patient.vitalsHistory.length > 0 && (
                  <VitalsChart history={patient.vitalsHistory as any} />
                )}
              </TabsContent>
              <TabsContent value="clinical" className="mt-4 space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <DailyCheckComponent patientId={patient.id} />
                  <ReportUpload patientId={patient.id} />
                </div>
                <Medications patientId={patient.id} />
                <Prescriptions patientId={patient.id} />
              </TabsContent>
            </Tabs>
          </div>
        </div>
      </main>
    </div>
  );
}
