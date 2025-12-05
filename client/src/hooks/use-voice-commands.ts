import { useState, useEffect, useCallback } from "react";

interface VoiceCommandConfig {
    onCommand: (command: string, params?: string) => void;
}

export function useVoiceCommands({ onCommand }: VoiceCommandConfig) {
    const [isListening, setIsListening] = useState(false);
    const [transcript, setTranscript] = useState("");
    const [isSupported, setIsSupported] = useState(false);

    useEffect(() => {
        // Check if browser supports Web Speech API
        setIsSupported('webkitSpeechRecognition' in window || 'SpeechRecognition' in window);
    }, []);

    const processCommand = useCallback((text: string) => {
        const lowerText = text.toLowerCase();

        // Command: "show patient [name]" or "find patient [name]"
        const patientMatch = lowerText.match(/(?:show|find) patient (.+)/);
        if (patientMatch) {
            onCommand("search", patientMatch[1]);
            return;
        }

        // Command: "filter critical" / "show critical" / "critical patients"
        if (lowerText.includes("critical")) {
            onCommand("filter", "critical");
            return;
        }

        // Command: "filter high" / "high risk"
        if (lowerText.includes("high risk") || lowerText === "high") {
            onCommand("filter", "high");
            return;
        }

        // Command: "show all" / "all patients"
        if (lowerText.includes("show all") || lowerText.includes("all patients")) {
            onCommand("filter", "all");
            return;
        }

        // Command: "show alerts" / "alerts"
        if (lowerText.includes("alert")) {
            onCommand("show", "alerts");
            return;
        }

        // If no command matched, pass raw text as search
        onCommand("search", text);
    }, [onCommand]);

    const startListening = useCallback(() => {
        if (!isSupported) {
            console.warn("Speech recognition not supported");
            return;
        }

        const SpeechRecognition = (window as any).webkitSpeechRecognition || (window as any).SpeechRecognition;
        const recognition = new SpeechRecognition();

        recognition.continuous = false;
        recognition.interimResults = false;
        recognition.lang = "en-US";

        recognition.onstart = () => {
            setIsListening(true);
            setTranscript("Listening...");
        };

        recognition.onresult = (event: any) => {
            const text = event.results[0][0].transcript;
            setTranscript(text);
            processCommand(text);
        };

        recognition.onerror = (event: any) => {
            console.error("Speech recognition error:", event.error);
            setIsListening(false);
            setTranscript("");
        };

        recognition.onend = () => {
            setIsListening(false);
            setTimeout(() => setTranscript(""), 2000);
        };

        recognition.start();
    }, [isSupported, processCommand]);

    return {
        isListening,
        transcript,
        isSupported,
        startListening,
    };
}
