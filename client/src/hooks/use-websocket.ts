import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

interface WebSocketMessage {
    type: "patient_update" | "alert" | "alert_update";
    data: any;
}

export function useWebSocket(url: string) {
    const [isConnected, setIsConnected] = useState(false);
    const wsRef = useRef<WebSocket | null>(null);
    const queryClient = useQueryClient();
    const reconnectTimeoutRef = useRef<NodeJS.Timeout>();

    useEffect(() => {
        const connect = () => {
            try {
                const ws = new WebSocket(url);
                wsRef.current = ws;

                ws.onopen = () => {
                    console.log("WebSocket connected");
                    setIsConnected(true);
                };

                ws.onmessage = (event) => {
                    try {
                        const message: WebSocketMessage = JSON.parse(event.data);

                        switch (message.type) {
                            case "patient_update":
                                // Invalidate patients query to trigger refetch
                                queryClient.invalidateQueries({ queryKey: ["/api/patients"] });
                                break;

                            case "alert":
                            case "alert_update":
                                // Invalidate alerts query to trigger refetch
                                queryClient.invalidateQueries({ queryKey: ["/api/alerts"] });
                                break;
                        }
                    } catch (error) {
                        console.error("Failed to parse WebSocket message:", error);
                    }
                };

                ws.onerror = (error) => {
                    console.error("WebSocket error:", error);
                };

                ws.onclose = () => {
                    console.log("WebSocket disconnected. Reconnecting in 3s...");
                    setIsConnected(false);

                    // Attempt to reconnect after 3 seconds
                    reconnectTimeoutRef.current = setTimeout(() => {
                        connect();
                    }, 3000);
                };
            } catch (error) {
                console.error("Failed to create WebSocket connection:", error);
            }
        };

        connect();

        return () => {
            if (reconnectTimeoutRef.current) {
                clearTimeout(reconnectTimeoutRef.current);
            }
            if (wsRef.current) {
                wsRef.current.close();
            }
        };
    }, [url, queryClient]);

    return { isConnected };
}
