import winston from 'winston';
import path from 'path';
import { Sentry } from './sentry';

const logLevel = process.env.LOG_LEVEL || 'info';
const isProduction = process.env.NODE_ENV === 'production';

// Define structured log format with consistent fields
const logFormat = winston.format.combine(
    winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    winston.format.errors({ stack: true }),
    winston.format.splat(),
    winston.format.json()
);

// Console format for development
const consoleFormat = winston.format.combine(
    winston.format.colorize(),
    winston.format.timestamp({ format: 'HH:mm:ss' }),
    winston.format.printf(({ timestamp, level, message, ...meta }) => {
        let msg = `${timestamp} [${level}]: ${message}`;
        if (Object.keys(meta).length > 0) {
            msg += ` ${JSON.stringify(meta)}`;
        }
        return msg;
    })
);

// Custom Sentry transport for Winston
class SentryTransport extends winston.transports.Stream {
    constructor(opts?: any) {
        super(opts);
    }

    log(info: any, callback: () => void) {
        setImmediate(() => {
            this.emit('logged', info);
        });

        // Only send errors and critical logs to Sentry
        if (info.level === 'error' && process.env.SENTRY_DSN) {
            const error = info.error instanceof Error ? info.error : new Error(info.message);
            Sentry.captureException(error, {
                level: 'error',
                extra: {
                    ...info,
                    timestamp: info.timestamp,
                    requestId: info.requestId,
                    userId: info.userId,
                    method: info.method,
                    path: info.path,
                },
            });
        }

        callback();
    }
}

// Create logger instance with multiple transports
export const logger = winston.createLogger({
    level: logLevel,
    format: logFormat,
    defaultMeta: { service: 'patient-monitoring' },
    transports: [
        // Console transport - always enabled
        new winston.transports.Console({
            format: isProduction ? logFormat : consoleFormat,
        }),
    ],
});

// Add file transports with log rotation
if (isProduction) {
    // Error logs
    logger.add(
        new winston.transports.File({
            filename: 'logs/error.log',
            level: 'error',
            maxsize: 5242880, // 5MB
            maxFiles: 5,
            tailable: true,
        })
    );

    // Combined logs
    logger.add(
        new winston.transports.File({
            filename: 'logs/combined.log',
            maxsize: 5242880, // 5MB
            maxFiles: 5,
            tailable: true,
        })
    );

    // Exception logs
    logger.add(
        new winston.transports.File({
            filename: 'logs/exceptions.log',
            maxsize: 5242880, // 5MB
            maxFiles: 5,
            tailable: true,
        })
    );

    // Handle exceptions with file transport
    logger.exceptions.handle(
        new winston.transports.File({
            filename: 'logs/exceptions.log',
            maxsize: 5242880,
            maxFiles: 5,
        })
    );
}

// Add Sentry transport if DSN is configured
if (process.env.SENTRY_DSN) {
    logger.add(new SentryTransport({ level: 'error' }));
}

// Stream for Morgan HTTP logging
export const stream = {
    write: (message: string) => {
        logger.info(message.trim());
    },
};

// Helper functions for structured logging
export const logError = (message: string, error?: Error, meta?: Record<string, any>) => {
    logger.error(message, {
        error: error?.message,
        stack: error?.stack,
        ...meta,
    });
};

export const logInfo = (message: string, meta?: Record<string, any>) => {
    logger.info(message, meta);
};

export const logWarn = (message: string, meta?: Record<string, any>) => {
    logger.warn(message, meta);
};

export const logDebug = (message: string, meta?: Record<string, any>) => {
    logger.debug(message, meta);
};

// Log uncaught exceptions and unhandled rejections
if (isProduction) {
    process.on('unhandledRejection', (reason: any) => {
        logger.error('Unhandled Rejection:', { reason });
    });
} else {
    process.on('unhandledRejection', (reason: any) => {
        console.error('Unhandled Rejection:', reason);
    });
}

export default logger;
