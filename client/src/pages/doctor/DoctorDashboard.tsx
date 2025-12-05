import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Link, useLocation } from "wouter";
import { Header } from "@/components/header";
import { PageHeader } from "@/components/page-header";
import { RoleGuard } from "@/components/role-guard";
import { RiskBadge } from "@/components/risk-badge";
import { VitalsChart } from "@/components/vitals-chart";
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
  FileText,
  Plus,
  Search,
  AlertTriangle,
  Stethoscope,
  ClipboardList,
  CheckCircle,
  History,
  Pill,
  Upload,
  Download,
  Eye,
  Edit,
  TrendingUp,
  Heart,
  ShieldAlert,
} from "lucide-react";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/auth";
import type { Patient, Alert, Prescription, PatientReport, RiskLevel } from "@shared/schema";
import { format } from "date-fns";

export default function DoctorDashboard() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(null);
  const [isPrescriptionDialogOpen, setIsPrescriptionDialogOpen] = useState(false);
  const [isReportDialogOpen, setIsReportDialogOpen] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);

  // Fetch patients
  const { data: patients, isLoading: patientsLoading } = useQuery<Patient[]>({
    queryKey: ["/api/patients"],
  });

  // Fetch alerts
  const { data: alerts } = useQuery<Alert[]>({
    queryKey: ["/api/alerts"],
  });

  // Add prescription mutation
  const addPrescriptionMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", "/api/prescriptions", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/prescriptions"] });
      if (selectedPatientId) {
        queryClient.invalidateQueries({
          queryKey: [`/api/patients/${selectedPatientId}/prescriptions`],
        });
      }
      setIsPrescriptionDialogOpen(false);
      toast({ title: "Prescription added successfully" });
    },
    onError: () => {
      toast({ title: "Failed to add prescription", variant: "destructive" });
    },
  });

  // Add report mutation
  const addReportMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", "/api/reports", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/reports"] });
      setIsReportDialogOpen(false);
      toast({ title: "Report uploaded successfully" });
    },
  });

  // Mark patient as normal mutation
  const markNormalMutation = useMutation({
    mutationFn: async (patientId: string) => {
      const res = await apiRequest("POST", `/api/patients/${patientId}/mark-normal`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/patients"] });
      toast({ title: "Patient marked as Normal/Cured", description: "Risk level has been reset." });
    },
    onError: () => {
      toast({ title: "Failed to update patient status", variant: "destructive" });
    },
  });

  // Filter patients based on search
  const filteredPatients = useMemo(() => {
    return (
      patients?.filter(
        (patient) =>
          patient.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          patient.roomNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
          patient.diagnosis.toLowerCase().includes(searchQuery.toLowerCase())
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

  // High-risk patients
  const highRiskPatients = useMemo(() => {
    return patients?.filter((p) => p.riskLevel === "critical" || p.riskLevel === "high") || [];
  }, [patients]);

  // Active alerts count
  const activeAlertCount = useMemo(() => {
    return alerts?.filter((a) => a.status === "active").length || 0;
  }, [alerts]);

  const handlePrescriptionSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedPatientId) return;

    const formData = new FormData(e.currentTarget);
    const prescription = {
      patientId: selectedPatientId,
      doctorName: user?.name || "Doctor",
      medicationDetails: formData.get("medicationDetails") as string,
      instructions: formData.get("instructions") as string,
      priority: formData.get("priority") as string,
      date: new Date().toISOString(),
      status: "pending",
    };

    addPrescriptionMutation.mutate(prescription);
  };

  const handleReportSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedPatientId) return;

    const formData = new FormData(e.currentTarget);
    const report = {
      patientId: selectedPatientId,
      type: formData.get("type") as string,
      title: formData.get("title") as string,
      description: formData.get("description") as string,
      fileUrl: "medical-report-" + Date.now(),
      uploadedAt: new Date().toISOString(),
    };

    addReportMutation.mutate(report);
  };

  return (
    <RoleGuard allowedRoles={["doctor", "admin"]}>
      <div className="min-h-screen bg-background">
        <Header alertCount={activeAlertCount} />

        <main className="container mx-auto px-4 py-6 max-w-screen-2xl">
          {/* Dashboard Header with Back Button */}
          <PageHeader
            title="Doctor Dashboard"
            description={`Welcome back, Dr. ${user?.name}. You have ${highRiskPatients.length} high-risk patients requiring attention.`}
            showBackButton={true}
            backUrl="/dashboard"
            backLabel="Back to Main Dashboard"
            showRoleBadge={true}
            breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Doctor" }]}
            actions={
              <div className="flex gap-2">
                <Button variant="outline" asChild>
                  <Link href="/command-center">
                    <Activity className="h-4 w-4 mr-2" />
                    Command Center
                  </Link>
                </Button>
                <Dialog open={isPrescriptionDialogOpen} onOpenChange={setIsPrescriptionDialogOpen}>
                  <DialogTrigger asChild>
                    <Button>
                      <Plus className="h-4 w-4 mr-2" />
                      New Prescription
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Add New Prescription</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={handlePrescriptionSubmit} className="space-y-4">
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
                        <Label htmlFor="header-medicationDetails">Medication Details</Label>
                        <Input
                          id="header-medicationDetails"
                          name="medicationDetails"
                          placeholder="e.g., Amoxicillin 500mg"
                          required
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="header-instructions">Instructions</Label>
                        <Textarea
                          id="header-instructions"
                          name="instructions"
                          placeholder="Dosage, frequency, duration, and special instructions..."
                          rows={4}
                          required
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="header-priority">Priority</Label>
                        <Select name="priority" defaultValue="normal">
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="low">Low</SelectItem>
                            <SelectItem value="normal">Normal</SelectItem>
                            <SelectItem value="high">High</SelectItem>
                            <SelectItem value="urgent">Urgent</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <Button
                        type="submit"
                        className="w-full"
                        disabled={addPrescriptionMutation.isPending || !selectedPatientId}
                      >
                        {addPrescriptionMutation.isPending
                          ? "Saving..."
                          : "Save Prescription"}
                      </Button>
                    </form>
                  </DialogContent>
                </Dialog>
              </div>
            }
          />

          {/* Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
            <Card>
              <CardContent className="p-4 flex items-center gap-4">
                <div className="p-3 bg-blue-100 dark:bg-blue-900 rounded-lg">
                  <Users className="h-6 w-6 text-blue-600 dark:text-blue-400" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Total Patients</p>
                  <p className="text-2xl font-bold">{patients?.length || 0}</p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4 flex items-center gap-4">
                <div className="p-3 bg-red-100 dark:bg-red-900 rounded-lg">
                  <ShieldAlert className="h-6 w-6 text-red-600 dark:text-red-400" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">High Risk</p>
                  <p className="text-2xl font-bold">{highRiskPatients.length}</p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4 flex items-center gap-4">
                <div className="p-3 bg-green-100 dark:bg-green-900 rounded-lg">
                  <CheckCircle className="h-6 w-6 text-green-600 dark:text-green-400" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Stable Patients</p>
                  <p className="text-2xl font-bold">
                    {patients?.filter((p) => p.riskLevel === "low").length || 0}
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4 flex items-center gap-4">
                <div className="p-3 bg-purple-100 dark:bg-purple-900 rounded-lg">
                  <ClipboardList className="h-6 w-6 text-purple-600 dark:text-purple-400" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Pending Reviews</p>
                  <p className="text-2xl font-bold">--</p>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Main Content */}
            <div className="lg:col-span-2">
              <Tabs defaultValue="patients" className="w-full">
                <TabsList className="grid w-full grid-cols-5">
                  <TabsTrigger value="patients" className="gap-2">
                    <Users className="h-4 w-4" />
                    <span className="hidden sm:inline">Patients</span>
                  </TabsTrigger>
                  <TabsTrigger value="history" className="gap-2">
                    <History className="h-4 w-4" />
                    <span className="hidden sm:inline">History</span>
                  </TabsTrigger>
                  <TabsTrigger value="prescriptions" className="gap-2">
                    <Pill className="h-4 w-4" />
                    <span className="hidden sm:inline">Prescribe</span>
                  </TabsTrigger>
                  <TabsTrigger value="reports" className="gap-2">
                    <FileText className="h-4 w-4" />
                    <span className="hidden sm:inline">Reports</span>
                  </TabsTrigger>
                  <TabsTrigger value="status" className="gap-2">
                    <CheckCircle className="h-4 w-4" />
                    <span className="hidden sm:inline">Status</span>
                  </TabsTrigger>
                </TabsList>

                {/* My Patients Tab */}
                <TabsContent value="patients" className="mt-4">
                  <Card>
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <div>
                          <CardTitle>My Patients</CardTitle>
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
                              <TableHead>Diagnosis</TableHead>
                              <TableHead>Risk Level</TableHead>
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
                                <TableCell className="max-w-[200px] truncate">
                                  {patient.diagnosis}
                                </TableCell>
                                <TableCell>
                                  <RiskBadge level={patient.riskLevel as RiskLevel} />
                                </TableCell>
                                <TableCell>
                                  <div className="flex gap-2">
                                    <Link href={`/patient/${patient.id}`}>
                                      <Button size="sm" variant="outline">
                                        <Eye className="h-4 w-4 mr-1" />
                                        View
                                      </Button>
                                    </Link>
                                    <Button
                                      size="sm"
                                      onClick={() => {
                                        setSelectedPatientId(patient.id);
                                        setIsPrescriptionDialogOpen(true);
                                      }}
                                    >
                                      <Plus className="h-4 w-4 mr-1" />
                                      Prescribe
                                    </Button>
                                  </div>
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      )}
                    </CardContent>
                  </Card>
                </TabsContent>

                {/* Medical History Tab */}
                <TabsContent value="history" className="mt-4">
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <History className="h-5 w-5" />
                        Patient Medical History
                      </CardTitle>
                      <CardDescription>
                        View comprehensive medical history for your patients
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-4">
                        <div className="space-y-2">
                          <Label>Select Patient</Label>
                          <Select
                            onValueChange={(value) => {
                              setSelectedPatientId(value);
                              const patient = patients?.find((p) => p.id === value);
                              setSelectedPatient(patient || null);
                            }}
                          >
                            <SelectTrigger>
                              <SelectValue placeholder="Choose a patient to view history" />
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

                        {selectedPatient && (
                          <div className="space-y-6 mt-6">
                            {/* Patient Overview */}
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                              <div className="p-4 bg-muted rounded-lg">
                                <p className="text-sm text-muted-foreground">Age</p>
                                <p className="text-xl font-semibold">{selectedPatient.age} years</p>
                              </div>
                              <div className="p-4 bg-muted rounded-lg">
                                <p className="text-sm text-muted-foreground">Gender</p>
                                <p className="text-xl font-semibold capitalize">
                                  {selectedPatient.gender}
                                </p>
                              </div>
                              <div className="p-4 bg-muted rounded-lg">
                                <p className="text-sm text-muted-foreground">Ward</p>
                                <p className="text-xl font-semibold">{selectedPatient.ward}</p>
                              </div>
                              <div className="p-4 bg-muted rounded-lg">
                                <p className="text-sm text-muted-foreground">Admitted</p>
                                <p className="text-xl font-semibold">
                                  {format(new Date(selectedPatient.admissionDate), "MMM d, yyyy")}
                                </p>
                              </div>
                            </div>

                            {/* Diagnosis */}
                            <div className="p-4 border rounded-lg">
                              <h4 className="font-semibold mb-2 flex items-center gap-2">
                                <Stethoscope className="h-4 w-4" />
                                Current Diagnosis
                              </h4>
                              <p className="text-muted-foreground">{selectedPatient.diagnosis}</p>
                            </div>

                            {/* Vitals History Chart */}
                            {selectedPatient.vitalsHistory &&
                              selectedPatient.vitalsHistory.length > 0 && (
                                <div>
                                  <h4 className="font-semibold mb-4 flex items-center gap-2">
                                    <TrendingUp className="h-4 w-4" />
                                    Vitals Trend
                                  </h4>
                                  <VitalsChart history={selectedPatient.vitalsHistory as any} />
                                </div>
                              )}

                            {/* Current Vitals */}
                            <div>
                              <h4 className="font-semibold mb-4 flex items-center gap-2">
                                <Heart className="h-4 w-4" />
                                Current Vitals
                              </h4>
                              <div className="grid grid-cols-3 md:grid-cols-6 gap-3">
                                <div className="p-3 bg-red-50 dark:bg-red-950 rounded-lg text-center">
                                  <p className="text-xs text-muted-foreground">HR</p>
                                  <p className="text-lg font-bold">
                                    {selectedPatient.currentVitals?.heartRate}
                                  </p>
                                  <p className="text-xs">bpm</p>
                                </div>
                                <div className="p-3 bg-blue-50 dark:bg-blue-950 rounded-lg text-center">
                                  <p className="text-xs text-muted-foreground">BP</p>
                                  <p className="text-lg font-bold">
                                    {selectedPatient.currentVitals?.bloodPressureSystolic}/
                                    {selectedPatient.currentVitals?.bloodPressureDiastolic}
                                  </p>
                                  <p className="text-xs">mmHg</p>
                                </div>
                                <div className="p-3 bg-cyan-50 dark:bg-cyan-950 rounded-lg text-center">
                                  <p className="text-xs text-muted-foreground">SpO2</p>
                                  <p className="text-lg font-bold">
                                    {selectedPatient.currentVitals?.oxygenSaturation}
                                  </p>
                                  <p className="text-xs">%</p>
                                </div>
                                <div className="p-3 bg-orange-50 dark:bg-orange-950 rounded-lg text-center">
                                  <p className="text-xs text-muted-foreground">Temp</p>
                                  <p className="text-lg font-bold">
                                    {selectedPatient.currentVitals?.temperature?.toFixed(1)}
                                  </p>
                                  <p className="text-xs">°C</p>
                                </div>
                                <div className="p-3 bg-green-50 dark:bg-green-950 rounded-lg text-center">
                                  <p className="text-xs text-muted-foreground">Resp</p>
                                  <p className="text-lg font-bold">
                                    {selectedPatient.currentVitals?.respiratoryRate}
                                  </p>
                                  <p className="text-xs">/min</p>
                                </div>
                                <div className="p-3 bg-purple-50 dark:bg-purple-950 rounded-lg text-center">
                                  <p className="text-xs text-muted-foreground">Risk</p>
                                  <p className="text-lg font-bold">{selectedPatient.riskScore}</p>
                                  <p className="text-xs">score</p>
                                </div>
                              </div>
                            </div>

                            {/* View Full Details Link */}
                            <Link href={`/patient/${selectedPatient.id}`}>
                              <Button className="w-full">
                                <Eye className="h-4 w-4 mr-2" />
                                View Full Patient Details
                              </Button>
                            </Link>
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>

                {/* Prescriptions Tab */}
                <TabsContent value="prescriptions" className="mt-4">
                  <Card>
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <div>
                          <CardTitle className="flex items-center gap-2">
                            <Pill className="h-5 w-5" />
                            Prescriptions
                          </CardTitle>
                          <CardDescription>Add and manage patient prescriptions</CardDescription>
                        </div>
                        <Dialog
                          open={isPrescriptionDialogOpen}
                          onOpenChange={setIsPrescriptionDialogOpen}
                        >
                          <DialogTrigger asChild>
                            <Button>
                              <Plus className="h-4 w-4 mr-2" />
                              New Prescription
                            </Button>
                          </DialogTrigger>
                          <DialogContent>
                            <DialogHeader>
                              <DialogTitle>Add New Prescription</DialogTitle>
                            </DialogHeader>
                            <form onSubmit={handlePrescriptionSubmit} className="space-y-4">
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
                                <Label htmlFor="medicationDetails">Medication Details</Label>
                                <Input
                                  id="medicationDetails"
                                  name="medicationDetails"
                                  placeholder="e.g., Amoxicillin 500mg"
                                  required
                                />
                              </div>
                              <div className="space-y-2">
                                <Label htmlFor="instructions">Instructions</Label>
                                <Textarea
                                  id="instructions"
                                  name="instructions"
                                  placeholder="Dosage, frequency, duration, and special instructions..."
                                  rows={4}
                                  required
                                />
                              </div>
                              <div className="space-y-2">
                                <Label htmlFor="priority">Priority</Label>
                                <Select name="priority" defaultValue="normal">
                                  <SelectTrigger>
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="low">Low</SelectItem>
                                    <SelectItem value="normal">Normal</SelectItem>
                                    <SelectItem value="high">High</SelectItem>
                                    <SelectItem value="urgent">Urgent</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>
                              <Button
                                type="submit"
                                className="w-full"
                                disabled={addPrescriptionMutation.isPending}
                              >
                                {addPrescriptionMutation.isPending
                                  ? "Saving..."
                                  : "Save Prescription"}
                              </Button>
                            </form>
                          </DialogContent>
                        </Dialog>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-4">
                        <div className="space-y-2">
                          <Label>Select Patient to View Prescriptions</Label>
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
                          <PatientPrescriptions patientId={selectedPatientId} />
                        )}
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>

                {/* Medical Reports Tab */}
                <TabsContent value="reports" className="mt-4">
                  <Card>
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <div>
                          <CardTitle className="flex items-center gap-2">
                            <FileText className="h-5 w-5" />
                            Medical Reports
                          </CardTitle>
                          <CardDescription>Upload and view patient medical reports</CardDescription>
                        </div>
                        <Dialog open={isReportDialogOpen} onOpenChange={setIsReportDialogOpen}>
                          <DialogTrigger asChild>
                            <Button>
                              <Upload className="h-4 w-4 mr-2" />
                              Upload Report
                            </Button>
                          </DialogTrigger>
                          <DialogContent>
                            <DialogHeader>
                              <DialogTitle>Upload Medical Report</DialogTitle>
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
                                <Label htmlFor="type">Report Type</Label>
                                <Select name="type" defaultValue="lab">
                                  <SelectTrigger>
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="lab">Lab Report</SelectItem>
                                    <SelectItem value="scan">Scan/Imaging</SelectItem>
                                    <SelectItem value="other">Other Document</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>
                              <div className="space-y-2">
                                <Label htmlFor="title">Report Title</Label>
                                <Input
                                  id="title"
                                  name="title"
                                  placeholder="e.g., Blood Test Results"
                                  required
                                />
                              </div>
                              <div className="space-y-2">
                                <Label htmlFor="description">Description</Label>
                                <Textarea
                                  id="description"
                                  name="description"
                                  placeholder="Additional notes about this report..."
                                  rows={3}
                                />
                              </div>
                              <div className="space-y-2">
                                <Label htmlFor="file">Attach File</Label>
                                <Input id="file" name="file" type="file" />
                              </div>
                              <Button
                                type="submit"
                                className="w-full"
                                disabled={addReportMutation.isPending}
                              >
                                {addReportMutation.isPending ? "Uploading..." : "Upload Report"}
                              </Button>
                            </form>
                          </DialogContent>
                        </Dialog>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-4">
                        <div className="space-y-2">
                          <Label>Select Patient to View Reports</Label>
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

                        {selectedPatientId && <PatientReports patientId={selectedPatientId} />}
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>

                {/* Patient Status Tab */}
                <TabsContent value="status" className="mt-4">
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <CheckCircle className="h-5 w-5" />
                        Mark Patient Status
                      </CardTitle>
                      <CardDescription>
                        Update patient status to Normal / Cured / Discharged
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-4">
                        {sortedPatients.map((patient) => (
                          <div
                            key={patient.id}
                            className="flex items-center justify-between p-4 border rounded-lg"
                          >
                            <div className="flex items-center gap-4">
                              <div>
                                <p className="font-medium">{patient.name}</p>
                                <p className="text-sm text-muted-foreground">
                                  Room {patient.roomNumber} • {patient.diagnosis}
                                </p>
                              </div>
                              <RiskBadge level={patient.riskLevel as RiskLevel} />
                            </div>
                            <div className="flex gap-2">
                              <Button
                                size="sm"
                                variant="outline"
                                className="text-green-600 hover:text-green-700 hover:bg-green-50"
                                onClick={() => markNormalMutation.mutate(patient.id)}
                                disabled={
                                  markNormalMutation.isPending || patient.riskLevel === "low"
                                }
                              >
                                <CheckCircle className="h-4 w-4 mr-1" />
                                Mark Normal
                              </Button>
                              <Link href={`/patient/${patient.id}`}>
                                <Button size="sm" variant="outline">
                                  <Eye className="h-4 w-4 mr-1" />
                                  Details
                                </Button>
                              </Link>
                            </div>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>
              </Tabs>
            </div>

            {/* High-Risk Patients Sidebar */}
            <div className="lg:col-span-1">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <ShieldAlert className="h-5 w-5 text-red-500" />
                    High-Risk Patients
                  </CardTitle>
                  <CardDescription>Patients requiring close monitoring</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {highRiskPatients.length === 0 ? (
                      <p className="text-center text-muted-foreground py-4">
                        No high-risk patients
                      </p>
                    ) : (
                      highRiskPatients.map((patient) => (
                        <div
                          key={patient.id}
                          className={`p-4 rounded-lg border-l-4 ${patient.riskLevel === "critical"
                              ? "border-l-red-500 bg-red-50 dark:bg-red-950"
                              : "border-l-orange-500 bg-orange-50 dark:bg-orange-950"
                            }`}
                        >
                          <div className="flex items-start justify-between">
                            <div>
                              <p className="font-semibold">{patient.name}</p>
                              <p className="text-sm text-muted-foreground">
                                Room {patient.roomNumber}
                              </p>
                            </div>
                            <RiskBadge level={patient.riskLevel as RiskLevel} />
                          </div>
                          <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
                            <div>
                              <span className="text-muted-foreground">HR:</span>{" "}
                              <span className="font-medium">
                                {patient.currentVitals?.heartRate} bpm
                              </span>
                            </div>
                            <div>
                              <span className="text-muted-foreground">SpO2:</span>{" "}
                              <span className="font-medium">
                                {patient.currentVitals?.oxygenSaturation}%
                              </span>
                            </div>
                          </div>
                          <div className="mt-2 flex gap-2">
                            <Link href={`/patient/${patient.id}`}>
                              <Button size="sm" variant="outline" className="w-full">
                                <Eye className="h-3 w-3 mr-1" />
                                View
                              </Button>
                            </Link>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </main>
      </div>
    </RoleGuard>
  );
}

// Patient Prescriptions Component
function PatientPrescriptions({ patientId }: { patientId: string }) {
  const { data: prescriptions, isLoading } = useQuery<Prescription[]>({
    queryKey: [`/api/patients/${patientId}/prescriptions`],
  });

  if (isLoading) {
    return <Skeleton className="h-32 w-full" />;
  }

  return (
    <div className="space-y-4 mt-4">
      {prescriptions?.length === 0 ? (
        <p className="text-center text-muted-foreground py-4">No prescriptions found</p>
      ) : (
        prescriptions?.map((prescription) => (
          <div key={prescription.id} className="p-4 border rounded-lg space-y-2">
            <div className="flex justify-between items-start">
              <h4 className="font-semibold">{prescription.medicationDetails}</h4>
              <Badge variant={prescription.priority === "urgent" ? "destructive" : "outline"}>
                {prescription.priority}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              Prescribed by: {prescription.doctorName}
            </p>
            <div className="bg-muted p-2 rounded text-sm">{prescription.instructions}</div>
            <p className="text-xs text-muted-foreground">
              {format(new Date(prescription.date), "MMM d, yyyy h:mm a")}
            </p>
          </div>
        ))
      )}
    </div>
  );
}

// Patient Reports Component
function PatientReports({ patientId }: { patientId: string }) {
  const { data: reports, isLoading } = useQuery<PatientReport[]>({
    queryKey: [`/api/patients/${patientId}/reports`],
  });

  if (isLoading) {
    return <Skeleton className="h-32 w-full" />;
  }

  return (
    <div className="space-y-2 mt-4">
      {reports?.length === 0 ? (
        <p className="text-center text-muted-foreground py-4">No reports found</p>
      ) : (
        reports?.map((report) => (
          <div
            key={report.id}
            className="flex items-center justify-between p-3 border rounded-lg hover:bg-accent/50 transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="p-2 bg-primary/10 rounded">
                <FileText className="h-4 w-4 text-primary" />
              </div>
              <div>
                <p className="font-medium">{report.title}</p>
                <p className="text-xs text-muted-foreground">
                  {format(new Date(report.uploadedAt), "MMM d, yyyy")} • {report.type}
                </p>
              </div>
            </div>
            <Button variant="ghost" size="icon" asChild>
              <a href={report.fileUrl} download target="_blank" rel="noopener noreferrer">
                <Download className="h-4 w-4" />
              </a>
            </Button>
          </div>
        ))
      )}
    </div>
  );
}
