import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  AlertTriangle,
  Clock,
  Heart,
  Activity,
  Thermometer,
  Wind,
  Droplets,
  Users,
  Zap,
  ArrowRight,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Timer,
  Stethoscope,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDistanceToNow } from "date-fns";

interface TriagePatient {
  patientId: string;
  patientName: string;
  roomNumber: string;
  ward: string;
  age: number;
  diagnosis: string;
  triageLevel: "immediate" | "urgent" | "delayed" | "minor" | "deceased";
  triageScore: number;
  isEmergency: boolean;
  emergencyType: string;
  severity: "warning" | "critical" | "life_threatening";
  immediateActions: string[];
  riskFactors: string[];
  currentVitals: {
    heartRate: number;
    bloodPressureSystolic: number;
    bloodPressureDiastolic: number;
    oxygenSaturation: number;
    temperature: number;
    respiratoryRate: number;
    timestamp: string;
  };
  timestamp: string;
}

interface TriageQueueResponse {
  timestamp: string;
  totalPatients: number;
  immediate: number;
  urgent: number;
  delayed: number;
  minor: number;
  emergencyCount: number;
  patients: TriagePatient[];
}

const triageLevelConfig = {
  immediate: {
    label: "IMMEDIATE",
    color: "bg-red-600 text-white",
    borderColor: "border-red-600",
    bgColor: "bg-red-50 dark:bg-red-950/30",
    icon: AlertTriangle,
    description: "Life-threatening - requires immediate intervention",
  },
  urgent: {
    label: "URGENT",
    color: "bg-orange-500 text-white",
    borderColor: "border-orange-500",
    bgColor: "bg-orange-50 dark:bg-orange-950/30",
    icon: Clock,
    description: "Serious condition - requires urgent care within 15 minutes",
  },
  delayed: {
    label: "DELAYED",
    color: "bg-yellow-500 text-white",
    borderColor: "border-yellow-500",
    bgColor: "bg-yellow-50 dark:bg-yellow-950/30",
    icon: Timer,
    description: "Stable condition - can wait for treatment",
  },
  minor: {
    label: "MINOR",
    color: "bg-green-500 text-white",
    borderColor: "border-green-500",
    bgColor: "bg-green-50 dark:bg-green-950/30",
    icon: CheckCircle2,
    description: "Minor injuries/illness - routine care",
  },
  deceased: {
    label: "DECEASED",
    color: "bg-gray-700 text-white",
    borderColor: "border-gray-700",
    bgColor: "bg-gray-50 dark:bg-gray-950/30",
    icon: AlertCircle,
    description: "No signs of life",
  },
};

