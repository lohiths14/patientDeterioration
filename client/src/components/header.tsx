import { Activity, Bell, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ThemeToggle } from "./theme-toggle";
import { DemoButton } from "./demo-mode";
import { cn } from "@/lib/utils";

interface HeaderProps {
  alertCount?: number;
  onRefresh?: () => void;
  isRefreshing?: boolean;
}

export function Header({ alertCount = 0, onRefresh, isRefreshing = false }: HeaderProps) {
  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="flex h-16 items-center justify-between gap-4 px-6">
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-primary">
            <Activity className="h-6 w-6 text-primary-foreground" />
          </div>
          <div>
            <h1 className="text-lg font-semibold tracking-tight">
              Patient Deterioration Prediction
            </h1>
            <p className="text-xs text-muted-foreground">
              AI-Powered Clinical Decision Support
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <DemoButton />

          <Button
            variant="ghost"
            size="icon"
            onClick={onRefresh}
            disabled={isRefreshing}
            data-testid="button-refresh"
          >
            <RefreshCw className={cn(
              "h-5 w-5",
              isRefreshing && "animate-spin"
            )} />
            <span className="sr-only">Refresh data</span>
          </Button>

          <Button
            variant="ghost"
            size="icon"
            className="relative"
            data-testid="button-notifications"
          >
            <Bell className="h-5 w-5" />
            {alertCount > 0 && (
              <Badge 
                variant="destructive" 
                className="absolute -top-1 -right-1 h-5 w-5 p-0 flex items-center justify-center text-xs"
              >
                {alertCount > 9 ? "9+" : alertCount}
              </Badge>
            )}
            <span className="sr-only">Notifications</span>
          </Button>

          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
