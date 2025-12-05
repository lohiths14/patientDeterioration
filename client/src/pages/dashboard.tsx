import { useState, useEffect, useMemo, useCallback } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Header } from "@/components/header";
import { PatientCard } from "@/components/patient-card";
import { AlertPanel } from "@/components/alert-panel";
import { WardSummary } from "@/components/ward-summary";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent } from "@/components/ui/card";
import { Search, Filter, LayoutGrid, List, Wifi, Zap, Mic } from "lucide-react";
import { Link } from "wouter";
import { queryClient, apiRequest } from "@/lib/queryClient";
import type { Patient, Alert, WardSummary as WardSummaryType, RiskLevel } from "@shared/schema";
import { useWebSocket } from "@/lib/websocket";
import { useVoiceCommands } from "@/hooks/use-voice-commands";

export default function Dashboard() {
  const [searchQuery, setSearchQuery] = useState("");
  const [riskFilter, setRiskFilter] = useState<RiskLevel | "all">("all");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());

  const { isConnected } = useWebSocket();

  const { isListening, transcript, isSupported, startListening } = useVoiceCommands({
    onCommand: (command, params) => {
      if (command === "search" && params) {
        setSearchQuery(params);
      } else if (command === "filter" && params) {
        setRiskFilter(params as RiskLevel | "all");
      }
    },
  });

  const { data: patients, isLoading: patientsLoading, refetch: refetchPatients } = useQuery<Patient[]>({
    queryKey: ["/api/patients"],
  });

  const { data: alerts, isLoading: alertsLoading } = useQuery<Alert[]>({
    queryKey: ["/api/alerts"],
  });

  const { data: summary, isLoading: summaryLoading } = useQuery<WardSummaryType>({
    queryKey: ["/api/summary"],
  });

  const acknowledgeAlert = useMutation({
    mutationFn: (alertId: string) =>
      apiRequest("POST", `/api/alerts/${alertId}/acknowledge`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/alerts"] });
      queryClient.invalidateQueries({ queryKey: ["/api/summary"] });
    },
  });

  useEffect(() => {
    const interval = setInterval(() => {
      setLastUpdated(new Date());
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  const handleRefresh = useCallback(async () => {
    await Promise.all([
      refetchPatients(),
      queryClient.invalidateQueries({ queryKey: ["/api/alerts"] }),
      queryClient.invalidateQueries({ queryKey: ["/api/summary"] }),
    ]);
    setLastUpdated(new Date());
  }, [refetchPatients]);

  // Memoize filtered patients to avoid recalculation on every render
  const filteredPatients = useMemo(() => {
    return patients?.filter(patient => {
      const matchesSearch = patient.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        patient.roomNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
        patient.diagnosis.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesRisk = riskFilter === "all" || patient.riskLevel === riskFilter;
      return matchesSearch && matchesRisk;
    }) || [];
  }, [patients, searchQuery, riskFilter]);

  // Memoize sorted patients for performance
  const sortedPatients = useMemo(() => {
    return [...filteredPatients].sort((a, b) => {
      const riskOrder = { critical: 0, high: 1, medium: 2, low: 3 };
      return riskOrder[a.riskLevel as RiskLevel] - riskOrder[b.riskLevel as RiskLevel];
    });
  }, [filteredPatients]);

  const activeAlertCount = useMemo(() => {
    return alerts?.filter(a => a.status === "active").length || 0;
  }, [alerts]);

  return (
    <div className="min-h-screen bg-background">
      <Header
        alertCount={activeAlertCount}
        onRefresh={handleRefresh}
        isRefreshing={patientsLoading}
      />

      <main className="container mx-auto px-4 py-6 max-w-screen-2xl">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-2xl font-semibold">Patient Monitoring Dashboard</h2>
            <div className="flex items-center gap-2 mt-1 text-sm text-muted-foreground">
              <Wifi className={`h-3 w-3 ${isConnected ? 'text-emerald-500' : 'text-amber-500'}`} />
              <span>{isConnected ? 'Live updates active' : 'Reconnecting...'}</span>
              <span className="text-muted-foreground/50">|</span>
              <span>Last updated: {lastUpdated.toLocaleTimeString()}</span>
              {transcript && (
                <>
                  <span className="text-muted-foreground/50">|</span>
                  <span className="text-emerald-500">{transcript}</span>
                </>
              )}
            </div>
          </div>
          <Link href="/command-center">
            <Button className="gap-2" data-testid="button-command-center">
              <Zap className="h-4 w-4" />
              Command Center
            </Button>
          </Link>
        </div>

        {summaryLoading ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <Card key={i}>
                <CardContent className="p-4">
                  <Skeleton className="h-16 w-full" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : summary ? (
          <div className="mb-6">
            <WardSummary summary={summary} />
          </div>
        ) : null}

        <div className="flex flex-col lg:flex-row gap-6">
          <div className="flex-1">
            <div className="flex flex-col sm:flex-row gap-4 mb-6">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search patients by name, room, or diagnosis..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 pr-10"
                  data-testid="input-search"
                />
                {isSupported && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className={`absolute right-1 top-1/2 -translate-y-1/2 h-8 w-8 ${isListening ? 'text-red-500 animate-pulse' : ''}`}
                    onClick={startListening}
                    disabled={isListening}
                    title="Voice search"
                  >
                    <Mic className="h-4 w-4" />
                  </Button>
                )}
              </div>
              <div className="flex gap-2">
                <Select
                  value={riskFilter}
                  onValueChange={(value: RiskLevel | "all") => setRiskFilter(value)}
                >
                  <SelectTrigger className="w-[160px]" data-testid="select-risk-filter">
                    <Filter className="h-4 w-4 mr-2" />
                    <SelectValue placeholder="Filter by risk" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Patients</SelectItem>
                    <SelectItem value="critical">Critical</SelectItem>
                    <SelectItem value="high">High Risk</SelectItem>
                    <SelectItem value="medium">Medium Risk</SelectItem>
                    <SelectItem value="low">Low Risk</SelectItem>
                  </SelectContent>
                </Select>
                <div className="flex border rounded-lg overflow-hidden">
                  <Button
                    variant={viewMode === "grid" ? "secondary" : "ghost"}
                    size="icon"
                    onClick={() => setViewMode("grid")}
                    className="rounded-none"
                    data-testid="button-view-grid"
                  >
                    <LayoutGrid className="h-4 w-4" />
                  </Button>
                  <Button
                    variant={viewMode === "list" ? "secondary" : "ghost"}
                    size="icon"
                    onClick={() => setViewMode("list")}
                    className="rounded-none"
                    data-testid="button-view-list"
                  >
                    <List className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>

            {patientsLoading ? (
              <div className={viewMode === "grid"
                ? "grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4"
                : "space-y-4"
              }>
                {Array.from({ length: 6 }).map((_, i) => (
                  <Card key={i}>
                    <CardContent className="p-6">
                      <Skeleton className="h-8 w-3/4 mb-4" />
                      <Skeleton className="h-4 w-1/2 mb-2" />
                      <Skeleton className="h-4 w-full mb-4" />
                      <div className="grid grid-cols-2 gap-2">
                        {Array.from({ length: 4 }).map((_, j) => (
                          <Skeleton key={j} className="h-12" />
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : sortedPatients.length === 0 ? (
              <Card>
                <CardContent className="flex flex-col items-center justify-center py-12">
                  <Search className="h-12 w-12 text-muted-foreground mb-4" />
                  <h3 className="text-lg font-medium mb-2">No patients found</h3>
                  <p className="text-muted-foreground text-center">
                    {searchQuery || riskFilter !== "all"
                      ? "Try adjusting your search or filter criteria"
                      : "No patients are currently being monitored"
                    }
                  </p>
                </CardContent>
              </Card>
            ) : (
              <div className={viewMode === "grid"
                ? "grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4"
                : "space-y-4"
              }>
                {sortedPatients.map(patient => (
                  <PatientCard key={patient.id} patient={patient} />
                ))}
              </div>
            )}
          </div>

          <div className="w-full lg:w-[380px] shrink-0">
            {alertsLoading ? (
              <Card>
                <CardContent className="p-6">
                  <Skeleton className="h-8 w-1/2 mb-4" />
                  {Array.from({ length: 3 }).map((_, i) => (
                    <Skeleton key={i} className="h-24 w-full mb-3" />
                  ))}
                </CardContent>
              </Card>
            ) : (
              <AlertPanel
                alerts={alerts || []}
                onAcknowledge={(id) => acknowledgeAlert.mutate(id)}
              />
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
