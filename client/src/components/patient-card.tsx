import { memo } from "react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { RiskBadge } from "./risk-badge";
import { VitalSignCard } from "./vital-sign-card";
import { Link } from "wouter";
import { cn } from "@/lib/utils";
import { Clock, MapPin, Stethoscope, ChevronRight } from "lucide-react";
import type { Patient, RiskLevel } from "@shared/schema";
import { vitalRanges } from "@shared/schema";
import { formatDistanceToNow } from "date-fns";

interface PatientCardProps {
  patient: Patient;
}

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

// Memoized PatientCard to prevent unnecessary re-renders
// Only re-renders when patient data changes
export const PatientCard = memo(
  function PatientCard({ patient }: PatientCardProps) {
    const initials = patient.name.split(" ").map(n => n[0]).join("").toUpperCase();
    const admissionTime = formatDistanceToNow(new Date(patient.admissionDate), { addSuffix: true });

    const vitals = patient.currentVitals;

    return (
      <Card
        className={cn(
          "overflow-visible transition-all duration-200 hover-elevate",
          patient.riskLevel === "critical" && "ring-2 ring-destructive/50",
          patient.riskLevel === "high" && "ring-2 ring-orange-500/40"
        )}
        data-testid={`card-patient-${patient.id}`}
        role="article"
        aria-label={`Patient ${patient.name}, ${patient.riskLevel} risk`}
      >
        <CardHeader className="flex flex-row items-start justify-between gap-4 pb-3">
          <div className="flex items-center gap-3">
            <Avatar className="h-12 w-12 border-2 border-muted">
              <AvatarFallback className="bg-primary/10 text-primary font-semibold">
                {initials}
              </AvatarFallback>
            </Avatar>
            <div>
              <h3 className="font-semibold text-lg leading-tight" data-testid={`text-patient-name-${patient.id}`}>
                {patient.name}
              </h3>
              <p className="text-sm text-muted-foreground">
                {patient.age} yrs, {patient.gender.charAt(0).toUpperCase() + patient.gender.slice(1)}
              </p>
            </div>
          </div>
          <RiskBadge level={patient.riskLevel as RiskLevel} score={patient.riskScore} showScore />
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <MapPin className="h-4 w-4" aria-hidden="true" />
              <span>Room {patient.roomNumber}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Stethoscope className="h-4 w-4" aria-hidden="true" />
              <span>{patient.ward}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Clock className="h-4 w-4" aria-hidden="true" />
              <span>Admitted {admissionTime}</span>
            </div>
          </div>

          <div className="p-3 rounded-lg bg-muted/30 border border-border/50">
            <p className="text-sm">
              <span className="text-muted-foreground">Diagnosis: </span>
              <span className="font-medium">{patient.diagnosis}</span>
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2" role="group" aria-label="Vital signs">
            <VitalSignCard
              type="heartRate"
              value={vitals.heartRate}
              unit="bpm"
              trend={getVitalTrend(patient.vitalsHistory, "heartRate")}
              isAbnormal={isVitalAbnormal("heartRate", vitals.heartRate)}
              compact
            />
            <VitalSignCard
              type="bloodPressure"
              value={`${vitals.bloodPressureSystolic}/${vitals.bloodPressureDiastolic}`}
              unit="mmHg"
              trend={getVitalTrend(patient.vitalsHistory, "bloodPressureSystolic")}
              isAbnormal={isVitalAbnormal("bloodPressureSystolic", vitals.bloodPressureSystolic) ||
                isVitalAbnormal("bloodPressureDiastolic", vitals.bloodPressureDiastolic)}
              compact
            />
            <VitalSignCard
              type="oxygenSaturation"
              value={vitals.oxygenSaturation}
              unit="%"
              trend={getVitalTrend(patient.vitalsHistory, "oxygenSaturation")}
              isAbnormal={isVitalAbnormal("oxygenSaturation", vitals.oxygenSaturation)}
              compact
            />
            <VitalSignCard
              type="temperature"
              value={vitals.temperature.toFixed(1)}
              unit="°C"
              trend={getVitalTrend(patient.vitalsHistory, "temperature")}
              isAbnormal={isVitalAbnormal("temperature", vitals.temperature)}
              compact
            />
            <VitalSignCard
              type="respiratoryRate"
              value={vitals.respiratoryRate}
              unit="/min"
              trend={getVitalTrend(patient.vitalsHistory, "respiratoryRate")}
              isAbnormal={isVitalAbnormal("respiratoryRate", vitals.respiratoryRate)}
              compact
            />
          </div>

          <Link href={`/patient/${patient.id}`}>
            <Button
              variant="secondary"
              className="w-full group"
              data-testid={`button-view-patient-${patient.id}`}
              aria-label={`View details for ${patient.name}`}
            >
              View Details
              <ChevronRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </Button>
          </Link>
        </CardContent>
      </Card>
    );
  },
  // Custom comparison: only re-render if critical props change
  (prevProps, nextProps) => {
    const prev = prevProps.patient;
    const next = nextProps.patient;
    return (
      prev.id === next.id &&
      prev.riskLevel === next.riskLevel &&
      prev.riskScore === next.riskScore &&
      prev.currentVitals.heartRate === next.currentVitals.heartRate &&
      prev.currentVitals.oxygenSaturation === next.currentVitals.oxygenSaturation &&
      prev.currentVitals.bloodPressureSystolic === next.currentVitals.bloodPressureSystolic
    );
  }
);
