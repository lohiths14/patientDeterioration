import { useRoute, Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Header } from "@/components/header";
import { VitalSignCard } from "@/components/vital-sign-card";
import { VitalsChart } from "@/components/vitals-chart";
import { RiskBadge } from "@/components/risk-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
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
  User
} from "lucide-react";
import { format, formatDistanceToNow } from "date-fns";
import type { Patient } from "@shared/schema";
import { vitalRanges } from "@shared/schema";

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
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Clock className="h-4 w-4" />
            <span>Last updated: {format(new Date(vitals.timestamp), "HH:mm:ss")}</span>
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
                      <RiskBadge level={patient.riskLevel} score={patient.riskScore} showScore size="lg" />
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

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Brain className="h-5 w-5" />
                  AI Risk Assessment
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Confidence Score</span>
                  <Badge variant="outline" className="font-mono">
                    {patient.riskScore}%
                  </Badge>
                </div>
                <div className="h-2 bg-muted rounded-full overflow-hidden">
                  <div 
                    className={`h-full transition-all rounded-full ${
                      patient.riskLevel === "low" ? "bg-emerald-500" :
                      patient.riskLevel === "medium" ? "bg-amber-500" :
                      patient.riskLevel === "high" ? "bg-orange-500" :
                      "bg-destructive"
                    }`}
                    style={{ width: `${patient.riskScore}%` }}
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  AI model continuously analyzes vital sign patterns to predict deterioration risk.
                  Higher scores indicate greater confidence in the risk assessment.
                </p>
              </CardContent>
            </Card>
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

            {patient.vitalsHistory && patient.vitalsHistory.length > 0 && (
              <VitalsChart history={patient.vitalsHistory} />
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