export function EmergencyTriage() {
  const [selectedPatient, setSelectedPatient] = useState<TriagePatient | null>(null);

  const {
    data: triageData,
    isLoading,
    refetch,
    isFetching,
  } = useQuery<TriageQueueResponse>({
    queryKey: ["/api/emergency/triage-queue"],
    refetchInterval: 10000, // Refresh every 10 seconds
  });

  if (isLoading) {
    return (
      <Card className="h-full">
        <CardContent className="flex items-center justify-center py-12">
          <div className="flex flex-col items-center gap-4">
            <RefreshCw className="h-8 w-8 animate-spin text-primary" />
            <p className="text-muted-foreground">Loading triage queue...</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!triageData) {
    return (
      <Card className="h-full">
        <CardContent className="flex items-center justify-center py-12">
          <p className="text-muted-foreground">Unable to load triage data</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
        <Card className="border-l-4 border-l-red-600">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wide">Immediate</p>
                <p className="text-3xl font-bold text-red-600">{triageData.immediate}</p>
              </div>
              <AlertTriangle className="h-8 w-8 text-red-600" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-orange-500">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wide">Urgent</p>
                <p className="text-3xl font-bold text-orange-500">{triageData.urgent}</p>
              </div>
              <Clock className="h-8 w-8 text-orange-500" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-yellow-500">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wide">Delayed</p>
                <p className="text-3xl font-bold text-yellow-500">{triageData.delayed}</p>
              </div>
              <Timer className="h-8 w-8 text-yellow-500" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-green-500">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wide">Minor</p>
                <p className="text-3xl font-bold text-green-500">{triageData.minor}</p>
              </div>
              <CheckCircle2 className="h-8 w-8 text-green-500" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-purple-600">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wide">Emergency</p>
                <p className="text-3xl font-bold text-purple-600">{triageData.emergencyCount}</p>
              </div>
              <Zap className="h-8 w-8 text-purple-600" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-blue-500">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wide">Total</p>
                <p className="text-3xl font-bold text-blue-500">{triageData.totalPatients}</p>
              </div>
              <Users className="h-8 w-8 text-blue-500" />
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Triage Queue */}
        <div className="lg:col-span-2">
          <Card className="h-full">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="flex items-center gap-2">
                <Stethoscope className="h-5 w-5" />
                Emergency Triage Queue
              </CardTitle>
              <Button
                variant="outline"
                size="sm"
                onClick={() => refetch()}
                disabled={isFetching}
              >
                <RefreshCw className={cn("h-4 w-4 mr-2", isFetching && "animate-spin")} />
                Refresh
              </Button>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[500px] pr-4">
                <div className="space-y-3">
                  {triageData.patients.map((patient, index) => (
                    <TriagePatientCard
                      key={patient.patientId}
                      patient={patient}
                      rank={index + 1}
                      isSelected={selectedPatient?.patientId === patient.patientId}
                      onClick={() => setSelectedPatient(patient)}
                    />
                  ))}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>
        </div>

        {/* Patient Details Panel */}
        <div>
          <Card className="h-full">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-lg">
                <Activity className="h-5 w-5" />
                Patient Details
              </CardTitle>
            </CardHeader>
            <CardContent>
              {selectedPatient ? (
                <PatientDetailsPanel patient={selectedPatient} />
              ) : (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <Users className="h-12 w-12 text-muted-foreground mb-4" />
                  <p className="text-muted-foreground">
                    Select a patient from the triage queue to view details
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

interface TriagePatientCardProps {
  patient: TriagePatient;
  rank: number;
  isSelected: boolean;
  onClick: () => void;
}

function TriagePatientCard({ patient, rank, isSelected, onClick }: TriagePatientCardProps) {
  const config = triageLevelConfig[patient.triageLevel];
  const IconComponent = config.icon;

  return (
    <div
      className={cn(
        "p-4 rounded-lg border-2 cursor-pointer transition-all",
        config.bgColor,
        config.borderColor,
        isSelected && "ring-2 ring-primary ring-offset-2",
        patient.isEmergency && "animate-pulse"
      )}
      onClick={onClick}
    >
      <div className="flex items-start gap-4">
        {/* Rank Badge */}
        <div
          className={cn(
            "flex items-center justify-center w-10 h-10 rounded-full font-bold text-lg",
            config.color
          )}
        >
          {rank}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-2">
              <span className="font-semibold truncate">{patient.patientName}</span>
              <Badge variant="outline" className="text-xs shrink-0">
                Room {patient.roomNumber}
              </Badge>
            </div>
            <Badge className={cn("shrink-0", config.color)}>
              <IconComponent className="h-3 w-3 mr-1" />
              {config.label}
            </Badge>
          </div>

          <p className="text-sm text-muted-foreground mb-2">{patient.diagnosis}</p>

          {/* Vitals Summary */}
          <div className="flex flex-wrap gap-3 text-xs">
            <span
              className={cn(
                "flex items-center gap-1",
                patient.currentVitals.heartRate < 60 || patient.currentVitals.heartRate > 100
                  ? "text-red-600 font-semibold"
                  : "text-muted-foreground"
              )}
            >
              <Heart className="h-3 w-3" />
              {patient.currentVitals.heartRate} bpm
            </span>
            <span
              className={cn(
                "flex items-center gap-1",
                patient.currentVitals.oxygenSaturation < 95
                  ? "text-red-600 font-semibold"
                  : "text-muted-foreground"
              )}
            >
              <Droplets className="h-3 w-3" />
              SpO2 {patient.currentVitals.oxygenSaturation}%
            </span>
            <span className="flex items-center gap-1 text-muted-foreground">
              <Activity className="h-3 w-3" />
              {patient.currentVitals.bloodPressureSystolic}/{patient.currentVitals.bloodPressureDiastolic}
            </span>
          </div>

          {/* Emergency Alert */}
          {patient.isEmergency && (
            <div className="mt-2 p-2 rounded bg-red-100 dark:bg-red-900/30 border border-red-300 dark:border-red-800">
              <p className="text-xs font-semibold text-red-700 dark:text-red-400 flex items-center gap-1">
                <Zap className="h-3 w-3" />
                EMERGENCY: {patient.emergencyType.replace("_", " ").toUpperCase()}
              </p>
            </div>
          )}
        </div>

        <Link href={`/patient/${patient.patientId}`}>
          <Button size="sm" variant="ghost" className="shrink-0">
            <ArrowRight className="h-4 w-4" />
          </Button>
        </Link>
      </div>
    </div>
  );
}

interface PatientDetailsPanelProps {
  patient: TriagePatient;
}

function PatientDetailsPanel({ patient }: PatientDetailsPanelProps) {
  const config = triageLevelConfig[patient.triageLevel];

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-semibold text-lg">{patient.patientName}</h3>
          <p className="text-sm text-muted-foreground">
            {patient.age} years • Room {patient.roomNumber} • {patient.ward}
          </p>
        </div>
        <Badge className={cn("text-sm", config.color)}>{config.label}</Badge>
      </div>

      {/* Triage Score */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-sm">
          <span>Triage Score</span>
          <span className="font-semibold">{patient.triageScore}/100</span>
        </div>
        <Progress
          value={patient.triageScore}
          className={cn(
            "h-3",
            patient.triageScore >= 70 && "[&>div]:bg-red-500",
            patient.triageScore >= 50 && patient.triageScore < 70 && "[&>div]:bg-orange-500",
            patient.triageScore >= 30 && patient.triageScore < 50 && "[&>div]:bg-yellow-500",
            patient.triageScore < 30 && "[&>div]:bg-green-500"
          )}
        />
      </div>

      {/* Vitals */}
      <Tabs defaultValue="vitals" className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="vitals">Vitals</TabsTrigger>
          <TabsTrigger value="actions">Actions</TabsTrigger>
          <TabsTrigger value="risks">Risks</TabsTrigger>
        </TabsList>

        <TabsContent value="vitals" className="mt-3 space-y-2">
          <VitalRow
            icon={Heart}
            label="Heart Rate"
            value={`${patient.currentVitals.heartRate} bpm`}
            isAbnormal={patient.currentVitals.heartRate < 60 || patient.currentVitals.heartRate > 100}
          />
          <VitalRow
            icon={Activity}
            label="Blood Pressure"
            value={`${patient.currentVitals.bloodPressureSystolic}/${patient.currentVitals.bloodPressureDiastolic} mmHg`}
            isAbnormal={
              patient.currentVitals.bloodPressureSystolic < 90 ||
              patient.currentVitals.bloodPressureSystolic > 140
            }
          />
          <VitalRow
            icon={Droplets}
            label="SpO2"
            value={`${patient.currentVitals.oxygenSaturation}%`}
            isAbnormal={patient.currentVitals.oxygenSaturation < 95}
          />
          <VitalRow
            icon={Thermometer}
            label="Temperature"
            value={`${patient.currentVitals.temperature.toFixed(1)}°C`}
            isAbnormal={
              patient.currentVitals.temperature < 36.1 || patient.currentVitals.temperature > 37.2
            }
          />
          <VitalRow
            icon={Wind}
            label="Respiratory Rate"
            value={`${patient.currentVitals.respiratoryRate}/min`}
            isAbnormal={
              patient.currentVitals.respiratoryRate < 12 || patient.currentVitals.respiratoryRate > 20
            }
          />
        </TabsContent>

        <TabsContent value="actions" className="mt-3">
          {patient.immediateActions.length > 0 ? (
            <div className="space-y-2">
              {patient.immediateActions.map((action, i) => (
                <div
                  key={i}
                  className="flex items-start gap-2 p-2 rounded bg-red-50 dark:bg-red-950/30 text-sm"
                >
                  <Zap className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
                  <span>{action}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground text-center py-4">
              No immediate actions required
            </p>
          )}
        </TabsContent>

        <TabsContent value="risks" className="mt-3">
          {patient.riskFactors.length > 0 ? (
            <div className="space-y-2">
              {patient.riskFactors.map((risk, i) => (
                <div
                  key={i}
                  className="flex items-start gap-2 p-2 rounded bg-amber-50 dark:bg-amber-950/30 text-sm"
                >
                  <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>{risk}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground text-center py-4">
              No significant risk factors identified
            </p>
          )}
        </TabsContent>
      </Tabs>

      {/* Quick Actions */}
      <div className="pt-4 border-t space-y-2">
        <Link href={`/patient/${patient.patientId}`}>
          <Button className="w-full" variant="default">
            <Stethoscope className="h-4 w-4 mr-2" />
            View Full Patient Record
          </Button>
        </Link>
        <p className="text-xs text-muted-foreground text-center">
          Last updated: {formatDistanceToNow(new Date(patient.timestamp), { addSuffix: true })}
        </p>
      </div>
    </div>
  );
}

interface VitalRowProps {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  isAbnormal: boolean;
}

function VitalRow({ icon: Icon, label, value, isAbnormal }: VitalRowProps) {
  return (
    <div
      className={cn(
        "flex items-center justify-between p-2 rounded",
        isAbnormal ? "bg-red-50 dark:bg-red-950/30" : "bg-muted/50"
      )}
    >
      <div className="flex items-center gap-2">
        <Icon className={cn("h-4 w-4", isAbnormal ? "text-red-600" : "text-muted-foreground")} />
        <span className="text-sm">{label}</span>
      </div>
      <span className={cn("font-semibold text-sm", isAbnormal && "text-red-600")}>{value}</span>
    </div>
  );
}
