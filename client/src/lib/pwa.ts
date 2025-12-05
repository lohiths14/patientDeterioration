/**
 * Service Worker Registration
 * Registers the service worker for PWA functionality
 */

export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
    if (!('serviceWorker' in navigator)) {
        console.warn('[PWA] Service workers are not supported in this browser');
        return null;
    }

    try {
        const registration = await navigator.serviceWorker.register('/sw.js', {
            scope: '/'
        });

        console.log('[PWA] Service worker registered successfully:', registration.scope);

        // Handle updates
        registration.addEventListener('updatefound', () => {
            const newWorker = registration.installing;

            if (newWorker) {
                newWorker.addEventListener('statechange', () => {
                    if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                        // New service worker available
                        console.log('[PWA] New service worker available. Reload to update.');

                        // Notify user about the update
                        if (window.confirm('A new version is available. Reload to update?')) {
                            newWorker.postMessage({ type: 'SKIP_WAITING' });
                            window.location.reload();
                        }
                    }
                });
            }
        });

        // Listen for controlling service worker changes
        navigator.serviceWorker.addEventListener('controllerchange', () => {
            console.log('[PWA] Service worker controller changed');
        });

        return registration;
    } catch (error) {
        console.error('[PWA] Service worker registration failed:', error);
        return null;
    }
}

/**
 * Unregister service worker (for development/testing)
 */
export async function unregisterServiceWorker(): Promise<boolean> {
    if (!('serviceWorker' in navigator)) {
        return false;
    }

    try {
        const registration = await navigator.serviceWorker.getRegistration();
        if (registration) {
            await registration.unregister();
            console.log('[PWA] Service worker unregistered');
            return true;
        }
        return false;
    } catch (error) {
        console.error('[PWA] Service worker unregistration failed:', error);
        return false;
    }
}

/**
 * Request permission for push notifications
 */
export async function requestNotificationPermission(): Promise<NotificationPermission> {
    if (!('Notification' in window)) {
        console.warn('[PWA] Notifications are not supported in this browser');
        return 'denied';
    }

    try {
        const permission = await Notification.requestPermission();
        console.log('[PWA] Notification permission:', permission);
        return permission;
    } catch (error) {
        console.error('[PWA] Notification permission request failed:', error);
        return 'denied';
    }
}

/**
 * Subscribe to push notifications
 */
export async function subscribeToPushNotifications(
    registration: ServiceWorkerRegistration
): Promise<PushSubscription | null> {
    try {
        const subscription = await registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(
                // Replace with your VAPID public key
                import.meta.env.VITE_VAPID_PUBLIC_KEY || ''
            )
        });

        console.log('[PWA] Push subscription successful');

        // Send subscription to backend
        await fetch('/api/notifications/subscribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(subscription)
        });

        return subscription;
    } catch (error) {
        console.error('[PWA] Push subscription failed:', error);
        return null;
    }
}

/**
 * Check if app is installed as PWA
 */
export function isPWAInstalled(): boolean {
    return window.matchMedia('(display-mode: standalone)').matches ||
        (window.navigator as any).standalone === true ||
        document.referrer.includes('android-app://');
}

/**
 * Prompt user to install PWA
 */
export function setupInstallPrompt() {
    let deferredPrompt: any = null;

    window.addEventListener('beforeinstallprompt', (e) => {
        // Prevent the mini-infobar from appearing
        e.preventDefault();

        // Save the event for later
        deferredPrompt = e;

        console.log('[PWA] Install prompt available');

        // Dispatch custom event that UI can listen to
        window.dispatchEvent(new CustomEvent('pwa-installable', { detail: { prompt: deferredPrompt } }));
    });

    window.addEventListener('appinstalled', () => {
        console.log('[PWA] App installed successfully');
        deferredPrompt = null;
    });

    return {
        showInstallPrompt: async () => {
            if (!deferredPrompt) {
                console.warn('[PWA] Install prompt not available');
                return false;
            }

            // Show the install prompt
            deferredPrompt.prompt();

            // Wait for user response
            const { outcome } = await deferredPrompt.userChoice;
            console.log(`[PWA] User response to install prompt: ${outcome}`);

            // Clear the deferred prompt
            deferredPrompt = null;

            return outcome === 'accepted';
        }
    };
}

// Helper function
function urlBase64ToUint8Array(base64String: string): BufferSource {
    const padding = '='.repeat((4 - base64String.length % 4) % 4);
    const base64 = (base64String + padding)
        .replace(/-/g, '+')
        .replace(/_/g, '/');

    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);

    for (let i = 0; i < rawData.length; ++i) {
        outputArray[i] = rawData.charCodeAt(i);
    }

    return outputArray as BufferSource;
}
