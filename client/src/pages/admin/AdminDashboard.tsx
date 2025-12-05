import { useState, useMemo, useCallback } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Link, useLocation } from "wouter";
import { Header } from "@/components/header";
import { PageHeader } from "@/components/page-header";
import { RoleGuard } from "@/components/role-guard";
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
  UserPlus,
  Activity,
  Settings,
  Search,
  BarChart3,
  ClipboardList,
  Building2,
  Shield,
  Plus,
  Edit,
  Trash2,
  UserCheck,
  FileText,
  Database,
  AlertTriangle,
  CheckCircle,
  Clock,
  TrendingUp,
  Eye,
} from "lucide-react";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/auth";
import type { Patient, User, Assignment, RiskLevel } from "@shared/schema";
import { format } from "date-fns";

export default function AdminDashboard() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [isAddUserDialogOpen, setIsAddUserDialogOpen] = useState(false);
  const [isAddPatientDialogOpen, setIsAddPatientDialogOpen] = useState(false);
  const [isAssignDialogOpen, setIsAssignDialogOpen] = useState(false);
  const [newUserRole, setNewUserRole] = useState("nurse");
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(null);

  // Fetch data
  const { data: patients, isLoading: patientsLoading } = useQuery<Patient[]>({
    queryKey: ["/api/patients"],
  });

  const { data: users, isLoading: usersLoading } = useQuery<User[]>({
    queryKey: ["/api/users"],
  });

  const { data: alerts } = useQuery({
    queryKey: ["/api/alerts"],
  });

  // Add user mutation
  const addUserMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", "/api/register", data);
      if (!res.ok) {
        const errorText = await res.text();
        throw new Error(errorText || "Failed to add staff member");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      setIsAddUserDialogOpen(false);
      setNewUserRole("nurse"); // Reset role
      toast({ title: "Staff member added successfully" });
    },
    onError: (error: any) => {
      const errorMessage = error.message || "Failed to add staff member";
      toast({
        title: "Failed to add staff member",
        description: errorMessage,
        variant: "destructive",
      });
    },
  });

  // Add patient mutation
  const addPatientMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", "/api/patients", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/patients"] });
      setIsAddPatientDialogOpen(false);
      toast({ title: "Patient added successfully" });
    },
    onError: () => {
      toast({ title: "Failed to add patient", variant: "destructive" });
    },
  });

  // Assign patient mutation
  const assignPatientMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", "/api/assignments", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/assignments"] });
      setIsAssignDialogOpen(false);
      toast({ title: "Patient assigned successfully" });
    },
    onError: () => {
      toast({ title: "Failed to assign patient", variant: "destructive" });
    },
  });

  // Filter users based on search
  const filteredUsers = useMemo(() => {
    return (
      users?.filter(
        (u) =>
          u.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          u.username.toLowerCase().includes(searchQuery.toLowerCase()) ||
          (u.role && u.role.toLowerCase().includes(searchQuery.toLowerCase()))
      ) || []
    );
  }, [users, searchQuery]);

  // Filter patients based on search
  const filteredPatients = useMemo(() => {
    return (
      patients?.filter(
        (p) =>
          p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          p.roomNumber.toLowerCase().includes(searchQuery.toLowerCase())
      ) || []
    );
  }, [patients, searchQuery]);

  // Stats
  const stats = useMemo(() => {
    const doctorCount = users?.filter((u) => u.role === "doctor").length || 0;
    const nurseCount = users?.filter((u) => u.role === "nurse").length || 0;
    const adminCount = users?.filter((u) => u.role === "admin").length || 0;
    const totalPatients = patients?.length || 0;
    const criticalPatients = patients?.filter((p) => p.riskLevel === "critical").length || 0;
    const activeAlerts = (alerts as any[])?.filter((a: any) => a.status === "active").length || 0;

    return { doctorCount, nurseCount, adminCount, totalPatients, criticalPatients, activeAlerts };
  }, [users, patients, alerts]);

  // Access control
  if (user?.role !== "admin") {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="flex items-center justify-center h-[70vh]">
          <Card className="w-96">
            <CardContent className="pt-6 text-center">
              <Shield className="h-16 w-16 text-destructive mx-auto mb-4" />
              <h2 className="text-xl font-bold text-destructive">Access Denied</h2>
              <p className="text-muted-foreground mt-2">
                Only administrators can access this dashboard.
              </p>
              <Link href="/">
                <Button className="mt-4">Return to Home</Button>
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  const handleAddUser = useCallback(
    (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      const formData = new FormData(e.currentTarget);
      const userData = {
        username: formData.get("username") as string,
        password: formData.get("password") as string,
        name: formData.get("name") as string,
        role: newUserRole, // Use state value instead of FormData
        department: (formData.get("department") as string) || undefined,
        specialization: (formData.get("specialization") as string) || undefined,
      };

      // Validate required fields
      if (!userData.username || !userData.password || !userData.name) {
        toast({
          title: "Validation Error",
          description: "Username, password, and name are required",
          variant: "destructive",
        });
        return;
      }

      addUserMutation.mutate(userData);
    },
    [newUserRole, addUserMutation, toast]
  );

  const handleAddPatient = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const patientData = {
      id: `P${Date.now()}`,
      name: formData.get("name") as string,
      age: Number(formData.get("age")),
      gender: formData.get("gender") as string,
      roomNumber: formData.get("roomNumber") as string,
      ward: formData.get("ward") as string,
      admissionDate: new Date().toISOString(),
      diagnosis: formData.get("diagnosis") as string,
      riskLevel: "low",
      riskScore: 0,
      currentVitals: {
        heartRate: 72,
        bloodPressureSystolic: 120,
        bloodPressureDiastolic: 80,
        oxygenSaturation: 98,
        temperature: 36.6,
        respiratoryRate: 16,
        timestamp: new Date().toISOString(),
      },
      vitalsHistory: [],
    };
    addPatientMutation.mutate(patientData);
  };

  const handleAssignPatient = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const assignmentData = {
      id: `A${Date.now()}`,
      patientId: formData.get("patientId") as string,
      userId: Number(formData.get("userId")),
      role: formData.get("assignmentRole") as string,
      startTime: new Date().toISOString(),
      active: true,
    };
    assignPatientMutation.mutate(assignmentData);
  };

  return (
    <RoleGuard allowedRoles={["admin"]}>
      <div className="min-h-screen bg-background">
        <Header />

        <main className="container mx-auto px-4 py-6 max-w-screen-2xl">
          {/* Dashboard Header with Back Button */}
          <PageHeader
            title="Admin Dashboard"
            description="System administration and management panel"
            showBackButton={true}
            backUrl="/dashboard"
            backLabel="Back to Main Dashboard"
            showRoleBadge={true}
            breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Admin" }]}
            actions={
              <div className="flex gap-2">
                <Button variant="outline" asChild>
                  <Link href="/settings">
                    <Settings className="h-4 w-4 mr-2" />
                    Settings
                  </Link>
                </Button>
                <Button variant="outline" asChild>
                  <Link href="/devices">
                    <Database className="h-4 w-4 mr-2" />
                    Devices
                  </Link>
                </Button>
              </div>
            }
          />

          {/* Summary Cards */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-6">
            <Card>
              <CardContent className="p-4 text-center">
                <Users className="h-8 w-8 text-blue-500 mx-auto mb-2" />
                <p className="text-2xl font-bold">{stats.doctorCount}</p>
                <p className="text-sm text-muted-foreground">Doctors</p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4 text-center">
                <UserCheck className="h-8 w-8 text-green-500 mx-auto mb-2" />
                <p className="text-2xl font-bold">{stats.nurseCount}</p>
                <p className="text-sm text-muted-foreground">Nurses</p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4 text-center">
                <Shield className="h-8 w-8 text-purple-500 mx-auto mb-2" />
                <p className="text-2xl font-bold">{stats.adminCount}</p>
                <p className="text-sm text-muted-foreground">Admins</p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4 text-center">
                <Activity className="h-8 w-8 text-cyan-500 mx-auto mb-2" />
                <p className="text-2xl font-bold">{stats.totalPatients}</p>
                <p className="text-sm text-muted-foreground">Patients</p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4 text-center">
                <AlertTriangle className="h-8 w-8 text-red-500 mx-auto mb-2" />
                <p className="text-2xl font-bold">{stats.criticalPatients}</p>
                <p className="text-sm text-muted-foreground">Critical</p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4 text-center">
                <Clock className="h-8 w-8 text-amber-500 mx-auto mb-2" />
                <p className="text-2xl font-bold">{stats.activeAlerts}</p>
                <p className="text-sm text-muted-foreground">Alerts</p>
              </CardContent>
            </Card>
          </div>

          {/* Main Tabs */}
          <Tabs defaultValue="staff" className="w-full">
            <TabsList className="grid w-full grid-cols-5">
              <TabsTrigger value="staff" className="gap-2">
                <Users className="h-4 w-4" />
                <span className="hidden sm:inline">Staff</span>
              </TabsTrigger>
              <TabsTrigger value="patients" className="gap-2">
                <ClipboardList className="h-4 w-4" />
                <span className="hidden sm:inline">Patients</span>
              </TabsTrigger>
              <TabsTrigger value="assignments" className="gap-2">
                <UserCheck className="h-4 w-4" />
                <span className="hidden sm:inline">Assignments</span>
              </TabsTrigger>
              <TabsTrigger value="settings" className="gap-2">
                <Settings className="h-4 w-4" />
                <span className="hidden sm:inline">Settings</span>
              </TabsTrigger>
              <TabsTrigger value="analytics" className="gap-2">
                <BarChart3 className="h-4 w-4" />
                <span className="hidden sm:inline">Analytics</span>
              </TabsTrigger>
            </TabsList>

            {/* Staff Management Tab */}
            <TabsContent value="staff" className="mt-4">
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle>Staff Management</CardTitle>
                      <CardDescription>Manage doctors, nurses, and staff accounts</CardDescription>
                    </div>
                    <div className="flex gap-2">
                      <div className="relative w-64">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                          placeholder="Search staff..."
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          className="pl-10"
                        />
                      </div>
                      <Dialog open={isAddUserDialogOpen} onOpenChange={setIsAddUserDialogOpen}>
                        <DialogTrigger asChild>
                          <Button>
                            <UserPlus className="h-4 w-4 mr-2" />
                            Add Staff
                          </Button>
                        </DialogTrigger>
                        <DialogContent>
                          <DialogHeader>
                            <DialogTitle>Add New Staff Member</DialogTitle>
                          </DialogHeader>
                          <form onSubmit={handleAddUser} className="space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                              <div className="space-y-2">
                                <Label htmlFor="name">Full Name</Label>
                                <Input id="name" name="name" placeholder="John Doe" required />
                              </div>
                              <div className="space-y-2">
                                <Label htmlFor="username">Username</Label>
                                <Input
                                  id="username"
                                  name="username"
                                  placeholder="johndoe"
                                  required
                                />
                              </div>
                            </div>
                            <div className="space-y-2">
                              <Label htmlFor="password">Password</Label>
                              <Input
                                id="password"
                                name="password"
                                type="password"
                                placeholder="Minimum 6 characters"
                                required
                                minLength={6}
                              />
                              <p className="text-xs text-muted-foreground">
                                Must be at least 6 characters long
                              </p>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                              <div className="space-y-2">
                                <Label htmlFor="role">Role</Label>
                                <Select value={newUserRole} onValueChange={setNewUserRole}>
                                  <SelectTrigger>
                                    <SelectValue placeholder="Select role" />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="nurse">Nurse</SelectItem>
                                    <SelectItem value="doctor">Doctor</SelectItem>
                                    <SelectItem value="admin">Admin</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>
                              <div className="space-y-2">
                                <Label htmlFor="department">Department</Label>
                                <Input id="department" name="department" placeholder="Cardiology" />
                              </div>
                            </div>
                            <div className="space-y-2">
                              <Label htmlFor="specialization">Specialization</Label>
                              <Input
                                id="specialization"
                                name="specialization"
                                placeholder="e.g., Critical Care"
                              />
                            </div>
                            <Button
                              type="submit"
                              className="w-full"
                              disabled={addUserMutation.isPending}
                            >
                              {addUserMutation.isPending ? "Adding..." : "Add Staff Member"}
                            </Button>
                          </form>
                        </DialogContent>
                      </Dialog>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  {usersLoading ? (
                    <div className="space-y-4">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Skeleton key={i} className="h-16 w-full" />
                      ))}
                    </div>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Name</TableHead>
                          <TableHead>Username</TableHead>
                          <TableHead>Role</TableHead>
                          <TableHead>Department</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead>Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredUsers.map((u) => (
                          <TableRow key={u.id}>
                            <TableCell className="font-medium">{u.name}</TableCell>
                            <TableCell>{u.username}</TableCell>
                            <TableCell>
                              <Badge
                                variant={
                                  u.role === "admin"
                                    ? "default"
                                    : u.role === "doctor"
                                      ? "secondary"
                                      : "outline"
                                }
                              >
                                {u.role}
                              </Badge>
                            </TableCell>
                            <TableCell>{u.department || "-"}</TableCell>
                            <TableCell>
                              <Badge variant={u.onDuty ? "default" : "secondary"}>
                                {u.onDuty ? "On Duty" : "Off Duty"}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <div className="flex gap-2">
                                <Button size="sm" variant="outline">
                                  <Edit className="h-4 w-4" />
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

            {/* Patient Management Tab */}
            <TabsContent value="patients" className="mt-4">
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle>Patient Records</CardTitle>
                      <CardDescription>Manage patient records and information</CardDescription>
                    </div>
                    <div className="flex gap-2">
                      <div className="relative w-64">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                          placeholder="Search patients..."
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          className="pl-10"
                        />
                      </div>
                      <Dialog
                        open={isAddPatientDialogOpen}
                        onOpenChange={setIsAddPatientDialogOpen}
                      >
                        <DialogTrigger asChild>
                          <Button>
                            <Plus className="h-4 w-4 mr-2" />
                            Add Patient
                          </Button>
                        </DialogTrigger>
                        <DialogContent>
                          <DialogHeader>
                            <DialogTitle>Add New Patient</DialogTitle>
                          </DialogHeader>
                          <form onSubmit={handleAddPatient} className="space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                              <div className="space-y-2">
                                <Label htmlFor="patientName">Full Name</Label>
                                <Input
                                  id="patientName"
                                  name="name"
                                  placeholder="Patient Name"
                                  required
                                />
                              </div>
                              <div className="space-y-2">
                                <Label htmlFor="age">Age</Label>
                                <Input
                                  id="age"
                                  name="age"
                                  type="number"
                                  placeholder="45"
                                  required
                                />
                              </div>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                              <div className="space-y-2">
                                <Label htmlFor="gender">Gender</Label>
                                <Select name="gender" defaultValue="male">
                                  <SelectTrigger>
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="male">Male</SelectItem>
                                    <SelectItem value="female">Female</SelectItem>
                                    <SelectItem value="other">Other</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>
                              <div className="space-y-2">
                                <Label htmlFor="roomNumber">Room Number</Label>
                                <Input
                                  id="roomNumber"
                                  name="roomNumber"
                                  placeholder="101A"
                                  required
                                />
                              </div>
                            </div>
                            <div className="space-y-2">
                              <Label htmlFor="ward">Ward</Label>
                              <Select name="ward" defaultValue="General">
                                <SelectTrigger>
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="General">General</SelectItem>
                                  <SelectItem value="ICU">ICU</SelectItem>
                                  <SelectItem value="Cardiology">Cardiology</SelectItem>
                                  <SelectItem value="Neurology">Neurology</SelectItem>
                                  <SelectItem value="Pediatrics">Pediatrics</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                            <div className="space-y-2">
                              <Label htmlFor="diagnosis">Diagnosis</Label>
                              <Input
                                id="diagnosis"
                                name="diagnosis"
                                placeholder="Primary diagnosis"
                                required
                              />
                            </div>
                            <Button
                              type="submit"
                              className="w-full"
                              disabled={addPatientMutation.isPending}
                            >
                              {addPatientMutation.isPending ? "Adding..." : "Add Patient"}
                            </Button>
                          </form>
                        </DialogContent>
                      </Dialog>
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
                          <TableHead>Ward</TableHead>
                          <TableHead>Risk Level</TableHead>
                          <TableHead>Admitted</TableHead>
                          <TableHead>Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredPatients.map((patient) => (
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
                            <TableCell>{patient.ward}</TableCell>
                            <TableCell>
                              <Badge
                                variant={
                                  patient.riskLevel === "critical"
                                    ? "destructive"
                                    : patient.riskLevel === "high"
                                      ? "default"
                                      : "secondary"
                                }
                              >
                                {patient.riskLevel}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              {format(new Date(patient.admissionDate), "MMM d, yyyy")}
                            </TableCell>
                            <TableCell>
                              <div className="flex gap-2">
                                <Link href={`/patient/${patient.id}`}>
                                  <Button size="sm" variant="outline">
                                    <Eye className="h-4 w-4" />
                                  </Button>
                                </Link>
                                <Button size="sm" variant="outline">
                                  <Edit className="h-4 w-4" />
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

            {/* Assignments Tab */}
            <TabsContent value="assignments" className="mt-4">
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle>Patient Assignments</CardTitle>
                      <CardDescription>Assign patients to doctors and nurses</CardDescription>
                    </div>
                    <Dialog open={isAssignDialogOpen} onOpenChange={setIsAssignDialogOpen}>
                      <DialogTrigger asChild>
                        <Button>
                          <UserCheck className="h-4 w-4 mr-2" />
                          New Assignment
                        </Button>
                      </DialogTrigger>
                      <DialogContent>
                        <DialogHeader>
                          <DialogTitle>Assign Patient</DialogTitle>
                        </DialogHeader>
                        <form onSubmit={handleAssignPatient} className="space-y-4">
                          <div className="space-y-2">
                            <Label>Select Patient</Label>
                            <Select name="patientId">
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
                            <Label>Assign To</Label>
                            <Select name="userId">
                              <SelectTrigger>
                                <SelectValue placeholder="Choose a staff member" />
                              </SelectTrigger>
                              <SelectContent>
                                {users
                                  ?.filter((u) => u.role === "doctor" || u.role === "nurse")
                                  .map((u) => (
                                    <SelectItem key={u.id} value={String(u.id)}>
                                      {u.name} ({u.role})
                                    </SelectItem>
                                  ))}
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="space-y-2">
                            <Label>Assignment Type</Label>
                            <Select name="assignmentRole" defaultValue="primary">
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="primary">Primary</SelectItem>
                                <SelectItem value="secondary">Secondary</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <Button
                            type="submit"
                            className="w-full"
                            disabled={assignPatientMutation.isPending}
                          >
                            {assignPatientMutation.isPending ? "Assigning..." : "Create Assignment"}
                          </Button>
                        </form>
                      </DialogContent>
                    </Dialog>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {patients?.map((patient) => (
                      <div
                        key={patient.id}
                        className="flex items-center justify-between p-4 border rounded-lg"
                      >
                        <div className="flex items-center gap-4">
                          <div>
                            <p className="font-medium">{patient.name}</p>
                            <p className="text-sm text-muted-foreground">
                              Room {patient.roomNumber} • {patient.ward}
                            </p>
                          </div>
                          <Badge
                            variant={patient.riskLevel === "critical" ? "destructive" : "secondary"}
                          >
                            {patient.riskLevel}
                          </Badge>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant="outline">
                            <Users className="h-3 w-3 mr-1" />
                            Not Assigned
                          </Badge>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setSelectedPatientId(patient.id);
                              setIsAssignDialogOpen(true);
                            }}
                          >
                            <UserCheck className="h-4 w-4 mr-1" />
                            Assign
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Settings Tab */}
            <TabsContent value="settings" className="mt-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Building2 className="h-5 w-5" />
                      Hospital Settings
                    </CardTitle>
                    <CardDescription>Configure hospital-wide settings</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-2">
                      <Label>Hospital Name</Label>
                      <Input defaultValue="City General Hospital" />
                    </div>
                    <div className="space-y-2">
                      <Label>Address</Label>
                      <Input defaultValue="123 Medical Center Drive" />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Phone</Label>
                        <Input defaultValue="+1 (555) 123-4567" />
                      </div>
                      <div className="space-y-2">
                        <Label>Emergency Line</Label>
                        <Input defaultValue="+1 (555) 911-0000" />
                      </div>
                    </div>
                    <Button className="w-full">Save Settings</Button>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <AlertTriangle className="h-5 w-5" />
                      Alert Thresholds
                    </CardTitle>
                    <CardDescription>Configure vital sign alert thresholds</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Heart Rate Min</Label>
                        <Input type="number" defaultValue="60" />
                      </div>
                      <div className="space-y-2">
                        <Label>Heart Rate Max</Label>
                        <Input type="number" defaultValue="100" />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>SpO2 Min (%)</Label>
                        <Input type="number" defaultValue="95" />
                      </div>
                      <div className="space-y-2">
                        <Label>Temp Max (°C)</Label>
                        <Input type="number" step="0.1" defaultValue="37.5" />
                      </div>
                    </div>
                    <Button className="w-full">Update Thresholds</Button>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Database className="h-5 w-5" />
                      Data Management
                    </CardTitle>
                    <CardDescription>Manage system data and backups</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex items-center justify-between p-3 border rounded-lg">
                      <div>
                        <p className="font-medium">Export Data</p>
                        <p className="text-sm text-muted-foreground">
                          Download all patient and staff data
                        </p>
                      </div>
                      <Button variant="outline">Export</Button>
                    </div>
                    <div className="flex items-center justify-between p-3 border rounded-lg">
                      <div>
                        <p className="font-medium">Backup Database</p>
                        <p className="text-sm text-muted-foreground">Create a system backup</p>
                      </div>
                      <Button variant="outline">Backup</Button>
                    </div>
                    <div className="flex items-center justify-between p-3 border rounded-lg">
                      <div>
                        <p className="font-medium">Clear Old Logs</p>
                        <p className="text-sm text-muted-foreground">
                          Remove logs older than 90 days
                        </p>
                      </div>
                      <Button variant="outline">Clear</Button>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Settings className="h-5 w-5" />
                      System Configuration
                    </CardTitle>
                    <CardDescription>Advanced system settings</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium">Auto-refresh Dashboard</p>
                        <p className="text-sm text-muted-foreground">Update data every 5 seconds</p>
                      </div>
                      <Badge variant="default">Enabled</Badge>
                    </div>
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium">Risk Score Algorithm</p>
                        <p className="text-sm text-muted-foreground">AI-based prediction model</p>
                      </div>
                      <Badge variant="default">Active</Badge>
                    </div>
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium">Notification System</p>
                        <p className="text-sm text-muted-foreground">
                          Push notifications for alerts
                        </p>
                      </div>
                      <Badge variant="default">Enabled</Badge>
                    </div>
                    <Link href="/settings">
                      <Button className="w-full" variant="outline">
                        Advanced Settings
                      </Button>
                    </Link>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            {/* Analytics Tab */}
            <TabsContent value="analytics" className="mt-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Card className="md:col-span-2">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <BarChart3 className="h-5 w-5" />
                      System Analytics
                    </CardTitle>
                    <CardDescription>Overview of system usage and statistics</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      <div className="p-4 bg-blue-50 dark:bg-blue-950 rounded-lg text-center">
                        <TrendingUp className="h-8 w-8 text-blue-500 mx-auto mb-2" />
                        <p className="text-2xl font-bold">{stats.totalPatients}</p>
                        <p className="text-sm text-muted-foreground">Total Patients</p>
                      </div>
                      <div className="p-4 bg-green-50 dark:bg-green-950 rounded-lg text-center">
                        <CheckCircle className="h-8 w-8 text-green-500 mx-auto mb-2" />
                        <p className="text-2xl font-bold">
                          {patients?.filter((p) => p.riskLevel === "low").length || 0}
                        </p>
                        <p className="text-sm text-muted-foreground">Stable Patients</p>
                      </div>
                      <div className="p-4 bg-amber-50 dark:bg-amber-950 rounded-lg text-center">
                        <Clock className="h-8 w-8 text-amber-500 mx-auto mb-2" />
                        <p className="text-2xl font-bold">{stats.activeAlerts}</p>
                        <p className="text-sm text-muted-foreground">Active Alerts</p>
                      </div>
                      <div className="p-4 bg-purple-50 dark:bg-purple-950 rounded-lg text-center">
                        <Users className="h-8 w-8 text-purple-500 mx-auto mb-2" />
                        <p className="text-2xl font-bold">{stats.doctorCount + stats.nurseCount}</p>
                        <p className="text-sm text-muted-foreground">Active Staff</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Patient Distribution by Risk</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="w-3 h-3 bg-red-500 rounded-full" />
                          <span>Critical</span>
                        </div>
                        <span className="font-bold">
                          {patients?.filter((p) => p.riskLevel === "critical").length || 0}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="w-3 h-3 bg-orange-500 rounded-full" />
                          <span>High Risk</span>
                        </div>
                        <span className="font-bold">
                          {patients?.filter((p) => p.riskLevel === "high").length || 0}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="w-3 h-3 bg-yellow-500 rounded-full" />
                          <span>Medium Risk</span>
                        </div>
                        <span className="font-bold">
                          {patients?.filter((p) => p.riskLevel === "medium").length || 0}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="w-3 h-3 bg-green-500 rounded-full" />
                          <span>Low Risk</span>
                        </div>
                        <span className="font-bold">
                          {patients?.filter((p) => p.riskLevel === "low").length || 0}
                        </span>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Staff Distribution</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="w-3 h-3 bg-blue-500 rounded-full" />
                          <span>Doctors</span>
                        </div>
                        <span className="font-bold">{stats.doctorCount}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="w-3 h-3 bg-green-500 rounded-full" />
                          <span>Nurses</span>
                        </div>
                        <span className="font-bold">{stats.nurseCount}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="w-3 h-3 bg-purple-500 rounded-full" />
                          <span>Administrators</span>
                        </div>
                        <span className="font-bold">{stats.adminCount}</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="md:col-span-2">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <FileText className="h-5 w-5" />
                      System Logs
                    </CardTitle>
                    <CardDescription>Recent system activity and audit logs</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
                        <div className="flex items-center gap-3">
                          <CheckCircle className="h-4 w-4 text-green-500" />
                          <div>
                            <p className="text-sm font-medium">System started successfully</p>
                            <p className="text-xs text-muted-foreground">Today at 00:00</p>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
                        <div className="flex items-center gap-3">
                          <Users className="h-4 w-4 text-blue-500" />
                          <div>
                            <p className="text-sm font-medium">New staff member registered</p>
                            <p className="text-xs text-muted-foreground">Today at 08:30</p>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
                        <div className="flex items-center gap-3">
                          <AlertTriangle className="h-4 w-4 text-amber-500" />
                          <div>
                            <p className="text-sm font-medium">Critical alert generated</p>
                            <p className="text-xs text-muted-foreground">Today at 10:15</p>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
                        <div className="flex items-center gap-3">
                          <Database className="h-4 w-4 text-purple-500" />
                          <div>
                            <p className="text-sm font-medium">Database backup completed</p>
                            <p className="text-xs text-muted-foreground">Yesterday at 23:00</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>
          </Tabs>
        </main>
      </div>
      );
    </RoleGuard>
  );
}
