import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  ArrowLeft,
  Home,
  Shield,
  Stethoscope,
  UserCog,
  User,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";

interface PageHeaderProps {
  title: string;
  description?: string;
  backUrl?: string;
  backLabel?: string;
  showBackButton?: boolean;
  showHomeButton?: boolean;
  showRoleBadge?: boolean;
  actions?: React.ReactNode;
  breadcrumbs?: Array<{ label: string; href?: string }>;
  className?: string;
}

const roleConfig = {
  admin: {
    label: "Administrator",
    icon: Shield,
    color: "bg-purple-500/10 text-purple-600 border-purple-500/20",
  },
  doctor: {
    label: "Doctor",
    icon: Stethoscope,
    color: "bg-blue-500/10 text-blue-600 border-blue-500/20",
  },
  nurse: {
    label: "Nurse",
    icon: UserCog,
    color: "bg-green-500/10 text-green-600 border-green-500/20",
  },
} as const;

export function PageHeader({
  title,
  description,
  backUrl,
  backLabel = "Back",
  showBackButton = true,
  showHomeButton = false,
  showRoleBadge = true,
  actions,
  breadcrumbs,
  className,
}: PageHeaderProps) {
  const [location, setLocation] = useLocation();
  const { user } = useAuth();

  const handleBack = () => {
    if (backUrl) {
      setLocation(backUrl);
    } else {
      window.history.back();
    }
  };

  const handleHome = () => {
    // Navigate to role-specific dashboard
    if (user) {
      switch (user.role) {
        case "admin":
          setLocation("/admin");
          break;
        case "doctor":
          setLocation("/doctor");
          break;
        case "nurse":
          setLocation("/nurse");
          break;
        default:
          setLocation("/dashboard");
      }
    } else {
      setLocation("/");
    }
  };

  const role = user?.role as keyof typeof roleConfig;
  const roleInfo = role ? roleConfig[role] : null;
  const RoleIcon = roleInfo?.icon || User;

  return (
    <div className={cn("mb-6", className)}>
      {/* Breadcrumbs */}
      {breadcrumbs && breadcrumbs.length > 0 && (
        <nav className="flex items-center space-x-2 text-sm text-muted-foreground mb-3">
          <Button
            variant="ghost"
            size="sm"
            className="h-auto p-0 hover:bg-transparent hover:text-foreground"
            onClick={handleHome}
          >
            <Home className="h-4 w-4" />
          </Button>
          {breadcrumbs.map((crumb, index) => (
            <div key={index} className="flex items-center space-x-2">
              <span>/</span>
              {crumb.href ? (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-auto p-0 hover:bg-transparent hover:text-foreground"
                  onClick={() => setLocation(crumb.href!)}
                >
                  {crumb.label}
                </Button>
              ) : (
                <span className="text-foreground">{crumb.label}</span>
              )}
            </div>
          ))}
        </nav>
      )}

      {/* Main Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-4">
          {/* Back Button */}
          {showBackButton && (
            <Button
              variant="outline"
              size="icon"
              onClick={handleBack}
              className="shrink-0"
              title={backLabel}
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
          )}

          {/* Home Button */}
          {showHomeButton && !showBackButton && (
            <Button
              variant="outline"
              size="icon"
              onClick={handleHome}
              className="shrink-0"
              title="Go to Dashboard"
            >
              <Home className="h-4 w-4" />
            </Button>
          )}

          {/* Title Section */}
          <div className="min-w-0">
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-2xl font-bold tracking-tight truncate">
                {title}
              </h1>

              {/* Role Badge */}
              {showRoleBadge && roleInfo && (
                <Badge
                  variant="outline"
                  className={cn(
                    "shrink-0 flex items-center gap-1.5 font-medium",
                    roleInfo.color
                  )}
                >
                  <RoleIcon className="h-3.5 w-3.5" />
                  {roleInfo.label}
                </Badge>
              )}
            </div>

            {/* Description */}
            {description && (
              <p className="text-sm text-muted-foreground mt-1 truncate">
                {description}
              </p>
            )}
          </div>
        </div>

        {/* Actions */}
        {actions && (
          <div className="flex items-center gap-2 shrink-0">{actions}</div>
        )}
      </div>

      <Separator className="mt-4" />
    </div>
  );
}

// Sub-component for quick navigation buttons
interface QuickNavProps {
  items: Array<{
    label: string;
    href: string;
    icon?: React.ComponentType<{ className?: string }>;
    badge?: string | number;
    variant?: "default" | "outline" | "secondary" | "ghost";
  }>;
}

export function QuickNav({ items }: QuickNavProps) {
  const [, setLocation] = useLocation();

  return (
    <div className="flex items-center gap-2 flex-wrap">
      {items.map((item, index) => {
        const Icon = item.icon;
        return (
          <Button
            key={index}
            variant={item.variant || "outline"}
            size="sm"
            onClick={() => setLocation(item.href)}
            className="gap-2"
          >
            {Icon && <Icon className="h-4 w-4" />}
            {item.label}
            {item.badge !== undefined && (
              <Badge variant="secondary" className="ml-1">
                {item.badge}
              </Badge>
            )}
          </Button>
        );
      })}
    </div>
  );
}

// Role-specific access denied component
export function AccessDenied({
  requiredRole,
  currentRole,
}: {
  requiredRole: string | string[];
  currentRole?: string;
}) {
  const [, setLocation] = useLocation();
  const roles = Array.isArray(requiredRole) ? requiredRole : [requiredRole];

  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center text-center p-6">
      <div className="rounded-full bg-destructive/10 p-4 mb-4">
        <Shield className="h-12 w-12 text-destructive" />
      </div>
      <h2 className="text-2xl font-bold mb-2">Access Denied</h2>
      <p className="text-muted-foreground mb-4 max-w-md">
        This page is restricted to {roles.join(" or ")} users only.
        {currentRole && (
          <span className="block mt-1">
            Your current role is:{" "}
            <Badge variant="outline" className="ml-1">
              {currentRole}
            </Badge>
          </span>
        )}
      </p>
      <div className="flex gap-3">
        <Button variant="outline" onClick={() => window.history.back()}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Go Back
        </Button>
        <Button onClick={() => setLocation("/")}>
          <Home className="h-4 w-4 mr-2" />
          Go to Dashboard
        </Button>
      </div>
    </div>
  );
}

// Loading state for page
export function PageLoading({ message = "Loading..." }: { message?: string }) {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center">
      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mb-4" />
      <p className="text-muted-foreground">{message}</p>
    </div>
  );
}

export default PageHeader;
