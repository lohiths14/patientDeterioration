import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
    Clock,
    Activity,
    Pill,
    FileText,
    AlertTriangle,
    CheckCircle,
    User,
    Stethoscope,
    TrendingUp,
    TrendingDown,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDistanceToNow, format } from "date-fns";
import type { Patient, VitalSigns, Alert, Medication, DailyCheck } from "@shared/schema";

interface TimelineEvent {
    id: string;
    type: "vital" | "alert" | "medication" | "check" | "risk_change" | "admission";
    timestamp: Date;
    title: string;
    description: string;
    severity?: "low" | "medium" | "high" | "critical";
    metadata?: Record<string, unknown>;
}

interface PatientTimelineProps {
    patientId: string;
    patient?: Patient;
}

export function PatientTimeline({ patientId, patient }: PatientTimelineProps) {
    const { data: alerts } = useQuery<Alert[]>({
        queryKey: [`/api/patients/${patientId}/alerts`],
        enabled: !!patientId,
    });

    const { data: medications } = useQuery<Medication[]>({
        queryKey: [`/api/patients/${patientId}/medications`],
        enabled: !!patientId,
    });

    const { data: dailyChecks } = useQuery<DailyCheck[]>({
        queryKey: [`/api/patients/${patientId}/daily-checks`],
        enabled: !!patientId,
    });

    const timelineEvents = useMemo(() => {
        const events: TimelineEvent[] = [];

        // Add admission event
        if (patient?.admissionDate) {
            events.push({
                id: "admission",
                type: "admission",
                timestamp: new Date(patient.admissionDate),
                title: "Patient Admitted",
                description: `Admitted to ${patient.ward}, Room ${patient.roomNumber}`,
                severity: "low",
            });
        }

        // Add vital sign events from history
        if (patient?.vitalsHistory && Array.isArray(patient.vitalsHistory)) {
            const vitals = patient.vitalsHistory as VitalSigns[];
            vitals.slice(-10).forEach((vital, index) => {
                const isAbnormal =
                    vital.heartRate > 100 ||
                    vital.heartRate < 60 ||
                    vital.oxygenSaturation < 95 ||
                    vital.temperature > 38 ||
                    vital.temperature < 36;

                events.push({
                    id: `vital-${index}`,
                    type: "vital",
                    timestamp: new Date(vital.timestamp),
                    title: isAbnormal ? "Abnormal Vitals Recorded" : "Vitals Recorded",
                    description: `HR: ${vital.heartRate} | SpO2: ${vital.oxygenSaturation}% | Temp: ${vital.temperature.toFixed(1)}°C`,
                    severity: isAbnormal ? "medium" : "low",
                    metadata: vital,
                });
            });
        }

        // Add alert events
        alerts?.forEach((alert) => {
            events.push({
                id: `alert-${alert.id}`,
                type: "alert",
                timestamp: new Date(alert.timestamp),
                title: alert.type === "risk_change" ? "Risk Level Changed" : "Alert Triggered",
                description: alert.message,
                severity: alert.severity as "low" | "medium" | "high" | "critical",
            });
        });

        // Add medication events
        medications?.forEach((med) => {
            events.push({
                id: `med-${med.id}`,
                type: "medication",
                timestamp: new Date(med.startDate),
                title: "Medication Started",
                description: `${med.name} - ${med.dosage} (${med.frequency})`,
                severity: "low",
            });
        });

        // Add daily check events
        dailyChecks?.forEach((check) => {
            events.push({
                id: `check-${check.id}`,
                type: "check",
                timestamp: new Date(check.checkTime),
                title: "Daily Check Completed",
                description: check.notes || `Checked by ${check.checkedBy}`,
                severity: "low",
            });
        });

        // Sort by timestamp descending (newest first)
        return events.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
    }, [patient, alerts, medications, dailyChecks]);

    const getEventIcon = (type: TimelineEvent["type"]) => {
        switch (type) {
            case "vital":
                return Activity;
            case "alert":
                return AlertTriangle;
            case "medication":
                return Pill;
            case "check":
                return Stethoscope;
            case "risk_change":
                return TrendingUp;
            case "admission":
                return User;
            default:
                return Clock;
        }
    };

    const getSeverityColor = (severity?: string) => {
        switch (severity) {
            case "critical":
                return "bg-red-500";
            case "high":
                return "bg-orange-500";
            case "medium":
                return "bg-yellow-500";
            default:
                return "bg-green-500";
        }
    };

    const getSeverityBadge = (severity?: string) => {
        switch (severity) {
            case "critical":
                return "destructive";
            case "high":
                return "destructive";
            case "medium":
                return "secondary";
            default:
                return "outline";
        }
    };

    return (
        <Card>
            <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2">
                    <Clock className="h-5 w-5 text-primary" />
                    Patient Timeline
                </CardTitle>
            </CardHeader>
            <CardContent>
                <ScrollArea className="h-[400px] pr-4">
                    <div className="relative">
                        {/* Timeline line */}
                        <div className="absolute left-4 top-0 bottom-0 w-0.5 bg-border" />

                        <div className="space-y-6">
                            {timelineEvents.length === 0 ? (
                                <p className="text-sm text-muted-foreground text-center py-8">
                                    No events recorded yet
                                </p>
                            ) : (
                                timelineEvents.map((event) => {
                                    const Icon = getEventIcon(event.type);
                                    return (
                                        <div key={event.id} className="relative flex gap-4 pl-10">
                                            {/* Timeline dot */}
                                            <div
                                                className={cn(
                                                    "absolute left-2 w-5 h-5 rounded-full flex items-center justify-center",
                                                    getSeverityColor(event.severity)
                                                )}
                                            >
                                                <Icon className="h-3 w-3 text-white" />
                                            </div>

                                            {/* Event content */}
                                            <div className="flex-1 bg-muted/30 rounded-lg p-3 border">
                                                <div className="flex items-start justify-between gap-2">
                                                    <div>
                                                        <h4 className="font-medium text-sm">{event.title}</h4>
                                                        <p className="text-xs text-muted-foreground mt-1">
                                                            {event.description}
                                                        </p>
                                                    </div>
                                                    <div className="flex flex-col items-end gap-1">
                                                        <Badge variant={getSeverityBadge(event.severity) as any} className="text-xs">
                                                            {event.type}
                                                        </Badge>
                                                        <span className="text-xs text-muted-foreground whitespace-nowrap">
                                                            {formatDistanceToNow(event.timestamp, { addSuffix: true })}
                                                        </span>
                                                    </div>
                                                </div>
                                                <p className="text-[10px] text-muted-foreground mt-2">
                                                    {format(event.timestamp, "PPpp")}
                                                </p>
                                            </div>
                                        </div>
                                    );
                                })
                            )}
                        </div>
                    </div>
                </ScrollArea>
            </CardContent>
        </Card>
    );
}
