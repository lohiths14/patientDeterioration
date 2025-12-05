import { useQuery } from "@tanstack/react-query";
import { Bell } from "lucide-react";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@shared/schema";
import { formatDistanceToNow } from "date-fns";
import { Link } from "wouter";

export function Notifications() {
    const { data: alerts } = useQuery<Alert[]>({
        queryKey: ["/api/alerts"],
        refetchInterval: 5000,
    });

    const activeAlerts = alerts?.filter(a => a.status === "active") || [];
    const hasAlerts = activeAlerts.length > 0;

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="relative">
                    <Bell className="h-5 w-5" />
                    {hasAlerts && (
                        <Badge
                            variant="destructive"
                            className="absolute -top-1 -right-1 h-5 w-5 flex items-center justify-center p-0 text-xs rounded-full"
                        >
                            {activeAlerts.length}
                        </Badge>
                    )}
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-80">
                <DropdownMenuLabel>Notifications</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {activeAlerts.length === 0 ? (
                    <div className="p-4 text-center text-sm text-muted-foreground">
                        No active alerts
                    </div>
                ) : (
                    <div className="max-h-[300px] overflow-y-auto">
                        {activeAlerts.map((alert) => (
                            <DropdownMenuItem key={alert.id} asChild>
                                <Link href={`/patient/${alert.patientId}`}>
                                    <div className="flex flex-col gap-1 p-2 cursor-pointer w-full">
                                        <div className="flex justify-between items-start">
                                            <span className="font-semibold text-sm">{alert.patientName}</span>
                                            <span className="text-xs text-muted-foreground">
                                                {formatDistanceToNow(new Date(alert.timestamp), { addSuffix: true })}
                                            </span>
                                        </div>
                                        <p className="text-xs text-muted-foreground line-clamp-2">
                                            {alert.message}
                                        </p>
                                        <div className="flex gap-2 mt-1">
                                            <Badge variant={alert.severity === "critical" ? "destructive" : "secondary"} className="text-[10px] px-1 py-0 h-5">
                                                {alert.type}
                                            </Badge>
                                            <span className="text-[10px] text-muted-foreground flex items-center">
                                                Room {alert.roomNumber}
                                            </span>
                                        </div>
                                    </div>
                                </Link>
                            </DropdownMenuItem>
                        ))}
                    </div>
                )}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
