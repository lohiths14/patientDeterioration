import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { useSpeechRecognition } from "@/hooks/use-speech-recognition";
import { Button } from "@/components/ui/button";
import { Mic, MicOff } from "lucide-react";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";

export function VoiceCommandManager() {
    const [, setLocation] = useLocation();
    const { toast } = useToast();
    const {
        isListening,
        transcript,
        startListening,
        stopListening,
        resetTranscript,
        browserSupportsSpeechRecognition
    } = useSpeechRecognition();

    const [lastCommand, setLastCommand] = useState<string | null>(null);

    useEffect(() => {
        if (!transcript) return;

        const lowerTranscript = transcript.toLowerCase();
        console.log("Voice transcript:", lowerTranscript);

        if (lowerTranscript.includes("go to dashboard") || lowerTranscript.includes("home")) {
            setLocation("/");
            setLastCommand("Navigated to Dashboard");
            resetTranscript();
        } else if (lowerTranscript.includes("add patient") || lowerTranscript.includes("register patient")) {
            setLocation("/add-patient");
            setLastCommand("Navigated to Add Patient");
            resetTranscript();
        } else if (lowerTranscript.includes("scroll down")) {
            window.scrollBy({ top: 500, behavior: "smooth" });
            setLastCommand("Scrolled Down");
            resetTranscript();
        } else if (lowerTranscript.includes("scroll up")) {
            window.scrollBy({ top: -500, behavior: "smooth" });
            setLastCommand("Scrolled Up");
            resetTranscript();
        } else if (lowerTranscript.includes("stop listening")) {
            stopListening();
            setLastCommand("Stopped Listening");
            resetTranscript();
        }

    }, [transcript, setLocation, stopListening, resetTranscript]);

    useEffect(() => {
        if (lastCommand) {
            toast({
                title: "Voice Command Recognized",
                description: lastCommand,
                duration: 2000,
            });
            setLastCommand(null);
        }
    }, [lastCommand, toast]);

    if (!browserSupportsSpeechRecognition) {
        return null;
    }

    return (
        <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end gap-2">
            {isListening && (
                <div className="bg-background/80 backdrop-blur-sm border rounded-lg p-2 shadow-lg mb-2 animate-in fade-in slide-in-from-bottom-5">
                    <p className="text-sm font-medium">Listening...</p>
                    <p className="text-xs text-muted-foreground max-w-[200px] truncate">
                        {transcript || "Say a command..."}
                    </p>
                </div>
            )}

            <Button
                size="lg"
                variant={isListening ? "destructive" : "default"}
                className={cn(
                    "rounded-full h-14 w-14 shadow-xl transition-all duration-300",
                    isListening && "animate-pulse ring-4 ring-destructive/30"
                )}
                onClick={isListening ? stopListening : startListening}
            >
                {isListening ? <MicOff className="h-6 w-6" /> : <Mic className="h-6 w-6" />}
            </Button>
        </div>
    );
}
