import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  AlertTriangle,
  Zap,
  X,
  Bell,
  CheckCircle,
  ArrowRight,
  Volume2,
  VolumeX,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { Patient } from "@shared/schema";
import { EmergencyCallButton } from "@/components/emergency-call-button";

interface EmergencyAlert {
  id: string;
  patientId: string;
  patientName: string;
  roomNumber: string;
  emergencyType: string;
  severity: "warning" | "critical" | "life_threatening";
  message: string;
  timestamp: Date;
  acknowledged: boolean;
}

export function EmergencyAlertSystem() {
  const [alerts, setAlerts] = useState<EmergencyAlert[]>([]);
  const [isMinimized, setIsMinimized] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [hasPlayedSound, setHasPlayedSound] = useState(false);

  // Fetch patients and detect emergencies
  const { data: patients } = useQuery<Patient[]>({
    queryKey: ["/api/patients"],
    refetchInterval: 5000, // Check every 5 seconds
  });

  // Check for emergency conditions
  useEffect(() => {
    if (!patients) return;

    const newAlerts: EmergencyAlert[] = [];

    patients.forEach((patient) => {
      const vitals = patient.currentVitals;

      // Critical oxygen saturation
      if (vitals.oxygenSaturation < 85) {
        newAlerts.push({
          id: `${patient.id}-spo2-${Date.now()}`,
          patientId: patient.id,
          patientName: patient.name,
          roomNumber: patient.roomNumber,
          emergencyType: "Severe Hypoxemia",
          severity: "life_threatening",
          message: `SpO2 critically low at ${vitals.oxygenSaturation}% - Immediate oxygen therapy required`,
          timestamp: new Date(),
          acknowledged: false,
        });
      }

      // Severe bradycardia or tachycardia
      if (vitals.heartRate < 40) {
        newAlerts.push({
          id: `${patient.id}-hr-low-${Date.now()}`,
          patientId: patient.id,
          patientName: patient.name,
          roomNumber: patient.roomNumber,
          emergencyType: "Severe Bradycardia",
          severity: "life_threatening",
          message: `Heart rate critically low at ${vitals.heartRate} bpm - Possible cardiac arrest`,
          timestamp: new Date(),
          acknowledged: false,
        });
      } else if (vitals.heartRate > 150) {
        newAlerts.push({
          id: `${patient.id}-hr-high-${Date.now()}`,
          patientId: patient.id,
          patientName: patient.name,
          roomNumber: patient.roomNumber,
          emergencyType: "Severe Tachycardia",
          severity: "critical",
          message: `Heart rate critically elevated at ${vitals.heartRate} bpm - Arrhythmia suspected`,
          timestamp: new Date(),
          acknowledged: false,
        });
      }

      // Severe hypotension (shock)
      if (vitals.bloodPressureSystolic < 70) {
        newAlerts.push({
          id: `${patient.id}-bp-${Date.now()}`,
          patientId: patient.id,
          patientName: patient.name,
          roomNumber: patient.roomNumber,
          emergencyType: "Severe Hypotension",
          severity: "life_threatening",
          message: `BP critically low at ${vitals.bloodPressureSystolic}/${vitals.bloodPressureDiastolic} - Shock protocol`,
          timestamp: new Date(),
          acknowledged: false,
        });
      }

      // Respiratory failure
      if (vitals.respiratoryRate < 8 || vitals.respiratoryRate > 35) {
        newAlerts.push({
          id: `${patient.id}-rr-${Date.now()}`,
          patientId: patient.id,
          patientName: patient.name,
          roomNumber: patient.roomNumber,
          emergencyType: "Respiratory Distress",
          severity: "critical",
          message: `Respiratory rate ${vitals.respiratoryRate}/min - Respiratory failure risk`,
          timestamp: new Date(),
          acknowledged: false,
        });
      }
    });

    // Only update if there are new alerts
    if (newAlerts.length > 0) {
      setAlerts((prev) => {
        // Avoid duplicates
        const existingIds = new Set(prev.map((a) => a.id));
        const uniqueNewAlerts = newAlerts.filter((a) => !existingIds.has(a.id));

        if (uniqueNewAlerts.length > 0 && soundEnabled && !hasPlayedSound) {
          playAlertSound();
          setHasPlayedSound(true);
        }

        return [...prev, ...uniqueNewAlerts].slice(-10); // Keep max 10 alerts
      });
    }
  }, [patients, soundEnabled, hasPlayedSound]);

  // Reset sound flag when alerts change
  useEffect(() => {
    if (alerts.length === 0) {
      setHasPlayedSound(false);
    }
  }, [alerts]);

  const playAlertSound = () => {
    // Create a simple beep sound
    const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);

    oscillator.frequency.value = 800;
    oscillator.type = "sine";

    gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.5);

    oscillator.start(audioContext.currentTime);
    oscillator.stop(audioContext.currentTime + 0.5);
  };

  const acknowledgeAlert = (alertId: string) => {
    setAlerts((prev) =>
      prev.map((alert) => (alert.id === alertId ? { ...alert, acknowledged: true } : alert))
    );
  };

  const dismissAlert = (alertId: string) => {
    setAlerts((prev) => prev.filter((alert) => alert.id !== alertId));
  };

  const unacknowledgedCount = alerts.filter((a) => !a.acknowledged).length;

  if (alerts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 w-96 max-w-[calc(100vw-2rem)]">
      <Card
        className={cn(
          "shadow-2xl border-2 transition-all duration-300",
          unacknowledgedCount > 0 && "border-red-500 animate-pulse"
        )}
      >
        {/* Header */}
        <div className="p-4 border-b bg-gradient-to-r from-red-600 to-orange-600 text-white">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bell className="h-5 w-5" />
              <h3 className="font-semibold">Emergency Alerts</h3>
              {unacknowledgedCount > 0 && (
                <Badge variant="secondary" className="bg-white text-red-600">
                  {unacknowledgedCount} new
                </Badge>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Button
                size="icon"
                variant="ghost"
                className="h-8 w-8 text-white hover:bg-white/20"
                onClick={() => setSoundEnabled(!soundEnabled)}
              >
                {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              </Button>
              <Button
                size="icon"
                variant="ghost"
                className="h-8 w-8 text-white hover:bg-white/20"
                onClick={() => setIsMinimized(!isMinimized)}
              >
                {isMinimized ? "+" : "-"}
              </Button>
            </div>
          </div>
        </div>

        {/* Alerts List */}
        {!isMinimized && (
          <ScrollArea className="max-h-96">
            <div className="p-2 space-y-2">
              {alerts.map((alert) => (
                <div
                  key={alert.id}
                  className={cn(
                    "p-3 rounded-lg border-2 transition-all",
                    alert.severity === "life_threatening" &&
                      "bg-red-50 dark:bg-red-950/30 border-red-300",
                    alert.severity === "critical" &&
                      "bg-orange-50 dark:bg-orange-950/30 border-orange-300",
                    alert.severity === "warning" &&
                      "bg-yellow-50 dark:bg-yellow-950/30 border-yellow-300",
                    alert.acknowledged && "opacity-60"
                  )}
                >
                  <div className="flex items-start gap-2">
                    {alert.severity === "life_threatening" && (
                      <Zap className="h-5 w-5 text-red-600 shrink-0 mt-0.5 animate-pulse" />
                    )}
                    {alert.severity === "critical" && (
                      <AlertTriangle className="h-5 w-5 text-orange-600 shrink-0 mt-0.5" />
                    )}
                    {alert.severity === "warning" && (
                      <AlertTriangle className="h-5 w-5 text-yellow-600 shrink-0 mt-0.5" />
                    )}

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-semibold text-sm">{alert.patientName}</span>
                        <Badge variant="outline" className="text-xs">
                          Room {alert.roomNumber}
                        </Badge>
                      </div>
                      <p className="text-xs font-medium text-red-900 dark:text-red-100 mb-1">
                        {alert.emergencyType}
                      </p>
                      <p className="text-xs text-muted-foreground mb-2">{alert.message}</p>
                      <div className="flex items-center gap-2 flex-wrap">
                        <EmergencyCallButton
                          patientId={alert.patientId}
                          patientName={alert.patientName}
                          roomNumber={alert.roomNumber}
                          emergencyType={alert.emergencyType}
                          severity={alert.severity}
                          autoCall={alert.severity === "life_threatening" && !alert.acknowledged}
                          assignedDoctor={{
                            id: "dr_emergency",
                            name: "Dr. On-Call",
                            phone: "+1-555-EMERGENCY",
                            available: true,
                          }}
                        />
                        {!alert.acknowledged && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-xs"
                            onClick={() => acknowledgeAlert(alert.id)}
                          >
                            <CheckCircle className="h-3 w-3 mr-1" />
                            Acknowledge
                          </Button>
                        )}
                        <Link href={`/patient/${alert.patientId}`}>
                          <Button size="sm" className="h-7 text-xs">
                            <ArrowRight className="h-3 w-3 mr-1" />
                            View Patient
                          </Button>
                        </Link>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 w-7 p-0 ml-auto"
                          onClick={() => dismissAlert(alert.id)}
                        >
                          <X className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </ScrollArea>
        )}
      </Card>
    </div>
  );
}
