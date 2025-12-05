import { useState, useRef, useEffect } from "react";
import { useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
    MessageSquare,
    Send,
    Mic,
    MicOff,
    Loader2,
    AlertCircle,
    CheckCircle,
    BookOpen,
    Activity,
    Clock,
    TrendingUp,
    Bot,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";

interface EmergencyChatMessage {
    role: "user" | "assistant";
    content: string;
    timestamp: Date;
    context?: string;
}

interface EmergencyChatResponse {
    answer: string;
    sources?: string[];
    protocols?: Array<{ action: string; priority: string; timeframe?: string }>;
    medications?: Array<{
        name: string;
        dosage: string;
        route: string;
        warnings?: string[];
    }>;
    confidence: number;
    disclaimer: string;
}

const CHAT_CONTEXTS = [
    { value: "protocol", label: "Emergency Protocol", icon: BookOpen },
    { value: "dosage", label: "Medication Dosage", icon: Activity },
    { value: "survival_rate", label: "Survival Rates", icon: TrendingUp },
    { value: "emergency_action", label: "Immediate Actions", icon: Clock },
];

export function EmergencyChatBot({ patientId }: { patientId?: string }) {
    const [messages, setMessages] = useState<EmergencyChatMessage[]>([]);
    const [input, setInput] = useState("");
    const [context, setContext] = useState("protocol");
    const [isListening, setIsListening] = useState(false);
    const scrollRef = useRef<HTMLDivElement>(null);
    const recognitionRef = useRef<any>(null);
    const { toast } = useToast();

    // Auto-scroll to bottom
    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [messages]);

    // Initialize speech recognition
    useEffect(() => {
        if ("webkitSpeechRecognition" in window || "SpeechRecognition" in window) {
            const SpeechRecognition =
                (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
            recognitionRef.current = new SpeechRecognition();
            recognitionRef.current.continuous = false;
            recognitionRef.current.interimResults = false;

            recognitionRef.current.onresult = (event: any) => {
                const transcript = event.results[0][0].transcript;
                setInput(transcript);
                setIsListening(false);
            };

            recognitionRef.current.onerror = () => {
                setIsListening(false);
                toast({
                    title: "Voice input error",
                    description: "Unable to capture voice. Please try again.",
                    variant: "destructive",
                });
            };

            recognitionRef.current.onend = () => {
                setIsListening(false);
            };
        }
    }, [toast]);

    const chatMutation = useMutation({
        mutationFn: async (query: string) => {
            const response = await fetch("/api/emergency/chat", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "include",
                body: JSON.stringify({
                    query,
                    context,
                    patientId,
                }),
            });

            if (!response.ok) throw new Error("Failed to get response");
            return response.json() as Promise<EmergencyChatResponse>;
        },
        onSuccess: (data, query) => {
            // Add user message
            setMessages((prev) => [
                ...prev,
                { role: "user", content: query, timestamp: new Date(), context },
            ]);

            // Add assistant response
            setMessages((prev) => [
                ...prev,
                {
                    role: "assistant",
                    content: data.answer,
                    timestamp: new Date(),
                },
            ]);

            setInput("");
        },
        onError: () => {
            toast({
                title: "Error",
                description: "Failed to get response from emergency assistant",
                variant: "destructive",
            });
        },
    });

    const handleSend = () => {
        if (!input.trim()) return;
        chatMutation.mutate(input);
    };

    const handleVoiceInput = () => {
        if (!recognitionRef.current) {
            toast({
                title: "Voice input not supported",
                description: "Your browser doesn't support voice recognition",
                variant: "destructive",
            });
            return;
        }

        if (isListening) {
            recognitionRef.current.stop();
            setIsListening(false);
        } else {
            recognitionRef.current.start();
            setIsListening(true);
        }
    };

    const handleQuickQuestion = (question: string, ctx: string) => {
        setContext(ctx);
        setInput(question);
    };

    return (
        <Card className="h-[700px] flex flex-col">
            <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2">
                    <Bot className="h-5 w-5 text-primary" />
                    AI Emergency Assistant
                </CardTitle>
                <p className="text-sm text-muted-foreground">
                    Ask about protocols, dosages, survival rates, or immediate actions
                </p>
            </CardHeader>

            <CardContent className="flex-1 flex flex-col gap-4 overflow-hidden">
                {/* Context Selector */}
                <Tabs value={context} onValueChange={setContext}>
                    <TabsList className="grid w-full grid-cols-4">
                        {CHAT_CONTEXTS.map((ctx) => {
                            const Icon = ctx.icon;
                            return (
                                <TabsTrigger key={ctx.value} value={ctx.value} className="gap-1.5">
                                    <Icon className="h-3.5 w-3.5" />
                                    <span className="hidden sm:inline text-xs">{ctx.label}</span>
                                </TabsTrigger>
                            );
                        })}
                    </TabsList>
                </Tabs>

                {/* Quick Questions */}
                {messages.length === 0 && (
                    <div className="space-y-2">
                        <p className="text-sm font-medium">Quick Questions:</p>
                        <div className="grid grid-cols-1 gap-2">
                            <Button
                                variant="outline"
                                size="sm"
                                className="justify-start text-left h-auto py-2"
                                onClick={() =>
                                    handleQuickQuestion(
                                        "What is the protocol for cardiac arrest?",
                                        "protocol"
                                    )
                                }
                            >
                                What is the protocol for cardiac arrest?
                            </Button>
                            <Button
                                variant="outline"
                                size="sm"
                                className="justify-start text-left h-auto py-2"
                                onClick={() =>
                                    handleQuickQuestion(
                                        "What is the correct dosage of epinephrine for anaphylaxis?",
                                        "dosage"
                                    )
                                }
                            >
                                What is the correct dosage of epinephrine for anaphylaxis?
                            </Button>
                            <Button
                                variant="outline"
                                size="sm"
                                className="justify-start text-left h-auto py-2"
                                onClick={() =>
                                    handleQuickQuestion(
                                        "What are the survival rates for in-hospital cardiac arrest?",
                                        "survival_rate"
                                    )
                                }
                            >
                                What are the survival rates for in-hospital cardiac arrest?
                            </Button>
                        </div>
                    </div>
                )}

                {/* Messages */}
                <ScrollArea className="flex-1 pr-4" ref={scrollRef}>
                    <div className="space-y-4">
                        {messages.map((message, index) => (
                            <div
                                key={index}
                                className={cn(
                                    "flex gap-3",
                                    message.role === "user" ? "justify-end" : "justify-start"
                                )}
                            >
                                {message.role === "assistant" && (
                                    <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                                        <Bot className="h-4 w-4 text-primary" />
                                    </div>
                                )}
                                <div
                                    className={cn(
                                        "max-w-[80%] rounded-lg px-4 py-3",
                                        message.role === "user"
                                            ? "bg-primary text-primary-foreground"
                                            : "bg-muted"
                                    )}
                                >
                                    {message.context && (
                                        <Badge variant="secondary" className="mb-2 text-xs">
                                            {CHAT_CONTEXTS.find((c) => c.value === message.context)?.label}
                                        </Badge>
                                    )}
                                    <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                                    <p className="text-xs opacity-70 mt-2">
                                        {message.timestamp.toLocaleTimeString()}
                                    </p>
                                </div>
                                {message.role === "user" && (
                                    <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center shrink-0">
                                        <MessageSquare className="h-4 w-4 text-primary-foreground" />
                                    </div>
                                )}
                            </div>
                        ))}

                        {chatMutation.isPending && (
                            <div className="flex gap-3 justify-start">
                                <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                                    <Bot className="h-4 w-4 text-primary" />
                                </div>
                                <div className="bg-muted rounded-lg px-4 py-3">
                                    <div className="flex items-center gap-2">
                                        <Loader2 className="h-4 w-4 animate-spin" />
                                        <span className="text-sm">Analyzing...</span>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </ScrollArea>

                {/* Input Area */}
                <div className="flex gap-2">
                    <Input
                        placeholder="Ask about emergency protocols, dosages, or actions..."
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === "Enter" && !e.shiftKey) {
                                e.preventDefault();
                                handleSend();
                            }
                        }}
                        disabled={chatMutation.isPending}
                        className="flex-1"
                    />
                    <Button
                        size="icon"
                        variant={isListening ? "destructive" : "outline"}
                        onClick={handleVoiceInput}
                        disabled={chatMutation.isPending}
                    >
                        {isListening ? (
                            <MicOff className="h-4 w-4" />
                        ) : (
                            <Mic className="h-4 w-4" />
                        )}
                    </Button>
                    <Button
                        size="icon"
                        onClick={handleSend}
                        disabled={!input.trim() || chatMutation.isPending}
                    >
                        {chatMutation.isPending ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                            <Send className="h-4 w-4" />
                        )}
                    </Button>
                </div>

                {/* Disclaimer */}
                <div className="flex items-start gap-2 p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800">
                    <AlertCircle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                    <p className="text-xs text-amber-900 dark:text-amber-200">
                        AI provides guidance based on standard medical protocols. Always verify with
                        attending physician. Not a substitute for professional medical judgment.
                    </p>
                </div>
            </CardContent>
        </Card>
    );
}
