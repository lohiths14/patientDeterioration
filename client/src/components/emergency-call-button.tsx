import { useState, useEffect } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Phone, PhoneOff, PhoneCall, UserCheck, Clock, MessageSquare } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

interface EmergencyCallButtonProps {
  patientId: string;
  patientName: string;
  roomNumber: string;
  emergencyType: string;
  severity: "warning" | "critical" | "life_threatening";
  vitals?: {
    spo2?: number;
    heartRate?: number;
    bloodPressure?: string;
    temperature?: number;
    respiratoryRate?: number;
  };
  autoCall?: boolean;
  assignedDoctor?: {
    id: string;
    name: string;
    phone?: string;
    available: boolean;
  };
}

export function EmergencyCallButton({
  patientId,
  patientName,
  roomNumber,
  emergencyType,
  severity,
  vitals = {},
  autoCall = false,
  assignedDoctor,
}: EmergencyCallButtonProps) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [callSid, setCallSid] = useState<string | null>(null);
  const [callStatus, setCallStatus] = useState<string>("idle");
  const { toast } = useToast();

  // Check if Twilio is configured
  const { data: twilioConfig } = useQuery<{ configured: boolean }>({
    queryKey: ["/api/emergency/twilio/config"],
  });

  // Initiate Twilio call mutation
  const twilioCallMutation = useMutation({
    mutationFn: async () => {
      const emergencyData = {
        patientId,
        patientName,
        roomNumber,
        emergencyType,
        severity,
        vitals,
      };

      const response = await fetch("/api/emergency/twilio/call", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          doctorPhone: assignedDoctor?.phone,
          emergencyData,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to initiate call");
      }

      return response.json();
    },
    onSuccess: (data) => {
      if (data.success && data.callSid) {
        setCallSid(data.callSid);
        setCallStatus(data.status || "ringing");
        setIsDialogOpen(true);

        toast({
          title: "Emergency Call Initiated",
          description: `Calling ${assignedDoctor?.name}...`,
        });

        // Start polling for call status
        pollCallStatus(data.callSid);
      } else if (data.fallbackToSMS) {
        // Twilio not configured, fallback to browser notification
        simulateCall();
      }
    },
    onError: (error: any) => {
      console.error("Call error:", error);
      toast({
        title: "Call Failed",
        description: "Falling back to browser notification",
        variant: "destructive",
      });
      simulateCall();
    },
  });

  // Send SMS mutation
  const sendSMSMutation = useMutation({
    mutationFn: async () => {
      const emergencyData = {
        patientId,
        patientName,
        roomNumber,
        emergencyType,
        severity,
        vitals,
      };

      const patientUrl = `${window.location.origin}/patient/${patientId}`;

      const response = await fetch("/api/emergency/twilio/sms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          doctorPhone: assignedDoctor?.phone,
          emergencyData,
          patientUrl,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to send SMS");
      }

      return response.json();
    },
    onSuccess: (data) => {
      if (data.success) {
        toast({
          title: "SMS Sent",
          description: `Emergency SMS sent to ${assignedDoctor?.name}`,
        });
      }
    },
    onError: (error: any) => {
      toast({
        title: "SMS Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Poll call status from Twilio
  const pollCallStatus = async (sid: string) => {
    const maxAttempts = 60; // Poll for up to 1 minute
    let attempts = 0;

    const interval = setInterval(async () => {
      attempts++;

      try {
        const response = await fetch(`/api/emergency/twilio/status/${sid}`, {
          credentials: "include",
        });

        if (response.ok) {
          const statusData = await response.json();
          setCallStatus(statusData.status);

          // Stop polling if call completed or failed
          if (
            statusData.status === "completed" ||
            statusData.status === "failed" ||
            statusData.status === "busy" ||
            statusData.status === "no-answer"
          ) {
            clearInterval(interval);

            if (statusData.status === "completed") {
              toast({
                title: "Call Completed",
                description: `Duration: ${statusData.duration || 0}s`,
              });
            } else {
              toast({
                title: "Call Not Answered",
                description: "Consider sending an SMS",
                variant: "destructive",
              });
            }
          }
        }
      } catch (error) {
        console.error("Error polling call status:", error);
      }

      if (attempts >= maxAttempts) {
        clearInterval(interval);
      }
    }, 2000); // Poll every 2 seconds
  };

  // Fallback to simulated call (browser notification)
  const simulateCall = () => {
    setCallStatus("simulated");
    setIsDialogOpen(true);

    // Browser notification
    if ("Notification" in window && Notification.permission === "granted") {
      new Notification("🚨 Emergency Call", {
        body: `CRITICAL: ${patientName} - ${emergencyType}`,
        icon: "/emergency-icon.png",
        tag: `emergency-${patientId}`,
        requireInteraction: true,
      });
    }

    // Play alert sound
    playAlertSound();

    toast({
      title: "Twilio Not Configured",
      description: "Using browser notification instead",
    });
  };

  const playAlertSound = () => {
    const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);

    oscillator.frequency.value = 440;
    oscillator.type = "sine";

    gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
    for (let i = 0; i < 3; i++) {
      gainNode.gain.setValueAtTime(0.3, audioContext.currentTime + i * 0.6);
      gainNode.gain.setValueAtTime(0, audioContext.currentTime + i * 0.6 + 0.3);
    }

    oscillator.start(audioContext.currentTime);
    oscillator.stop(audioContext.currentTime + 2);
  };

  // Auto-call on mount if specified
  useEffect(() => {
    if (autoCall && assignedDoctor?.phone) {
      setTimeout(() => twilioCallMutation.mutate(), 1000);
    }
  }, [autoCall]);

  return (
    <>
      <div className="flex gap-2">
        <Button
          variant={severity === "life_threatening" ? "destructive" : "outline"}
          size="sm"
          onClick={() => twilioCallMutation.mutate()}
          disabled={twilioCallMutation.isPending || !assignedDoctor}
          className={cn("gap-2", severity === "life_threatening" && "animate-pulse")}
        >
          <Phone className="h-4 w-4" />
          {twilioCallMutation.isPending ? "Calling..." : "Call Doctor"}
        </Button>

        {twilioConfig?.configured && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => sendSMSMutation.mutate()}
            disabled={sendSMSMutation.isPending || !assignedDoctor}
            className="gap-2"
          >
            <MessageSquare className="h-4 w-4" />
            SMS
          </Button>
        )}
      </div>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {callStatus === "ringing" && (
                <>
                  <PhoneCall className="h-5 w-5 animate-pulse text-orange-600" />
                  Calling Doctor...
                </>
              )}
              {callStatus === "in-progress" && (
                <>
                  <PhoneCall className="h-5 w-5 text-green-600" />
                  Call In Progress
                </>
              )}
              {callStatus === "completed" && (
                <>
                  <PhoneCall className="h-5 w-5 text-green-600" />
                  Call Completed
                </>
              )}
              {callStatus === "simulated" && (
                <>
                  <PhoneCall className="h-5 w-5 text-blue-600" />
                  Browser Notification Sent
                </>
              )}
            </DialogTitle>
            <DialogDescription>Emergency call regarding {patientName}</DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            {/* Doctor Info */}
            <div className="flex items-center gap-3 p-4 rounded-lg bg-muted">
              <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
                <UserCheck className="h-6 w-6 text-primary" />
              </div>
              <div className="flex-1">
                <p className="font-semibold">{assignedDoctor?.name}</p>
                <p className="text-sm text-muted-foreground">
                  {assignedDoctor?.phone || "Internal Call"}
                </p>
                {twilioConfig?.configured && (
                  <Badge variant="default" className="mt-1 text-xs">
                    Twilio Enabled
                  </Badge>
                )}
              </div>
            </div>

            {/* Emergency Details */}
            <div className="p-4 rounded-lg border-2 border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/30">
              <p className="text-sm font-medium text-red-900 dark:text-red-100 mb-2">
                Emergency Type
              </p>
              <p className="text-lg font-bold text-red-600">{emergencyType}</p>
              {vitals.spo2 && <p className="text-sm mt-2">SpO2: {vitals.spo2}%</p>}
              {vitals.heartRate && <p className="text-sm">HR: {vitals.heartRate} bpm</p>}
            </div>

            {/* Call Status */}
            <div className="text-center py-4">
              <p className="text-sm font-medium text-muted-foreground">
                Status:{" "}
                <span className="text-foreground capitalize">
                  {callStatus.replace("_", " ").replace("-", " ")}
                </span>
              </p>
              {callSid && (
                <p className="text-xs text-muted-foreground mt-1">
                  Call SID: {callSid.slice(0, 20)}...
                </p>
              )}
            </div>

            {callStatus === "simulated" && (
              <p className="text-xs text-center text-muted-foreground">
                Configure Twilio credentials in .env to enable real calls
              </p>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
