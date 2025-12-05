import * as Sentry from '@sentry/node';

export function initializeSentry() {
    const dsn = process.env.SENTRY_DSN;

    if (!dsn) {
        // Note: Missing SENTRY_DSN is logged by config.ts at startup
        return;
    }

    const integrations: any[] = [];
    
    // Try to load profiling integration if available
    try {
        const { nodeProfilingIntegration } = require('@sentry/profiling-node');
        integrations.push(nodeProfilingIntegration());
    } catch (e) {
        // Profiling integration not available, continue without it
    }

    Sentry.init({
        dsn,
        environment: process.env.NODE_ENV || 'development',

        // Performance monitoring
        tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1.0,

        // Profiling
        profilesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1.0,

        integrations,

        // Filter sensitive data and unwanted events
        beforeSend(event, hint) {
            // Filter out health check requests
            if (event.request?.url?.includes('/api/health')) {
                return null;
            }

            // Remove sensitive data from event
            if (event.request?.headers) {
                // Remove authorization headers
                delete event.request.headers['authorization'];
                delete event.request.headers['cookie'];
                delete event.request.headers['x-csrf-token'];
            }

            // Remove sensitive data from request body
            if (event.request?.data) {
                const data = typeof event.request.data === 'string' 
                    ? JSON.parse(event.request.data) 
                    : event.request.data;
                
                // Remove password fields
                if (data.password) {
                    data.password = '[REDACTED]';
                }
                if (data.token) {
                    data.token = '[REDACTED]';
                }
                
                event.request.data = typeof event.request.data === 'string'
                    ? JSON.stringify(data)
                    : data;
            }

            // Remove sensitive data from extra context
            if (event.extra) {
                if (event.extra.password) {
                    event.extra.password = '[REDACTED]';
                }
                if (event.extra.token) {
                    event.extra.token = '[REDACTED]';
                }
            }

            return event;
        },
    });

    // Sentry initialization is logged by config.ts
}

// Helper function to capture exceptions with context
export function captureException(error: Error, context?: Record<string, any>) {
    if (!process.env.SENTRY_DSN) {
        return;
    }

    Sentry.captureException(error, {
        extra: context,
    });
}

// Helper function to capture messages
export function captureMessage(message: string, level: 'info' | 'warning' | 'error' = 'info') {
    if (!process.env.SENTRY_DSN) {
        return;
    }

    Sentry.captureMessage(message, level);
}

export { Sentry };
