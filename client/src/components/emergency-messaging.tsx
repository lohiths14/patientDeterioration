import { useState, useRef, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { MessageSquare, Send, AlertCircle, CheckCheck } from "lucide-react";
import { cn } from "@/lib/utils";

interface Message {
    id: string;
    from: string;
    to: string;
    message: string;
    timestamp: Date;
    urgent: boolean;
    read: boolean;
    patientContext?: {
        id: string;
        name: string;
        emergency: string;
    };
}

interface EmergencyMessagingProps {
    currentUserId: string;
    currentUserName: string;
    recipients?: Array<{ id: string; name: string; role: string }>;
}

export function EmergencyMessaging({
    currentUserId,
    currentUserName,
    recipients = [],
}: EmergencyMessagingProps) {
    const [messages, setMessages] = useState<Message[]>([]);
    const [input, setInput] = useState("");
    const [selectedRecipient, setSelectedRecipient] = useState<string>("");
    const [isUrgent, setIsUrgent] = useState(false);
    const scrollRef = useRef<HTMLDivElement>(null);

    // Load messages from localStorage
    useEffect(() => {
        const stored = localStorage.getItem(`messages_${currentUserId}`);
        if (stored) {
            const parsed = JSON.parse(stored);
            setMessages(parsed.map((m: any) => ({ ...m, timestamp: new Date(m.timestamp) })));
        }

        // Simulate receiving messages
        const interval = setInterval(() => {
            checkForNewMessages();
        }, 10000);

        return () => clearInterval(interval);
    }, [currentUserId]);

    // Auto-scroll to bottom
    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [messages]);

    const checkForNewMessages = () => {
        // Simulate incoming emergency messages
        const random = Math.random();
        if (random < 0.1) { // 10% chance every 10 seconds
            const newMessage: Message = {
                id: `msg_${Date.now()}`,
                from: "Dr. Emergency",
                to: currentUserId,
                message: "Patient in Room 301 needs immediate attention - SpO2 dropping",
                timestamp: new Date(),
                urgent: true,
                read: false,
                patientContext: {
                    id: "pat_301",
                    name: "Emergency Patient",
                    emergency: "Severe Hypoxemia",
                },
            };

            addMessage(newMessage);

            // Show notification
            if ("Notification" in window && Notification.permission === "granted") {
                new Notification("Urgent Message", {
                    body: newMessage.message,
                    tag: "emergency-message",
                    requireInteraction: true,
                });
            }
        }
    };

    const addMessage = (message: Message) => {
        setMessages((prev) => {
            const updated = [...prev, message];
            localStorage.setItem(`messages_${currentUserId}`, JSON.stringify(updated));
            return updated;
        });
    };

    const sendMessage = () => {
        if (!input.trim() || !selectedRecipient) return;

        const newMessage: Message = {
            id: `msg_${Date.now()}`,
            from: currentUserName,
            to: selectedRecipient,
            message: input,
            timestamp: new Date(),
            urgent: isUrgent,
            read: false,
        };

        addMessage(newMessage);
        setInput("");
        setIsUrgent(false);

        // Simulate delivery confirmation
        setTimeout(() => {
            setMessages((prev) =>
                prev.map((m) =>
                    m.id === newMessage.id ? { ...m, read: true } : m
                )
            );
        }, 2000);
    };

    const markAsRead = (messageId: string) => {
        setMessages((prev) =>
            prev.map((m) => (m.id === messageId ? { ...m, read: true } : m))
        );
    };

    return (
        <Card className="h-[600px] flex flex-col">
            <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2">
                    <MessageSquare className="h-5 w-5 text-primary" />
                    Emergency Messaging
                </CardTitle>
            </CardHeader>

            <CardContent className="flex-1 flex flex-col gap-4 overflow-hidden">
                {/* Recipient Selection */}
                <div>
                    <label className="text-sm font-medium mb-2 block">Send To:</label>
                    <select
                        className="w-full p-2 rounded-md border bg-background"
                        value={selectedRecipient}
                        onChange={(e) => setSelectedRecipient(e.target.value)}
                    >
                        <option value="">Select recipient...</option>
                        {recipients.map((r) => (
                            <option key={r.id} value={r.id}>
                                {r.name} ({r.role})
                            </option>
                        ))}
                        <option value="all_doctors">🚨 All Doctors (Broadcast)</option>
                    </select>
                </div>

                {/* Messages */}
                <ScrollArea className="flex-1 pr-4" ref={scrollRef}>
                    <div className="space-y-3">
                        {messages.length === 0 && (
                            <div className="text-center py-12 text-muted-foreground">
                                <MessageSquare className="h-12 w-12 mx-auto mb-2 opacity-50" />
                                <p>No messages yet</p>
                            </div>
                        )}

                        {messages.map((msg) => {
                            const isSent = msg.from === currentUserName;
                            return (
                                <div
                                    key={msg.id}
                                    className={cn(
                                        "flex gap-2",
                                        isSent ? "justify-end" : "justify-start"
                                    )}
                                    onClick={() => !isSent && markAsRead(msg.id)}
                                >
                                    <div
                                        className={cn(
                                            "max-w-[80%] rounded-lg px-4 py-3",
                                            isSent
                                                ? "bg-primary text-primary-foreground"
                                                : msg.urgent
                                                    ? "bg-red-100 dark:bg-red-950/40 border-2 border-red-500"
                                                    : "bg-muted"
                                        )}
                                    >
                                        {!isSent && (
                                            <div className="flex items-center gap-2 mb-1">
                                                <span className="text-xs font-semibold">{msg.from}</span>
                                                {msg.urgent && (
                                                    <Badge variant="destructive" className="text-xs">
                                                        URGENT
                                                    </Badge>
                                                )}
                                            </div>
                                        )}

                                        {msg.patientContext && (
                                            <div className="p-2 rounded bg-background/20 mb-2 text-xs">
                                                <div className="flex items-center gap-1">
                                                    <AlertCircle className="h-3 w-3" />
                                                    <span className="font-semibold">
                                                        {msg.patientContext.name}
                                                    </span>
                                                </div>
                                                <p className="text-xs opacity-90">
                                                    {msg.patientContext.emergency}
                                                </p>
                                            </div>
                                        )}

                                        <p className="text-sm whitespace-pre-wrap">{msg.message}</p>

                                        <div className="flex items-center justify-between gap-2 mt-2">
                                            <span className="text-xs opacity-70">
                                                {msg.timestamp.toLocaleTimeString()}
                                            </span>
                                            {isSent && msg.read && (
                                                <CheckCheck className="h-3 w-3 text-blue-400" />
                                            )}
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </ScrollArea>

                {/* Input Area */}
                <div className="space-y-2">
                    <div className="flex items-center gap-2">
                        <label className="flex items-center gap-2 text-sm">
                            <input
                                type="checkbox"
                                checked={isUrgent}
                                onChange={(e) => setIsUrgent(e.target.checked)}
                                className="rounded"
                            />
                            <Badge variant={isUrgent ? "destructive" : "outline"} className="text-xs">
                                Mark as Urgent
                            </Badge>
                        </label>
                    </div>

                    <div className="flex gap-2">
                        <Input
                            placeholder="Type emergency message..."
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === "Enter" && !e.shiftKey) {
                                    e.preventDefault();
                                    sendMessage();
                                }
                            }}
                            disabled={!selectedRecipient}
                            className={cn(isUrgent && "border-red-500")}
                        />
                        <Button
                            size="icon"
                            onClick={sendMessage}
                            disabled={!input.trim() || !selectedRecipient}
                            variant={isUrgent ? "destructive" : "default"}
                        >
                            <Send className="h-4 w-4" />
                        </Button>
                    </div>

                    <p className="text-xs text-muted-foreground">
                        Messages are stored locally. Urgent messages trigger notifications.
                    </p>
                </div>
            </CardContent>
        </Card>
    );
}
