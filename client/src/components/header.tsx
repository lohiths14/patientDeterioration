import {
  Activity,
  RefreshCw,
  User,
  LogOut,
  UserPlus,
  Menu,
  Cpu,
  Users,
  MessageSquare,
  Settings,
  Home,
  Stethoscope,
  ClipboardList,
  Shield,
  Pill,
  FileText,
  Bell,
  BarChart3,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link, useLocation } from "wouter";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuGroup,
} from "@/components/ui/dropdown-menu";
import { ThemeToggle } from "./theme-toggle";
import { DemoButton } from "./demo-mode";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";
import { useTranslation } from "react-i18next";
import { Notifications } from "@/components/notifications";
import { Badge } from "@/components/ui/badge";

interface HeaderProps {
  alertCount?: number;
  onRefresh?: () => void;
  isRefreshing?: boolean;
}

export function Header({ alertCount = 0, onRefresh, isRefreshing = false }: HeaderProps) {
  const { user, logout } = useAuth();
  const { t } = useTranslation();
  const [location] = useLocation();

  // Get dashboard link based on user role
  const getDashboardLink = () => {
    if (!user) return "/";
    switch (user.role) {
      case "nurse":
        return "/nurse";
      case "doctor":
        return "/doctor";
      case "admin":
        return "/admin";
      default:
        return "/dashboard";
    }
  };

  // Get role-specific menu items
  const getRoleMenuItems = () => {
    if (!user) return null;

    switch (user.role) {
      case "nurse":
        return (
          <DropdownMenuGroup>
            <DropdownMenuLabel className="text-xs text-muted-foreground">
              Nurse Actions
            </DropdownMenuLabel>
            <Link href="/nurse">
              <DropdownMenuItem className="cursor-pointer">
                <Home className="mr-2 h-4 w-4" />
                Nurse Dashboard
              </DropdownMenuItem>
            </Link>
            <Link href="/add-patient">
              <DropdownMenuItem className="cursor-pointer">
                <UserPlus className="mr-2 h-4 w-4" />
                Add Patient Vitals
              </DropdownMenuItem>
            </Link>
            <Link href="/nurse">
              <DropdownMenuItem className="cursor-pointer">
                <Pill className="mr-2 h-4 w-4" />
                Medication Tracking
              </DropdownMenuItem>
            </Link>
            <Link href="/nurse">
              <DropdownMenuItem className="cursor-pointer">
                <FileText className="mr-2 h-4 w-4" />
                Daily Reports
              </DropdownMenuItem>
            </Link>
            <Link href="/nurse">
              <DropdownMenuItem className="cursor-pointer">
                <Bell className="mr-2 h-4 w-4" />
                Patient Alerts
              </DropdownMenuItem>
            </Link>
          </DropdownMenuGroup>
        );

      case "doctor":
        return (
          <DropdownMenuGroup>
            <DropdownMenuLabel className="text-xs text-muted-foreground">
              Doctor Actions
            </DropdownMenuLabel>
            <Link href="/doctor">
              <DropdownMenuItem className="cursor-pointer">
                <Home className="mr-2 h-4 w-4" />
                Doctor Dashboard
              </DropdownMenuItem>
            </Link>
            <Link href="/doctor">
              <DropdownMenuItem className="cursor-pointer">
                <ClipboardList className="mr-2 h-4 w-4" />
                Medical History
              </DropdownMenuItem>
            </Link>
            <Link href="/doctor">
              <DropdownMenuItem className="cursor-pointer">
                <Stethoscope className="mr-2 h-4 w-4" />
                Add Prescriptions
              </DropdownMenuItem>
            </Link>
            <Link href="/doctor">
              <DropdownMenuItem className="cursor-pointer">
                <FileText className="mr-2 h-4 w-4" />
                Medical Reports
              </DropdownMenuItem>
            </Link>
            <Link href="/doctor">
              <DropdownMenuItem className="cursor-pointer">
                <Bell className="mr-2 h-4 w-4" />
                High-Risk Patients
              </DropdownMenuItem>
            </Link>
          </DropdownMenuGroup>
        );

      case "admin":
        return (
          <DropdownMenuGroup>
            <DropdownMenuLabel className="text-xs text-muted-foreground">
              Admin Actions
            </DropdownMenuLabel>
            <Link href="/admin">
              <DropdownMenuItem className="cursor-pointer">
                <Home className="mr-2 h-4 w-4" />
                Admin Dashboard
              </DropdownMenuItem>
            </Link>
            <Link href="/staff">
              <DropdownMenuItem className="cursor-pointer">
                <Users className="mr-2 h-4 w-4" />
                Staff Management
              </DropdownMenuItem>
            </Link>
            <Link href="/admin">
              <DropdownMenuItem className="cursor-pointer">
                <ClipboardList className="mr-2 h-4 w-4" />
                Patient Records
              </DropdownMenuItem>
            </Link>
            <Link href="/admin">
              <DropdownMenuItem className="cursor-pointer">
                <Shield className="mr-2 h-4 w-4" />
                Assignments
              </DropdownMenuItem>
            </Link>
            <Link href="/admin">
              <DropdownMenuItem className="cursor-pointer">
                <BarChart3 className="mr-2 h-4 w-4" />
                Analytics & Logs
              </DropdownMenuItem>
            </Link>
            <Link href="/settings">
              <DropdownMenuItem className="cursor-pointer">
                <Settings className="mr-2 h-4 w-4" />
                System Settings
              </DropdownMenuItem>
            </Link>
          </DropdownMenuGroup>
        );

      default:
        return null;
    }
  };

  // Get role badge color
  const getRoleBadgeVariant = () => {
    if (!user) return "secondary";
    switch (user.role) {
      case "admin":
        return "default";
      case "doctor":
        return "secondary";
      case "nurse":
        return "outline";
      default:
        return "secondary";
    }
  };

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border/40 bg-background/60 backdrop-blur-xl supports-[backdrop-filter]:bg-background/60 transition-all duration-300">
      <div className="flex h-16 items-center justify-between gap-4 px-6">
        <Link href={getDashboardLink()}>
          <div className="flex items-center gap-3 group cursor-pointer">
            <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-indigo-600 shadow-lg shadow-primary/25 group-hover:shadow-primary/40 transition-all duration-300 group-hover:scale-105">
              <Activity className="h-6 w-6 text-white" />
            </div>
            <div className="flex flex-col">
              <h1 className="text-lg font-bold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-foreground to-foreground/70 group-hover:to-primary transition-all duration-300">
                {t("app.title")}
              </h1>
              <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                {t("app.subtitle")}
              </p>
            </div>
          </div>
        </Link>

        <div className="flex items-center gap-2">
          {/* Role-Based Quick Navigation */}
          {user && (
            <div className="hidden md:flex items-center gap-1 mr-2">
              <Link href={getDashboardLink()}>
                <Button
                  variant={location === getDashboardLink() ? "default" : "ghost"}
                  size="sm"
                  className="gap-2"
                >
                  <Home className="h-4 w-4" />
                  Dashboard
                </Button>
              </Link>
              {user.role === "admin" && (
                <Link href="/staff">
                  <Button
                    variant={location === "/staff" ? "default" : "ghost"}
                    size="sm"
                    className="gap-2"
                  >
                    <Users className="h-4 w-4" />
                    Staff
                  </Button>
                </Link>
              )}
            </div>
          )}

          {/* Menu Dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="gap-2">
                <Menu className="h-4 w-4" />
                <span className="hidden sm:inline">Menu</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              {/* Role-specific menu items */}
              {getRoleMenuItems()}

              <DropdownMenuSeparator />

              {/* Common menu items */}
              <DropdownMenuGroup>
                <DropdownMenuLabel className="text-xs text-muted-foreground">
                  General
                </DropdownMenuLabel>
                <Link href="/dashboard">
                  <DropdownMenuItem className="cursor-pointer">
                    <Activity className="mr-2 h-4 w-4" />
                    Overview Dashboard
                  </DropdownMenuItem>
                </Link>
                <Link href="/add-patient">
                  <DropdownMenuItem className="cursor-pointer">
                    <UserPlus className="mr-2 h-4 w-4" />
                    Add Patient
                  </DropdownMenuItem>
                </Link>
                <Link href="/devices">
                  <DropdownMenuItem className="cursor-pointer">
                    <Cpu className="mr-2 h-4 w-4" />
                    Device Management
                  </DropdownMenuItem>
                </Link>
                <Link href="/settings">
                  <DropdownMenuItem className="cursor-pointer">
                    <Settings className="mr-2 h-4 w-4" />
                    Settings
                  </DropdownMenuItem>
                </Link>
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>

          <DemoButton />

          <Button
            variant="ghost"
            size="icon"
            onClick={onRefresh}
            disabled={isRefreshing}
            data-testid="button-refresh"
          >
            <RefreshCw className={cn("h-5 w-5", isRefreshing && "animate-spin")} />
            <span className="sr-only">{t("header.refresh")}</span>
          </Button>

          <Notifications />

          <ThemeToggle />

          {user && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="gap-2" data-testid="button-user-menu">
                  <User className="h-4 w-4" />
                  <span className="hidden sm:inline">{user.name}</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>
                  <div className="flex flex-col gap-1">
                    <span className="font-medium">{user.name}</span>
                    <div className="flex items-center gap-2">
                      <Badge variant={getRoleBadgeVariant() as any} className="text-xs capitalize">
                        {user.role}
                      </Badge>
                      <span className="text-xs text-muted-foreground">@{user.username}</span>
                    </div>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />

                {/* Quick Role Switch for viewing other dashboards (admin only) */}
                {user.role === "admin" && (
                  <>
                    <DropdownMenuLabel className="text-xs text-muted-foreground">
                      View as Role
                    </DropdownMenuLabel>
                    <Link href="/nurse">
                      <DropdownMenuItem className="cursor-pointer">
                        <ClipboardList className="mr-2 h-4 w-4" />
                        Nurse Dashboard
                      </DropdownMenuItem>
                    </Link>
                    <Link href="/doctor">
                      <DropdownMenuItem className="cursor-pointer">
                        <Stethoscope className="mr-2 h-4 w-4" />
                        Doctor Dashboard
                      </DropdownMenuItem>
                    </Link>
                    <Link href="/admin">
                      <DropdownMenuItem className="cursor-pointer">
                        <Shield className="mr-2 h-4 w-4" />
                        Admin Dashboard
                      </DropdownMenuItem>
                    </Link>
                    <DropdownMenuSeparator />
                  </>
                )}

                <DropdownMenuItem onClick={logout} className="cursor-pointer text-red-600">
                  <LogOut className="mr-2 h-4 w-4" />
                  <span>{t("header.logout")}</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>
    </header>
  );
}
