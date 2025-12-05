import { Switch, Route, Redirect } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/lib/theme-provider";
import { ErrorBoundary } from "@/components/error-boundary";
import { AuthProvider, useAuth } from "@/lib/auth";
import Dashboard from "@/pages/dashboard";
import PatientDetail from "@/pages/patient-detail";
import CommandCenter from "@/pages/command-center";
import Emergency from "@/pages/emergency";
import Login from "@/pages/login";
import Register from "@/pages/register";
import AddPatient from "@/pages/add-patient";
import Settings from "@/pages/settings";
import NotFound from "@/pages/not-found";
import DeviceManagement from "@/pages/device-management";
import StaffManagement from "@/pages/staff-management";
import NurseDashboard from "@/pages/nurse/NurseDashboard";
import DoctorDashboard from "@/pages/doctor/DoctorDashboard";
import AdminDashboard from "@/pages/admin/AdminDashboard";
import { VoiceCommandManager } from "@/components/voice-command-manager";
import { EmergencyAlertSystem } from "@/components/emergency-alert-system";

function ProtectedRoute({ component: Component }: { component: () => JSX.Element }) {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-lg">Loading...</div>
      </div>
    );
  }

  if (!user) {
    return <Redirect to="/login" />;
  }

  return <Component />;
}

function RoleBasedRoute({
  component: Component,
  allowedRoles,
  fallbackPath = "/",
}: {
  component: () => JSX.Element;
  allowedRoles: string[];
  fallbackPath?: string;
}) {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-lg">Loading...</div>
      </div>
    );
  }

  if (!user) {
    return <Redirect to="/login" />;
  }

  if (!allowedRoles.includes(user.role)) {
    return <Redirect to={fallbackPath} />;
  }

  return <Component />;
}

function RoleDashboardRedirect() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-lg">Loading...</div>
      </div>
    );
  }

  if (!user) {
    return <Redirect to="/login" />;
  }

  // Redirect to role-specific dashboard
  switch (user.role) {
    case "nurse":
      return <Redirect to="/nurse" />;
    case "doctor":
      return <Redirect to="/doctor" />;
    case "admin":
      return <Redirect to="/admin" />;
    default:
      return <Dashboard />;
  }
}

function Router() {
  return (
    <Switch>
      {/* Public Routes */}
      <Route path="/login" component={Login} />
      <Route path="/register" component={Register} />

      {/* Role-Based Dashboard Routes */}
      <Route path="/nurse">
        {() => <RoleBasedRoute component={NurseDashboard} allowedRoles={["nurse", "admin"]} />}
      </Route>
      <Route path="/doctor">
        {() => <RoleBasedRoute component={DoctorDashboard} allowedRoles={["doctor", "admin"]} />}
      </Route>
      <Route path="/admin">
        {() => <RoleBasedRoute component={AdminDashboard} allowedRoles={["admin"]} />}
      </Route>

      {/* Common Protected Routes */}
      <Route path="/add-patient">{() => <ProtectedRoute component={AddPatient} />}</Route>
      <Route path="/patient/:id">{() => <ProtectedRoute component={PatientDetail} />}</Route>
      <Route path="/command-center">{() => <ProtectedRoute component={CommandCenter} />}</Route>
      <Route path="/emergency">{() => <ProtectedRoute component={Emergency} />}</Route>
      <Route path="/settings">{() => <ProtectedRoute component={Settings} />}</Route>
      <Route path="/devices">{() => <ProtectedRoute component={DeviceManagement} />}</Route>
      <Route path="/staff">
        {() => <RoleBasedRoute component={StaffManagement} allowedRoles={["admin"]} />}
      </Route>

      {/* Default Dashboard - redirects based on role */}
      <Route path="/dashboard">{() => <ProtectedRoute component={Dashboard} />}</Route>

      {/* Home Route - Role-based redirect */}
      <Route path="/">{() => <RoleDashboardRedirect />}</Route>

      {/* 404 */}
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <TooltipProvider>
              <Toaster />
              <EmergencyAlertSystem />
              <Router />
            </TooltipProvider>
          </AuthProvider>
        </QueryClientProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
