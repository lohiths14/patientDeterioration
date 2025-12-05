import { ReactNode } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Shield,
  ShieldAlert,
  ShieldX,
  ArrowLeft,
  Home,
  LogIn,
  Loader2,
  Lock,
  UserX,
  Stethoscope,
  UserCog,
} from "lucide-react";
import { cn } from "@/lib/utils";

export type UserRole = "admin" | "doctor" | "nurse";

interface RoleGuardProps {
  children: ReactNode;
  allowedRoles: UserRole[];
  fallbackPath?: string;
  showAccessDenied?: boolean;
  loadingComponent?: ReactNode;
  unauthorizedComponent?: ReactNode;
  accessDeniedComponent?: ReactNode;
}

const roleConfig: Record<UserRole, { label: string; icon: typeof Shield; color: string }> = {
  admin: {
    label: "Administrator",
    icon: Shield,
    color: "text-purple-600 bg-purple-100 dark:bg-purple-900/30",
  },
  doctor: {
    label: "Doctor",
    icon: Stethoscope,
    color: "text-blue-600 bg-blue-100 dark:bg-blue-900/30",
  },
  nurse: {
    label: "Nurse",
    icon: UserCog,
    color: "text-green-600 bg-green-100 dark:bg-green-900/30",
  },
};

// Default loading component
function DefaultLoading() {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center">
      <Loader2 className="h-12 w-12 animate-spin text-primary mb-4" />
      <p className="text-muted-foreground">Verifying access...</p>
    </div>
  );
}

