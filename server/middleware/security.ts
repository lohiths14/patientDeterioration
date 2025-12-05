import cors from 'cors';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import type { Request, Response, NextFunction } from 'express';

// CORS configuration
export const corsMiddleware = cors({
    origin: (origin, callback) => {
        const allowedOrigins = process.env.ALLOWED_ORIGINS
            ? process.env.ALLOWED_ORIGINS.split(',')
            : ['http://localhost:3000', 'http://localhost:5000'];

        // Allow requests with no origin (mobile apps, Postman, etc.)
        if (!origin || allowedOrigins.includes(origin)) {
            callback(null, true);
        } else {
            callback(new Error('Not allowed by CORS'));
        }
    },
    credentials: true,
    optionsSuccessStatus: 200,
});

// Rate limiting middleware
export const rateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: process.env.NODE_ENV === 'production' ? 100 : 1000, // Higher limit in development
    message: 'Too many requests from this IP, please try again later.',
    standardHeaders: true,
    legacyHeaders: false,
    // Skip rate limiting for health checks and in development
    skip: (req) => req.path === '/api/health' || process.env.NODE_ENV !== 'production',
});

// Stricter rate limiting for AI endpoints
export const aiRateLimiter = rateLimit({
    windowMs: 60 * 60 * 1000, // 1 hour
    max: 20, // Limit to 20 AI requests per hour
    message: 'AI request limit exceeded. Please try again later.',
    standardHeaders: true,
    legacyHeaders: false,
});

// Helmet security headers
export const helmetMiddleware = helmet({
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'"], // Needed for React dev mode
            styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
            fontSrc: ["'self'", 'https://fonts.gstatic.com'],
            imgSrc: ["'self'", 'data:', 'https:'],
            connectSrc: ["'self'", 'ws:', 'wss:'], // Allow WebSocket connections
        },
    },
    crossOriginEmbedderPolicy: false, // Disable for now to avoid breaking embedded content
});

// Input sanitization middleware
export const sanitizeInput = (req: Request, res: Response, next: NextFunction) => {
    // Sanitize string inputs to prevent XSS
    const sanitizeValue = (value: any): any => {
        if (typeof value === 'string') {
            // Remove potential script tags and dangerous characters
            return value
                .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
                .replace(/javascript:/gi, '')
                .replace(/on\w+=/gi, '')
                .trim();
        }
        if (typeof value === 'object' && value !== null) {
            const sanitized: any = Array.isArray(value) ? [] : {};
            for (const key in value) {
                sanitized[key] = sanitizeValue(value[key]);
            }
            return sanitized;
        }
        return value;
    };

    if (req.body) {
        req.body = sanitizeValue(req.body);
    }
    if (req.query) {
        req.query = sanitizeValue(req.query);
    }
    if (req.params) {
        req.params = sanitizeValue(req.params);
    }

    next();
};

// CSRF protection setup (note: requires cookie-parser and session middleware)
import csurf from 'csurf';

export const csrfProtection = csurf({
    cookie: {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
    },
});

// Middleware to attach CSRF token to response
export const attachCsrfToken = (req: Request, res: Response, next: NextFunction) => {
    res.locals.csrfToken = req.csrfToken ? req.csrfToken() : undefined;
    next();
};

// WebSocket authentication
import type { IncomingMessage } from 'http';
import type { WebSocket } from 'ws';
import { parse as parseCookie } from 'cookie';
import { storage } from '../storage';

export interface AuthenticatedWebSocket extends WebSocket {
    userId?: number;
    isAuthenticated: boolean;
}

export async function authenticateWebSocket(
    ws: WebSocket,
    request: IncomingMessage
): Promise<AuthenticatedWebSocket> {
    const authenticatedWs = ws as AuthenticatedWebSocket;
    authenticatedWs.isAuthenticated = false;

    try {
        // Parse cookies from the request
        const cookies = request.headers.cookie ? parseCookie(request.headers.cookie) : {};
        
        // Extract session ID from cookie
        // The cookie name format is typically 'connect.sid' for express-session
        const sessionCookie = cookies['connect.sid'];
        
        if (!sessionCookie) {
            return authenticatedWs;
        }

        // Decode the session cookie (express-session uses signed cookies with format s:sessionId.signature)
        const sessionId = sessionCookie.startsWith('s:') 
            ? sessionCookie.slice(2).split('.')[0] 
            : sessionCookie;

        // Validate the session with the session store
        return new Promise((resolve) => {
            storage.sessionStore.get(sessionId, (err, session) => {
                if (err || !session) {
                    // Session not found or error - not authenticated
                    resolve(authenticatedWs);
                    return;
                }

                // Session exists and is valid
                authenticatedWs.isAuthenticated = true;
                
                // Extract user ID from session if available
                if (session.passport && session.passport.user) {
                    authenticatedWs.userId = session.passport.user;
                }

                resolve(authenticatedWs);
            });
        });
    } catch (error) {
        console.error('WebSocket authentication error:', error);
        return authenticatedWs;
    }
}
