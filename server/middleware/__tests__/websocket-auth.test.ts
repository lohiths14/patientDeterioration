import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import * as fc from 'fast-check';
import { WebSocket } from 'ws';
import { createServer, Server as HttpServer } from 'http';
import express, { Express } from 'express';
import { WebSocketServer } from 'ws';
import { authenticateWebSocket } from '../security';

describe('WebSocket Authentication Property Tests', () => {
  let app: Express;
  let server: HttpServer;
  let wss: WebSocketServer;
  let serverUrl: string;

  beforeAll(async () => {
    app = express();
    server = createServer(app);
    
    wss = new WebSocketServer({ server, path: '/ws' });
    
    wss.on('connection', async (ws, request) => {
      const authenticatedWs = await authenticateWebSocket(ws, request);
      
      if (!authenticatedWs.isAuthenticated) {
        ws.close(1008, 'Authentication required');
        return;
      }
      
      ws.on('message', (data) => {
        ws.send(`echo: ${data}`);
      });
    });

    await new Promise<void>((resolve) => {
      server.listen(0, () => {
        const address = server.address();
        if (address && typeof address !== 'string') {
          serverUrl = `ws://localhost:${address.port}/ws`;
        }
        resolve();
      });
    });
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => {
      wss.close(() => {
        server.close(() => resolve());
      });
    });
  });

  // Feature: production-readiness, Property 5: WebSocket authentication requirement
  it('Property 5: WebSocket connections without valid sessions are rejected', async () => {
    // Test that connections without session cookies are rejected
    await fc.assert(
      fc.asyncProperty(
        fc.constant({}), // No variation needed - just test the behavior
        async () => {
          return new Promise<void>((resolve) => {
            // Connect without any session cookie
            const ws = new WebSocket(serverUrl);
            
            let connectionClosed = false;
            let connectionOpened = false;

            ws.on('open', () => {
              connectionOpened = true;
              // If connection opens unexpectedly, close it
              setTimeout(() => {
                if (!connectionClosed) {
                  ws.close();
                }
              }, 50);
            });

            ws.on('close', (code, reason) => {
              connectionClosed = true;
              const closeReason = reason.toString();
              
              // Without session cookie, should be closed with authentication error
              // Code 1008 means policy violation (authentication required)
              // Code 1006 means abnormal closure (connection rejected before handshake)
              expect([1006, 1008]).toContain(code);
              if (code === 1008) {
                expect(closeReason).toContain('Authentication required');
              }
              
              // Connection should not have opened successfully
              if (connectionOpened) {
                // If it opened, it should have been closed immediately
                expect(code).toBe(1008);
              }
              
              resolve();
            });

            ws.on('error', () => {
              // Errors are expected for unauthenticated connections
              if (!connectionClosed) {
                connectionClosed = true;
                resolve();
              }
            });

            // Timeout to prevent hanging tests
            setTimeout(() => {
              if (!connectionClosed) {
                ws.close();
                connectionClosed = true;
                resolve();
              }
            }, 500);
          });
        }
      ),
      { numRuns: 50 }
    );
  }, 30000); // Increase timeout for property test
});
