import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { 
  Bell, 
  AlertTriangle, 
  XCircle, 
  Check, 
  Eye,
  Clock 
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Link } from "wouter";
import type { Alert } from "@shared/schema";
import { formatDistanceToNow } from "date-fns";

interface AlertPanelProps {
  alerts: Alert[];
  onAcknowledge?: (alertId: string) => void;
  compact?: boolean;
}

export function AlertPanel({ alerts, onAcknowledge, compact = false }: AlertPanelProps) {
  const activeAlerts = alerts.filter(a => a.status === "active");
  const acknowledgedAlerts = alerts.filter(a => a.status === "acknowledged");

  if (compact) {
    return (
      <div className="space-y-2">
        {activeAlerts.length === 0 ? (
          <div className="flex items-center justify-center py-8 text-muted-foreground">
            <Check className="h-5 w-5 mr-2" />
            <span>No active alerts</span>
          </div>
        ) : (
          activeAlerts.slice(0, 5).map(alert => (
            <AlertItem 
              key={alert.id} 
              alert={alert} 
              onAcknowledge={onAcknowledge}
              compact
            />
          ))
        )}
        {activeAlerts.length > 5 && (
          <p className="text-center text-sm text-muted-foreground">
            +{activeAlerts.length - 5} more alerts
          </p>
        )}
      </div>
    );
  }

  return (
    <Card className="h-full" data-testid="panel-alerts">
      <CardHeader className="flex flex-row items-center justify-between gap-4 pb-3">
        <div className="flex items-center gap-2">
          <div className="p-2 rounded-lg bg-destructive/10">
            <Bell className="h-5 w-5 text-destructive" />
          </div>
          <div>
            <CardTitle className="text-lg">Active Alerts</CardTitle>
            <p className="text-sm text-muted-foreground">
              {activeAlerts.length} requiring attention
            </p>
          </div>
        </div>
        {activeAlerts.length > 0 && (
          <Badge variant="destructive" className="animate-pulse">
            {activeAlerts.length}
          </Badge>
        )}
      </CardHeader>
      <CardContent>
        <ScrollArea className="h-[400px] pr-4">
          {activeAlerts.length === 0 && acknowledgedAlerts.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <div className="p-4 rounded-full bg-emerald-500/10 mb-4">
                <Check className="h-8 w-8 text-emerald-500" />
              </div>
              <h4 className="font-medium mb-1">All Clear</h4>
              <p className="text-sm text-muted-foreground">
                No active alerts at this time
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {activeAlerts.map(alert => (
                <AlertItem 
                  key={alert.id} 
                  alert={alert} 
                  onAcknowledge={onAcknowledge}
                />
              ))}
              {acknowledgedAlerts.length > 0 && activeAlerts.length > 0 && (
                <div className="border-t pt-3 mt-4">
                  <p className="text-xs text-muted-foreground mb-3 uppercase tracking-wide">
                    Acknowledged
                  </p>
                  {acknowledgedAlerts.slice(0, 3).map(alert => (
                    <AlertItem 
                      key={alert.id} 
                      alert={alert} 
                      onAcknowledge={onAcknowledge}
                    />
                  ))}
                </div>
              )}
            </div>
          )}
        </ScrollArea>
      </CardContent>
    </Card>
  );
}

interface AlertItemProps {
  alert: Alert;
  onAcknowledge?: (alertId: string) => void;
  compact?: boolean;
}

function AlertItem({ alert, onAcknowledge, compact = false }: AlertItemProps) {
  const timeAgo = formatDistanceToNow(new Date(alert.timestamp), { addSuffix: true });
  const isCritical = alert.severity === "critical";
  const isActive = alert.status === "active";

  return (
    <div 
      className={cn(
        "p-3 rounded-lg border transition-all",
        isActive && isCritical && "bg-destructive/10 border-destructive/30",
        isActive && !isCritical && "bg-amber-500/10 border-amber-500/30",
        !isActive && "bg-muted/50 border-border opacity-60"
      )}
      data-testid={`alert-item-${alert.id}`}
    >
      <div className="flex items-start gap-3">
        <div className={cn(
          "p-1.5 rounded-md shrink-0",
          isCritical ? "bg-destructive/20" : "bg-amber-500/20"
        )}>
          {isCritical ? (
            <XCircle className="h-4 w-4 text-destructive" />
          ) : (
            <AlertTriangle className="h-4 w-4 text-amber-500" />
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className="font-medium text-sm truncate">
              {alert.patientName}
            </span>
            <Badge variant="outline" className="text-xs shrink-0">
              Room {alert.roomNumber}
            </Badge>
          </div>

          <p className={cn(
            "text-sm mb-2",
            isActive ? "text-foreground" : "text-muted-foreground"
          )}>
            {alert.message}
          </p>

          <div className="flex flex-wrap gap-1 mb-2">
            {alert.triggeredVitals.map(vital => (
              <Badge 
                key={vital} 
                variant="secondary" 
                className="text-xs"
              >
                {vital}
              </Badge>
            ))}
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
              <Clock className="h-3 w-3" />
              <span>{timeAgo}</span>
            </div>

            {isActive && !compact && (
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => onAcknowledge?.(alert.id)}
                  data-testid={`button-acknowledge-${alert.id}`}
                >
                  <Check className="h-3 w-3 mr-1" />
                  Acknowledge
                </Button>
                <Link href={`/patient/${alert.patientId}`}>
                  <Button size="sm" variant="secondary">
                    <Eye className="h-3 w-3 mr-1" />
                    View
                  </Button>
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