// Default unauthorized (not logged in) component
function DefaultUnauthorized() {
  const [, setLocation] = useLocation();

  return (
    <div className="min-h-[60vh] flex items-center justify-center p-6">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto rounded-full bg-amber-100 dark:bg-amber-900/30 p-4 mb-2">
            <Lock className="h-10 w-10 text-amber-600" />
          </div>
          <CardTitle className="text-2xl">Authentication Required</CardTitle>
          <CardDescription>
            Please sign in to access this page
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <Button onClick={() => setLocation("/login")} className="w-full">
            <LogIn className="h-4 w-4 mr-2" />
            Sign In
          </Button>
          <Button
            variant="outline"
            onClick={() => setLocation("/")}
            className="w-full"
          >
            <Home className="h-4 w-4 mr-2" />
            Go to Home
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

// Default access denied component
function DefaultAccessDenied({
  allowedRoles,
  currentRole,
}: {
  allowedRoles: UserRole[];
  currentRole?: string;
}) {
  const [, setLocation] = useLocation();

  const getRoleDashboard = (role?: string) => {
    switch (role) {
      case "admin":
        return "/admin";
      case "doctor":
        return "/doctor";
      case "nurse":
        return "/nurse";
      default:
        return "/";
    }
  };

  return (
    <div className="min-h-[60vh] flex items-center justify-center p-6">
      <Card className="w-full max-w-lg">
        <CardHeader className="text-center">
          <div className="mx-auto rounded-full bg-destructive/10 p-4 mb-2">
            <ShieldX className="h-10 w-10 text-destructive" />
          </div>
          <CardTitle className="text-2xl">Access Denied</CardTitle>
          <CardDescription>
            You don't have permission to access this page
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Current Role */}
          {currentRole && (
            <div className="flex items-center justify-center gap-2 text-sm">
              <span className="text-muted-foreground">Your role:</span>
              <Badge
                variant="outline"
                className={cn(
                  "flex items-center gap-1.5",
                  roleConfig[currentRole as UserRole]?.color
                )}
              >
                {(() => {
                  const Icon = roleConfig[currentRole as UserRole]?.icon || UserX;
                  return <Icon className="h-3.5 w-3.5" />;
                })()}
                {roleConfig[currentRole as UserRole]?.label || currentRole}
              </Badge>
            </div>
          )}

          {/* Required Roles */}
          <div className="rounded-lg border bg-muted/50 p-4">
            <p className="text-sm font-medium text-center mb-3">
              This page requires one of the following roles:
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {allowedRoles.map((role) => {
                const config = roleConfig[role];
                const Icon = config.icon;
                return (
                  <Badge
                    key={role}
                    variant="secondary"
                    className={cn("flex items-center gap-1.5", config.color)}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {config.label}
                  </Badge>
                );
              })}
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <Button
              variant="outline"
              onClick={() => window.history.back()}
              className="flex-1"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Go Back
            </Button>
            <Button
              onClick={() => setLocation(getRoleDashboard(currentRole))}
              className="flex-1"
            >
              <Home className="h-4 w-4 mr-2" />
              My Dashboard
            </Button>
          </div>

          {/* Contact Admin */}
          <p className="text-xs text-center text-muted-foreground pt-2">
            If you believe you should have access, please contact your administrator.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

/**
 * RoleGuard Component
 * Protects routes based on user roles
 *
 * @example
 * <RoleGuard allowedRoles={["admin"]}>
 *   <AdminDashboard />
 * </RoleGuard>
 *
 * @example
 * <RoleGuard allowedRoles={["doctor", "admin"]} fallbackPath="/dashboard">
 *   <DoctorFeature />
 * </RoleGuard>
 */
export function RoleGuard({
  children,
  allowedRoles,
  fallbackPath,
  showAccessDenied = true,
  loadingComponent,
  unauthorizedComponent,
  accessDeniedComponent,
}: RoleGuardProps) {
  const { user, isLoading } = useAuth();
  const [, setLocation] = useLocation();

  // Show loading state
  if (isLoading) {
    return <>{loadingComponent || <DefaultLoading />}</>;
  }

  // User not logged in
  if (!user) {
    if (fallbackPath) {
      setLocation(fallbackPath);
      return null;
    }
    return <>{unauthorizedComponent || <DefaultUnauthorized />}</>;
  }

  // Check if user has required role
  const hasAccess = allowedRoles.includes(user.role as UserRole);

  if (!hasAccess) {
    // Redirect if fallback path is provided
    if (fallbackPath) {
      setLocation(fallbackPath);
      return null;
    }

    // Show access denied page
    if (showAccessDenied) {
      return (
        <>
          {accessDeniedComponent || (
            <DefaultAccessDenied
              allowedRoles={allowedRoles}
              currentRole={user.role}
            />
          )}
        </>
      );
    }

    return null;
  }

  // User has access, render children
  return <>{children}</>;
}

/**
 * Higher-order component version of RoleGuard
 */
export function withRoleGuard<P extends object>(
  Component: React.ComponentType<P>,
  allowedRoles: UserRole[],
  options?: Omit<RoleGuardProps, "children" | "allowedRoles">
) {
  return function GuardedComponent(props: P) {
    return (
      <RoleGuard allowedRoles={allowedRoles} {...options}>
        <Component {...props} />
      </RoleGuard>
    );
  };
}

/**
 * Hook to check if current user has specific role(s)
 */
export function useHasRole(roles: UserRole | UserRole[]): boolean {
  const { user } = useAuth();
  const roleArray = Array.isArray(roles) ? roles : [roles];
  return user ? roleArray.includes(user.role as UserRole) : false;
}

/**
 * Hook to get current user's role info
 */
export function useRoleInfo() {
  const { user } = useAuth();
  const role = user?.role as UserRole;

  if (!role || !roleConfig[role]) {
    return null;
  }

  return {
    role,
    ...roleConfig[role],
  };
}

/**
 * Component to conditionally render based on role
 */
export function RoleConditional({
  roles,
  children,
  fallback = null,
}: {
  roles: UserRole | UserRole[];
  children: ReactNode;
  fallback?: ReactNode;
}) {
  const hasRole = useHasRole(roles);
  return hasRole ? <>{children}</> : <>{fallback}</>;
}

/**
 * Admin-only wrapper
 */
export function AdminOnly({
  children,
  fallback,
}: {
  children: ReactNode;
  fallback?: ReactNode;
}) {
  return (
    <RoleConditional roles="admin" fallback={fallback}>
      {children}
    </RoleConditional>
  );
}

/**
 * Doctor-only wrapper (includes admin)
 */
export function DoctorOnly({
  children,
  fallback,
}: {
  children: ReactNode;
  fallback?: ReactNode;
}) {
  return (
    <RoleConditional roles={["doctor", "admin"]} fallback={fallback}>
      {children}
    </RoleConditional>
  );
}

/**
 * Nurse-only wrapper (includes admin)
 */
export function NurseOnly({
  children,
  fallback,
}: {
  children: ReactNode;
  fallback?: ReactNode;
}) {
  return (
    <RoleConditional roles={["nurse", "admin"]} fallback={fallback}>
      {children}
    </RoleConditional>
  );
}

/**
 * Medical staff wrapper (doctor or nurse, includes admin)
 */
export function MedicalStaffOnly({
  children,
  fallback,
}: {
  children: ReactNode;
  fallback?: ReactNode;
}) {
  return (
    <RoleConditional roles={["doctor", "nurse", "admin"]} fallback={fallback}>
      {children}
    </RoleConditional>
  );
}

export default RoleGuard;
