import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Download, X } from "lucide-react";
import { setupInstallPrompt, isPWAInstalled } from "@/lib/pwa";
import { Card, CardContent } from "@/components/ui/card";

export function PWAInstallBanner() {
    const [showBanner, setShowBanner] = useState(false);
    const [showInstallPrompt, setShowInstallPrompt] = useState<(() => Promise<boolean>) | null>(null);

    useEffect(() => {
        // Don't show if already installed
        if (isPWAInstalled()) {
            return;
        }

        const { showInstallPrompt: promptFn } = setupInstallPrompt();

        const handler = () => {
            setShowBanner(true);
            setShowInstallPrompt(() => promptFn);
        };

        window.addEventListener('pwa-installable', handler);
        return () => window.removeEventListener('pwa-installable', handler);
    }, []);

    const handleInstall = async () => {
        if (showInstallPrompt) {
            const accepted = await showInstallPrompt();
            if (accepted) {
                setShowBanner(false);
            }
        }
    };

    const handleDismiss = () => {
        setShowBanner(false);
        // Remember dismissal (optional - could use localStorage)
        localStorage.setItem('pwa-banner-dismissed', 'true');
    };

    if (!showBanner) {
        return null;
    }

    return (
        <Card className="fixed bottom-4 left-4 right-4 md:left-auto md:right-4 md:w-96 z-50 shadow-lg">
            <CardContent className="p-4">
                <div className="flex items-start gap-3">
                    <div className="flex-shrink-0">
                        <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center">
                            <Download className="h-6 w-6 text-primary" />
                        </div>
                    </div>

                    <div className="flex-1 min-w-0">
                        <h3 className="font-semibold text-sm mb-1">Install App</h3>
                        <p className="text-xs text-muted-foreground mb-3">
                            Install the Patient Predictor app for offline access and faster performance.
                        </p>

                        <div className="flex gap-2">
                            <Button size="sm" onClick={handleInstall} className="flex-1">
                                Install
                            </Button>
                            <Button size="sm" variant="ghost" onClick={handleDismiss}>
                                <X className="h-4 w-4" />
                            </Button>
                        </div>
                    </div>
                </div>
            </CardContent>
        </Card>
    );
}

export function PWAInstallButton() {
    const [installable, setInstallable] = useState(false);
    const [showInstallPrompt, setShowInstallPrompt] = useState<(() => Promise<boolean>) | null>(null);

    useEffect(() => {
        if (isPWAInstalled()) {
            return;
        }

        const { showInstallPrompt: promptFn } = setupInstallPrompt();

        const handler = () => {
            setInstallable(true);
            setShowInstallPrompt(() => promptFn);
        };

        window.addEventListener('pwa-installable', handler);
        return () => window.removeEventListener('pwa-installable', handler);
    }, []);

    if (!installable) {
        return null;
    }

    return (
        <Button onClick={() => showInstallPrompt?.()} variant="outline" size="sm">
            <Download className="mr-2 h-4 w-4" />
            Install App
        </Button>
    );
}
