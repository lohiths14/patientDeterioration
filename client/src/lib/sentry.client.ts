/**
 * Sentry Client Integration
 * Complete Sentry setup for React with error boundaries and performance monitoring
 */

import * as Sentry from "@sentry/react";

// Initialize Sentry for client-side error tracking
export function initSentry() {
    const dsn = import.meta.env.VITE_SENTRY_DSN;

    if (!dsn) {
        console.log("Sentry DSN not configured - error tracking disabled");
        return;
    }

    Sentry.init({
        dsn,
        environment: import.meta.env.MODE,

        // Performance monitoring
        integrations: [
            Sentry.browserTracingIntegration(),
            Sentry.replayIntegration({
                maskAllText: true, // HIPAA compliance - mask PHI
                blockAllMedia: true,
            }),
        ],

        // Performance settings
        tracesSampleRate: import.meta.env.MODE === "production" ? 0.1 : 1.0,

        // Session replay settings (for debugging)
        replaysSessionSampleRate: 0.1,
        replaysOnErrorSampleRate: 1.0,

        // Release tracking
        release: import.meta.env.VITE_APP_VERSION || "1.0.0",

        // Custom error filtering
        beforeSend(event, hint) {
            // Filter out known non-issues
            const error = hint.originalException;

            if (error instanceof Error) {
                // Ignore network errors from offline mode
                if (error.message.includes("NetworkError") ||
                    error.message.includes("Failed to fetch")) {
                    return null;
                }

                // Ignore cancelled requests
                if (error.name === "AbortError") {
                    return null;
                }
            }

            return event;
        },

        // Don't send events in development by default
        enabled: import.meta.env.MODE === "production",
    });

    console.log("Sentry initialized for error tracking");
}

// Error boundary component wrapper
export const SentryErrorBoundary = Sentry.ErrorBoundary;

// Performance transaction helpers
export function startTransaction(name: string, op: string = "navigation") {
    return Sentry.startInactiveSpan({
        name,
        op,
        forceTransaction: true,
    });
}

// Set user context for better error tracking
export function setUser(user: { id: string; username: string; role?: string }) {
    Sentry.setUser({
        id: user.id,
        username: user.username,
        role: user.role,
    });
}

// Clear user on logout
export function clearUser() {
    Sentry.setUser(null);
}

// Add breadcrumb for debugging
export function addBreadcrumb(
    category: string,
    message: string,
    level: Sentry.SeverityLevel = "info"
) {
    Sentry.addBreadcrumb({
        category,
        message,
        level,
    });
}

// Capture custom error with context
export function captureError(
    error: Error,
    context?: Record<string, unknown>
) {
    Sentry.captureException(error, {
        extra: context,
    });
}

// Capture message
export function captureMessage(
    message: string,
    level: Sentry.SeverityLevel = "info"
) {
    Sentry.captureMessage(message, level);
}

// Web vitals reporting
export function reportWebVitals() {
    if (typeof window !== "undefined" && "performance" in window) {
        // Core Web Vitals
        const observer = new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) {
                Sentry.setMeasurement(
                    entry.name,
                    entry.startTime,
                    "millisecond"
                );
            }
        });

        try {
            observer.observe({ type: "largest-contentful-paint", buffered: true });
            observer.observe({ type: "first-input", buffered: true });
            observer.observe({ type: "layout-shift", buffered: true });
        } catch {
            // Observer not supported
        }
    }
}
