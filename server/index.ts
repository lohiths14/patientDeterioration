import express, { type Request, Response, NextFunction } from "express";
import { registerRoutes } from "./routes";
import { serveStatic } from "./static";
import { createServer } from "http";
import { WebSocketServer } from "ws";
import { storage } from "./storage";
import cookieParser from "cookie-parser";
import {
  helmetMiddleware,
  corsMiddleware,
  rateLimiter,
  sanitizeInput,
  csrfProtection,
  attachCsrfToken,
} from "./middleware/security";
import { requestLogger, errorLogger } from "./middleware/logging";
import { initializeSentry } from "./lib/sentry";
import { logConfigStatus } from "./lib/config";

// Log configuration status at startup
logConfigStatus();

// Initialize Sentry error tracking
initializeSentry();

const app = express();
const httpServer = createServer(app);

declare module "http" {
  interface IncomingMessage {
    rawBody: unknown;
  }
}

// Security middleware - must be first
app.use(helmetMiddleware);
app.use(corsMiddleware);
app.use(rateLimiter);

// Cookie parser for CSRF protection
app.use(cookieParser());

app.use(
  express.json({
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  }),
);

app.use(express.urlencoded({ extended: false }));

// Input sanitization after body parsing
app.use(sanitizeInput);

// Request logging middleware - after security, before routes
app.use(requestLogger);

export function log(message: string, source = "express") {
  const formattedTime = new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });

  console.log(`${formattedTime} [${source}] ${message}`);
}

import { setupAuth, initializeDemoUser } from "./auth";

(async () => {
  setupAuth(app);

  // Initialize demo user for testing
  await initializeDemoUser();

  // CSRF token endpoint - must be after session setup
  app.get("/api/csrf-token", csrfProtection, attachCsrfToken, (req, res) => {
    res.json({ csrfToken: res.locals.csrfToken });
  });

  await registerRoutes(httpServer, app);

  // Error logging middleware - before error handler
  app.use(errorLogger);

  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";

    res.status(status).json({ message });
    throw err;
  });

  // Set up WebSocket server for application real-time updates BEFORE Vite
  // This ensures proper upgrade handling order
  const wss = new WebSocketServer({ noServer: true });
  storage.setWss(wss);

  wss.on("connection", async (ws, request) => {
    // Authenticate WebSocket connection
    const { authenticateWebSocket } = await import("./middleware/security");
    const authenticatedWs = await authenticateWebSocket(ws, request);

    if (!authenticatedWs.isAuthenticated) {
      log("Unauthenticated WebSocket connection attempt - closing");
      ws.close(1008, "Authentication required");
      return;
    }

    log("New authenticated WebSocket connection established");
    ws.on("close", () => log("WebSocket connection closed"));
  });

  // Handle WebSocket upgrades - only handle /ws path for application WebSocket
  // Other paths (like /vite-hmr) are handled by Vite's internal upgrade handler
  httpServer.on("upgrade", (request, socket, head) => {
    const pathname = request.url ? new URL(request.url, `http://${request.headers.host}`).pathname : "";
    
    if (pathname === "/ws") {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit("connection", ws, request);
      });
    }
    // Don't handle other paths - let Vite's HMR handle /vite-hmr
    // Important: Don't destroy the socket for unhandled paths
  });

  // Setup Vite in development AFTER WebSocket upgrade handler is registered
  // This allows Vite to add its own upgrade handler for HMR
  if (process.env.NODE_ENV === "production") {
    serveStatic(app);
  } else {
    const { setupVite } = await import("./vite");
    await setupVite(httpServer, app);
  }

  // ALWAYS serve the app on the port specified in the environment variable PORT
  // Other ports are firewalled. Default to 5000 if not specified.
  // this serves both the API and the client.
  // It is the only port that is not firewalled.
  const port = parseInt(process.env.PORT || "5000", 10);
  httpServer.listen(
    {
      port,
      host: "0.0.0.0",
    },
    () => {
      log(`serving on port ${port}`);
    },
  );
})();
