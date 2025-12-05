import { useEffect, useRef, useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { queryClient } from "./queryClient";

export function useWebSocket() {
    const { toast } = useToast();
    const wsRef = useRef<WebSocket | null>(null);
    const [isConnected, setIsConnected] = useState(false);

    useEffect(() => {
        const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
        const wsUrl = `${protocol}//${window.location.host}/ws`;

        const connect = () => {
            const ws = new WebSocket(wsUrl);
            wsRef.current = ws;

            ws.onopen = () => {
                console.log("Connected to WebSocket");
                setIsConnected(true);
            };

            ws.onmessage = (event) => {
                try {
                    const message = JSON.parse(event.data);

                    if (message.type === "patient_update") {
                        queryClient.setQueryData(["/api/patients"], (oldData: any[]) => {
                            if (!oldData) return oldData;
                            return oldData.map(p => p.id === message.data.id ? message.data : p);
                        });

                        // Also update individual patient query if active
                        queryClient.setQueryData([`/api/patients/${message.data.id}`], message.data);
                    }

                    if (message.type === "alert") {
                        queryClient.invalidateQueries({ queryKey: ["/api/alerts"] });
                        queryClient.invalidateQueries({ queryKey: ["/api/summary"] });

                        toast({
                            title: message.data.type,
                            description: message.data.message,
                            variant: message.data.severity === "critical" ? "destructive" : "default",
                        });
                    }

                    if (message.type === "alert_update") {
                        queryClient.invalidateQueries({ queryKey: ["/api/alerts"] });
                        queryClient.invalidateQueries({ queryKey: ["/api/summary"] });
                    }

                } catch (error) {
                    console.error("Error processing WebSocket message:", error);
                }
            };

            ws.onclose = () => {
                console.log("WebSocket disconnected, attempting reconnect...");
                setIsConnected(false);
                setTimeout(connect, 3000);
            };

            ws.onerror = (error) => {
                console.error("WebSocket error:", error);
                ws.close();
            };
        };

        connect();

        return () => {
            if (wsRef.current) {
                wsRef.current.close();
            }
        };
    }, [toast]);

    return { isConnected };
}
