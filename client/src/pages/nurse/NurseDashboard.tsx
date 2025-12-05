import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Link } from "wouter";
import { Header } from "@/components/header";
import { AlertPanel } from "@/components/alert-panel";
import { RiskBadge } from "@/components/risk-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Users,
  Activity,
  Pill,
  FileText,
  Bell,
  Plus,
  Search,
  Heart,
  Thermometer,
  Wind,
  Droplets,
  Clock,
  Check,
  X,
  Upload,
  AlertTriangle,
  ClipboardList,
} from "lucide-react";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/auth";
import type { Patient, Alert, Medication, MedicationLog, RiskLevel } from "@shared/schema";
import { format } from "date-fns";

export default function NurseDashboard() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(null);
  const [isVitalsDialogOpen, setIsVitalsDialogOpen] = useState(false);
  const [isReportDialogOpen, setIsReportDialogOpen] = useState(false);

  // Fetch patients with live updates every 0.5 seconds
  const { data: patients, isLoading: patientsLoading } = useQuery<Patient[]>({
    queryKey: ["/api/patients"],
    refetchInterval: 500, // Live update every 0.5 seconds
  });

  // Fetch alerts with live updates every 0.5 seconds
  const { data: alerts, isLoading: alertsLoading } = useQuery<Alert[]>({
    queryKey: ["/api/alerts"],
    refetchInterval: 500, // Live update every 0.5 seconds
  });

  // Acknowledge alert mutation
  const acknowledgeAlert = useMutation({
    mutationFn: (alertId: string) => apiRequest("POST", `/api/alerts/${alertId}/acknowledge`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/alerts"] });
      toast({ title: "Alert acknowledged" });
    },
  });

  // Add vitals mutation
  const addVitalsMutation = useMutation({
    mutationFn: async (data: { patientId: string; vitals: any }) => {
      const res = await apiRequest("POST", `/api/patients/${data.patientId}/vitals`, data.vitals);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/patients"] });
      setIsVitalsDialogOpen(false);
      toast({ title: "Vitals recorded successfully" });
    },
    onError: () => {
      toast({ title: "Failed to record vitals", variant: "destructive" });
    },
  });

  // Add daily report mutation
  const addReportMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", "/api/reports", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/reports"] });
      setIsReportDialogOpen(false);
      toast({ title: "Daily report uploaded" });
    },
  });

  // Filter patients based on search
  const filteredPatients = useMemo(() => {
    return (
      patients?.filter(
        (patient) =>
          patient.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          patient.roomNumber.toLowerCase().includes(searchQuery.toLowerCase())
      ) || []
    );
  }, [patients, searchQuery]);

  // Sort by risk level
  const sortedPatients = useMemo(() => {
    const riskOrder = { critical: 0, high: 1, medium: 2, low: 3 };
    return [...filteredPatients].sort(
      (a, b) => riskOrder[a.riskLevel as RiskLevel] - riskOrder[b.riskLevel as RiskLevel]
    );
  }, [filteredPatients]);

  // Active alerts count
  const activeAlertCount = useMemo(() => {
    return alerts?.filter((a) => a.status === "active").length || 0;
  }, [alerts]);

  // Critical patients count
  const criticalCount = useMemo(() => {
    return (
      patients?.filter((p) => p.riskLevel === "critical" || p.riskLevel === "high").length || 0
    );
  }, [patients]);

  const handleVitalsSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedPatientId) return;

    const formData = new FormData(e.currentTarget);
    const vitals = {
      heartRate: Number(formData.get("heartRate")),
      bloodPressureSystolic: Number(formData.get("systolic")),
      bloodPressureDiastolic: Number(formData.get("diastolic")),
      oxygenSaturation: Number(formData.get("oxygenSaturation")),
      temperature: Number(formData.get("temperature")),
      respiratoryRate: Number(formData.get("respiratoryRate")),
      timestamp: new Date().toISOString(),
    };

    addVitalsMutation.mutate({ patientId: selectedPatientId, vitals });
  };

  const handleReportSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedPatientId) return;

    const formData = new FormData(e.currentTarget);
    const report = {
      patientId: selectedPatientId,
      type: "daily",
      title: formData.get("title") as string,
      description: formData.get("notes") as string,
      fileUrl: "daily-report-" + Date.now(),
      uploadedAt: new Date().toISOString(),
    };

    addReportMutation.mutate(report);
  };

  return (
    <div className="min-h-screen bg-background">
      <Header alertCount={activeAlertCount} />

      <main className="container mx-auto px-4 py-6 max-w-screen-2xl">
        {/* Dashboard Header */}
        <div className="mb-6">
          <h1 className="text-3xl font-bold">Nurse Dashboard</h1>
          <p className="text-muted-foreground">
            Welcome back, {user?.name}. You have {criticalCount} critical/high-risk patients.
          </p>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <Card>
            <CardContent className="p-4 flex items-center gap-4">
              <div className="p-3 bg-blue-100 dark:bg-blue-900 rounded-lg">
                <Users className="h-6 w-6 text-blue-600 dark:text-blue-400" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Assigned Patients</p>
                <p className="text-2xl font-bold">{patients?.length || 0}</p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4 flex items-center gap-4">
              <div className="p-3 bg-red-100 dark:bg-red-900 rounded-lg">
                <AlertTriangle className="h-6 w-6 text-red-600 dark:text-red-400" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Critical Patients</p>
                <p className="text-2xl font-bold">{criticalCount}</p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4 flex items-center gap-4">
              <div className="p-3 bg-amber-100 dark:bg-amber-900 rounded-lg">
                <Bell className="h-6 w-6 text-amber-600 dark:text-amber-400" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Active Alerts</p>
                <p className="text-2xl font-bold">{activeAlertCount}</p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4 flex items-center gap-4">
              <div className="p-3 bg-green-100 dark:bg-green-900 rounded-lg">
                <Activity className="h-6 w-6 text-green-600 dark:text-green-400" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Vitals Today</p>
                <p className="text-2xl font-bold">--</p>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Content */}
          <div className="lg:col-span-2">
            <Tabs defaultValue="patients" className="w-full">
              <TabsList className="grid w-full grid-cols-4">
                <TabsTrigger value="patients" className="gap-2">
                  <Users className="h-4 w-4" />
                  <span className="hidden sm:inline">Patients</span>
                </TabsTrigger>
                <TabsTrigger value="vitals" className="gap-2">
                  <Activity className="h-4 w-4" />
                  <span className="hidden sm:inline">Auto Monitor</span>
                </TabsTrigger>
                <TabsTrigger value="medications" className="gap-2">
                  <Pill className="h-4 w-4" />
                  <span className="hidden sm:inline">Medications</span>
                </TabsTrigger>
                <TabsTrigger value="reports" className="gap-2">
                  <FileText className="h-4 w-4" />
                  <span className="hidden sm:inline">Reports</span>
                </TabsTrigger>
              </TabsList>

              {/* Assigned Patients Tab */}
              <TabsContent value="patients" className="mt-4">
                <Card>
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div>
                        <CardTitle>Assigned Patient List</CardTitle>
                        <CardDescription>View and manage your assigned patients</CardDescription>
                      </div>
                      <div className="relative w-64">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                          placeholder="Search patients..."
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          className="pl-10"
                        />
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    {patientsLoading ? (
                      <div className="space-y-4">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Skeleton key={i} className="h-16 w-full" />
                        ))}
                      </div>
                    ) : (
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Patient</TableHead>
                            <TableHead>Room</TableHead>
                            <TableHead>Risk Level</TableHead>
                            <TableHead>Live Vitals</TableHead>
                            <TableHead>Actions</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {sortedPatients.map((patient) => (
                            <TableRow key={patient.id}>
                              <TableCell>
                                <div>
                                  <p className="font-medium">{patient.name}</p>
                                  <p className="text-sm text-muted-foreground">
                                    {patient.age}y, {patient.gender}
                                  </p>
                                </div>
                              </TableCell>
                              <TableCell>{patient.roomNumber}</TableCell>
                              <TableCell>
                                <RiskBadge level={patient.riskLevel as RiskLevel} />
                              </TableCell>
                              <TableCell>
                                <div className="text-sm space-y-1">
                                  <div className="flex items-center gap-2">
                                    <Heart className="h-3 w-3 text-red-500" />
                                    <span className="font-medium">{patient.currentVitals?.heartRate}</span>
                                    <span className="text-muted-foreground text-xs">bpm</span>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <Droplets className="h-3 w-3 text-blue-500" />
                                    <span className="font-medium">{patient.currentVitals?.bloodPressureSystolic}/{patient.currentVitals?.bloodPressureDiastolic}</span>
                                    <span className="text-muted-foreground text-xs">mmHg</span>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <Wind className="h-3 w-3 text-cyan-500" />
                                    <span className="font-medium">{patient.currentVitals?.oxygenSaturation}%</span>
                                    <span className="text-muted-foreground text-xs">SpO2</span>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <Thermometer className="h-3 w-3 text-orange-500" />
                                    <span className="font-medium">{patient.currentVitals?.temperature?.toFixed(1)}°C</span>
                                  </div>
                                </div>
                              </TableCell>
                              <TableCell>
                                <Link href={`/patient/${patient.id}`}>
                                  <Button size="sm" variant="outline">
                                    View Details
                                  </Button>
                                </Link>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>

              {/* Automated Monitoring Tab */}
              <TabsContent value="vitals" className="mt-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Activity className="h-5 w-5" />
                      Automated Vital Signs Monitoring
                    </CardTitle>
                    <CardDescription>
                      Vitals are automatically collected from connected medical devices every 0.5
                      seconds
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-6">
                      {/* Device Status Banner */}
                      <div className="bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-800 rounded-lg p-4">
                        <div className="flex items-center gap-3">
                          <div className="h-3 w-3 bg-green-500 rounded-full animate-pulse"></div>
                          <div className="flex-1">
                            <h3 className="font-semibold text-green-900 dark:text-green-100">
                              All Monitoring Devices Connected
                            </h3>
                            <p className="text-sm text-green-700 dark:text-green-300">
                              Real-time data streaming from bedside monitors • Auto-updated every 0.5
                              seconds
                            </p>
                          </div>
                          <Badge
                            variant="outline"
                            className="bg-green-100 dark:bg-green-900 border-green-300"
                          >
                            <Check className="h-3 w-3 mr-1" />
                            Active
                          </Badge>
                        </div>
                      </div>

                      {/* Monitoring Info Cards */}
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        <Card className="bg-gradient-to-br from-blue-50 to-cyan-50 dark:from-blue-950/20 dark:to-cyan-950/20 border-blue-200">
                          <CardContent className="pt-6">
                            <div className="flex items-center gap-3">
                              <div className="h-10 w-10 rounded-full bg-blue-100 dark:bg-blue-900 flex items-center justify-center">
                                <Heart className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                              </div>
                              <div>
                                <p className="text-sm text-muted-foreground">Connected Devices</p>
                                <p className="text-2xl font-bold">{patients?.length || 0}</p>
                              </div>
                            </div>
                          </CardContent>
                        </Card>

                        <Card className="bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-950/20 dark:to-emerald-950/20 border-green-200">
                          <CardContent className="pt-6">
                            <div className="flex items-center gap-3">
                              <div className="h-10 w-10 rounded-full bg-green-100 dark:bg-green-900 flex items-center justify-center">
                                <Activity className="h-5 w-5 text-green-600 dark:text-green-400" />
                              </div>
                              <div>
                                <p className="text-sm text-muted-foreground">Data Streams Active</p>
                                <p className="text-2xl font-bold">{patients?.length || 0}</p>
                              </div>
                            </div>
                          </CardContent>
                        </Card>

                        <Card className="bg-gradient-to-br from-purple-50 to-pink-50 dark:from-purple-950/20 dark:to-pink-950/20 border-purple-200">
                          <CardContent className="pt-6">
                            <div className="flex items-center gap-3">
                              <div className="h-10 w-10 rounded-full bg-purple-100 dark:bg-purple-900 flex items-center justify-center">
                                <Clock className="h-5 w-5 text-purple-600 dark:text-purple-400" />
                              </div>
                              <div>
                                <p className="text-sm text-muted-foreground">Update Interval</p>
                                <p className="text-2xl font-bold">0.5s</p>
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      </div>

                      {/* Connected Devices List */}
                      <div>
                        <h3 className="font-semibold mb-4 flex items-center gap-2">
                          <Activity className="h-4 w-4" />
                          Connected Patient Monitors
                        </h3>
                        <div className="space-y-3">
                          {patients && patients.length > 0 ? (
                            patients.map((patient) => (
                              <Card key={patient.id} className="border-l-4 border-l-green-500">
                                <CardContent className="p-4">
                                  <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-4">
                                      <div className="h-10 w-10 rounded-full bg-green-100 dark:bg-green-900 flex items-center justify-center">
                                        <Heart className="h-5 w-5 text-green-600 dark:text-green-400 animate-pulse" />
                                      </div>
                                      <div>
                                        <h4 className="font-semibold">{patient.name}</h4>
                                        <p className="text-sm text-muted-foreground">
                                          Room {patient.roomNumber} • {patient.ward}
                                        </p>
                                      </div>
                                    </div>
                                    <div className="flex items-center gap-4">
                                      <div className="text-right">
                                        <p className="text-xs text-muted-foreground">Last Update</p>
                                        <p className="text-sm font-medium">Just now</p>
                                      </div>
                                      <RiskBadge level={patient.riskLevel as RiskLevel} />
                                      <Badge
                                        variant="outline"
                                        className="bg-green-50 dark:bg-green-950 border-green-300"
                                      >
                                        <div className="h-2 w-2 bg-green-500 rounded-full mr-2 animate-pulse"></div>
                                        Live
                                      </Badge>
                                    </div>
                                  </div>

                                  {/* Current Vitals Display */}
                                  <div className="mt-4 grid grid-cols-3 md:grid-cols-6 gap-3">
                                    <div className="text-center p-2 bg-muted/50 rounded">
                                      <p className="text-xs text-muted-foreground">HR</p>
                                      <p className="text-sm font-bold">
                                        {patient.currentVitals.heartRate}
                                      </p>
                                    </div>
                                    <div className="text-center p-2 bg-muted/50 rounded">
                                      <p className="text-xs text-muted-foreground">BP</p>
                                      <p className="text-sm font-bold">
                                        {patient.currentVitals.bloodPressureSystolic}/
                                        {patient.currentVitals.bloodPressureDiastolic}
                                      </p>
                                    </div>
                                    <div className="text-center p-2 bg-muted/50 rounded">
                                      <p className="text-xs text-muted-foreground">SpO2</p>
                                      <p className="text-sm font-bold">
                                        {patient.currentVitals.oxygenSaturation}%
                                      </p>
                                    </div>
                                    <div className="text-center p-2 bg-muted/50 rounded">
                                      <p className="text-xs text-muted-foreground">Temp</p>
                                      <p className="text-sm font-bold">
                                        {patient.currentVitals.temperature.toFixed(1)}°C
                                      </p>
                                    </div>
                                    <div className="text-center p-2 bg-muted/50 rounded">
                                      <p className="text-xs text-muted-foreground">RR</p>
                                      <p className="text-sm font-bold">
                                        {patient.currentVitals.respiratoryRate}
                                      </p>
                                    </div>
                                    <div className="text-center p-2 bg-muted/50 rounded">
                                      <p className="text-xs text-muted-foreground">Risk</p>
                                      <p className="text-sm font-bold">{patient.riskScore}</p>
                                    </div>
                                  </div>

                                  <div className="mt-3 flex gap-2">
                                    <Link href={`/patient/${patient.id}`}>
                                      <Button size="sm" variant="outline">
                                        <FileText className="h-3 w-3 mr-1" />
                                        View Details
                                      </Button>
                                    </Link>
                                  </div>
                                </CardContent>
                              </Card>
                            ))
                          ) : (
                            <Card>
                              <CardContent className="p-8 text-center">
                                <Activity className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                                <p className="text-muted-foreground">
                                  No patients currently assigned
                                </p>
                              </CardContent>
                            </Card>
                          )}
                        </div>
                      </div>

                      {/* Info Banner */}
                      <div className="bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
                        <div className="flex gap-3">
                          <AlertTriangle className="h-5 w-5 text-blue-600 dark:text-blue-400 flex-shrink-0 mt-0.5" />
                          <div>
                            <h4 className="font-semibold text-blue-900 dark:text-blue-100 mb-1">
                              Automated Monitoring System
                            </h4>
                            <p className="text-sm text-blue-700 dark:text-blue-300">
                              This system automatically collects vital signs from connected bedside
                              monitors. No manual entry required. All data is synchronized in
                              real-time and alerts are generated automatically when abnormal values
                              are detected.
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              {/* Medications Tab */}
              <TabsContent value="medications" className="mt-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Pill className="h-5 w-5" />
                      Medication Administration
                    </CardTitle>
                    <CardDescription>
                      Update medication given / taken status for patients
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <Label>Select Patient</Label>
                        <Select onValueChange={(value) => setSelectedPatientId(value)}>
                          <SelectTrigger>
                            <SelectValue placeholder="Choose a patient" />
                          </SelectTrigger>
                          <SelectContent>
                            {patients?.map((patient) => (
                              <SelectItem key={patient.id} value={patient.id}>
                                {patient.name} - Room {patient.roomNumber}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      {selectedPatientId && (
                        <MedicationAdministration patientId={selectedPatientId} />
                      )}
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              {/* Daily Reports Tab */}
              <TabsContent value="reports" className="mt-4">
                <Card>
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div>
                        <CardTitle className="flex items-center gap-2">
                          <FileText className="h-5 w-5" />
                          Daily Patient Reports
                        </CardTitle>
                        <CardDescription>Upload daily nursing notes and reports</CardDescription>
                      </div>
                      <Dialog open={isReportDialogOpen} onOpenChange={setIsReportDialogOpen}>
                        <DialogTrigger asChild>
                          <Button>
                            <Upload className="h-4 w-4 mr-2" />
                            New Report
                          </Button>
                        </DialogTrigger>
                        <DialogContent>
                          <DialogHeader>
                            <DialogTitle>Upload Daily Report</DialogTitle>
                          </DialogHeader>
                          <form onSubmit={handleReportSubmit} className="space-y-4">
                            <div className="space-y-2">
                              <Label>Select Patient</Label>
                              <Select onValueChange={(value) => setSelectedPatientId(value)}>
                                <SelectTrigger>
                                  <SelectValue placeholder="Choose a patient" />
                                </SelectTrigger>
                                <SelectContent>
                                  {patients?.map((patient) => (
                                    <SelectItem key={patient.id} value={patient.id}>
                                      {patient.name} - Room {patient.roomNumber}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                            <div className="space-y-2">
                              <Label htmlFor="title">Report Title</Label>
                              <Input
                                id="title"
                                name="title"
                                placeholder="e.g., Shift Report - Morning"
                                required
                              />
                            </div>
                            <div className="space-y-2">
                              <Label htmlFor="notes">Notes / Observations</Label>
                              <Textarea
                                id="notes"
                                name="notes"
                                placeholder="Enter your observations, patient condition, and any concerns..."
                                rows={5}
                                required
                              />
                            </div>
                            <div className="space-y-2">
                              <Label htmlFor="file">Attach File (Optional)</Label>
                              <Input id="file" name="file" type="file" />
                            </div>
                            <Button
                              type="submit"
                              className="w-full"
                              disabled={addReportMutation.isPending}
                            >
                              {addReportMutation.isPending ? "Uploading..." : "Submit Report"}
                            </Button>
                          </form>
                        </DialogContent>
                      </Dialog>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      {patients?.slice(0, 5).map((patient) => (
                        <div
                          key={patient.id}
                          className="flex items-center justify-between p-4 border rounded-lg"
                        >
                          <div>
                            <p className="font-medium">{patient.name}</p>
                            <p className="text-sm text-muted-foreground">
                              Room {patient.roomNumber}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <Badge variant="outline">
                              <Clock className="h-3 w-3 mr-1" />
                              Last report: Today
                            </Badge>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setSelectedPatientId(patient.id);
                                setIsReportDialogOpen(true);
                              }}
                            >
                              <FileText className="h-4 w-4 mr-1" />
                              Add Note
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </div>

          {/* Alerts Sidebar */}
          <div className="lg:col-span-1">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Bell className="h-5 w-5" />
                  Critical Alerts
                </CardTitle>
                <CardDescription>Alerts requiring immediate attention</CardDescription>
              </CardHeader>
              <CardContent>
                {alertsLoading ? (
                  <div className="space-y-4">
                    {Array.from({ length: 3 }).map((_, i) => (
                      <Skeleton key={i} className="h-20 w-full" />
                    ))}
                  </div>
                ) : (
                  <AlertPanel
                    alerts={alerts || []}
                    onAcknowledge={(id) => acknowledgeAlert.mutate(id)}
                  />
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </main>

      {/* Add Vitals Dialog */}
      <Dialog open={isVitalsDialogOpen} onOpenChange={setIsVitalsDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Record New Vitals</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleVitalsSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="modal-heartRate">Heart Rate (bpm)</Label>
                <Input id="modal-heartRate" name="heartRate" type="number" required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="modal-systolic">Systolic (mmHg)</Label>
                <Input id="modal-systolic" name="systolic" type="number" required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="modal-diastolic">Diastolic (mmHg)</Label>
                <Input id="modal-diastolic" name="diastolic" type="number" required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="modal-spo2">SpO2 (%)</Label>
                <Input id="modal-oxygenSaturation" name="oxygenSaturation" type="number" required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="modal-temp">Temp (°C)</Label>
                <Input
                  id="modal-temperature"
                  name="temperature"
                  type="number"
                  step="0.1"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="modal-resp">Resp Rate (/min)</Label>
                <Input id="modal-respiratoryRate" name="respiratoryRate" type="number" required />
              </div>
            </div>
            <Button type="submit" className="w-full" disabled={addVitalsMutation.isPending}>
              {addVitalsMutation.isPending ? "Saving..." : "Save Vitals"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// Medication Administration Component
function MedicationAdministration({ patientId }: { patientId: string }) {
  const { toast } = useToast();

  const { data: medications, isLoading } = useQuery<Medication[]>({
    queryKey: [`/api/patients/${patientId}/medications`],
  });

  const { data: logs } = useQuery<MedicationLog[]>({
    queryKey: [`/api/patients/${patientId}/medication-logs`],
  });

  const logMedicationMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", "/api/medication-logs", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/patients/${patientId}/medication-logs`] });
      toast({ title: "Medication logged" });
    },
  });

  const handleLogMedication = (medicationId: string, status: "taken" | "missed" | "refused") => {
    logMedicationMutation.mutate({
      medicationId,
      patientId,
      takenAt: new Date().toISOString(),
      givenBy: "Nurse",
      status,
    });
  };

  if (isLoading) {
    return <Skeleton className="h-32 w-full" />;
  }

  return (
    <div className="space-y-4">
      {medications?.map((med) => {
        const lastLog = logs?.find((l) => l.medicationId === med.id);
        return (
          <div key={med.id} className="flex items-center justify-between p-4 border rounded-lg">
            <div>
              <h4 className="font-semibold">{med.name}</h4>
              <p className="text-sm text-muted-foreground">
                {med.dosage} • {med.frequency}
              </p>
              {lastLog && (
                <p className="text-xs text-muted-foreground mt-1">
                  Last: {format(new Date(lastLog.takenAt), "MMM d, h:mm a")} ({lastLog.status})
                </p>
              )}
            </div>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                className="text-green-600 hover:text-green-700 hover:bg-green-50"
                onClick={() => handleLogMedication(med.id, "taken")}
                disabled={logMedicationMutation.isPending}
              >
                <Check className="h-4 w-4 mr-1" />
                Given
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="text-red-600 hover:text-red-700 hover:bg-red-50"
                onClick={() => handleLogMedication(med.id, "missed")}
                disabled={logMedicationMutation.isPending}
              >
                <X className="h-4 w-4 mr-1" />
                Missed
              </Button>
            </div>
          </div>
        );
      })}
      {medications?.length === 0 && (
        <div className="text-center text-muted-foreground py-4">
          No medications prescribed for this patient
        </div>
      )}
    </div>
  );
}
