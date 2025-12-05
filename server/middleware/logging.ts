import type { Request, Response, NextFunction } from 'express';
import { logger } from '../lib/logger';
import { captureException } from '../lib/sentry';
import { randomUUID } from 'crypto';

declare module 'express-serve-static-core' {
    interface Request {
        id?: string;
    }
}

// Request logging middleware with performance tracking
export const requestLogger = (req: Request, res: Response, next: NextFunction) => {
    // Generate unique request ID
    req.id = randomUUID();

    const startTime = Date.now();

    // Log incoming request
    logger.info('Incoming request', {
        requestId: req.id,
        method: req.method,
        path: req.path,
        query: req.query,
        ip: req.ip,
        userAgent: req.get('user-agent'),
    });

    // Capture original end function
    const originalEnd = res.end;

    // Override end function to log response with performance metrics
    res.end = function (this: any, chunk?: any, encoding?: any, callback?: any): any {
        const duration = Date.now() - startTime;

        logger.info('Request completed', {
            requestId: req.id,
            method: req.method,
            path: req.path,
            statusCode: res.statusCode,
            duration: `${duration}ms`,
        });

        // Call original end
        return originalEnd.call(this as any, chunk, encoding, callback);
    } as any;

    next();
};

// Error logging middleware with Sentry integration
export const errorLogger = (err: Error, req: Request, res: Response, next: NextFunction) => {
    // Log error with full context
    logger.error('Request error', {
        requestId: req.id,
        method: req.method,
        path: req.path,
        error: err.message,
        stack: err.stack,
        userId: (req.user as any)?.id,
    });

    // Send critical errors to Sentry
    captureException(err, {
        requestId: req.id,
        method: req.method,
        path: req.path,
        userId: (req.user as any)?.id,
    });

    next(err);
};
