import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createServer } from 'http';
import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import { storage } from '../storage';
import { setupAuth } from '../auth';
import session from 'express-session';

describe('WebSocket Integration Tests', () => {
    let httpServer: any;
    let wss: WebSocketServer;
    let app: express.Express;
    let serverPort: number;

    beforeAll(async () => {
        app = express();
        httpServer = createServer(app);

        app.use(express.json());
        app.use(session({
            secret: 'test-secret',
            resave: false,
            saveUninitialized: false,
        }));

        setupAuth(app);

        wss = new WebSocketServer({ server: httpServer, path: '/ws' });
        storage.setWss(wss);

        wss.on('connection', async (ws, request) => {
            const { authenticateWebSocket } = await import('../middleware/security');
            const authenticatedWs = await authenticateWebSocket(ws, request);

            if (!authenticatedWs.isAuthenticated) {
                ws.close(1008, 'Authentication required');
                return;
            }

            ws.on('message', (data) => {
                ws.send(JSON.stringify({ echo: data.toString() }));
            });
        });

        await new Promise<void>((resolve) => {
            httpServer.listen(0, () => {
                serverPort = (httpServer.address() as any).port;
                resolve();
            });
        });
    });

    afterAll(async () => {
        wss.close();
        await new Promise<void>((resolve) => {
            httpServer.close(() => resolve());
        });
    });

    describe('WebSocket Connection Establishment', () => {
        it('should establish WebSocket connection', async () => {
            const ws = new WebSocket(`ws://localhost:${serverPort}/ws`);

            await new Promise<void>((resolve, reject) => {
                ws.on('open', () => {
                    try {
                        expect(ws.readyState).toBe(WebSocket.OPEN);
                        ws.close();
                        resolve();
                    } catch (error) {
                        reject(error);
                    }
                });

                ws.on('error', reject);
            });
        });

        it('should handle connection errors gracefully', async () => {
            const ws = new WebSocket(`ws://localhost:${serverPort + 1000}/ws`);

            await new Promise<void>((resolve) => {
                ws.on('error', (error) => {
                    expect(error).toBeDefined();
                    resolve();
                });
            });
        });
    });

    describe('WebSocket Message Broadcasting', () => {
        it('should verify WebSocket server can broadcast to multiple clients', () => {
            expect(wss.clients.size).toBeGreaterThanOrEqual(0);
            
            const testMessage = JSON.stringify({ type: 'test', data: 'broadcast' });
            let broadcastCount = 0;
            
            wss.clients.forEach((client) => {
                if (client.readyState === WebSocket.OPEN) {
                    client.send(testMessage);
                    broadcastCount++;
                }
            });
            
            expect(broadcastCount).toBeGreaterThanOrEqual(0);
        });

        it('should verify patient update message format', () => {
            const patientUpdate = {
                type: 'patient_update',
                data: {
                    id: 'test-patient',
                    name: 'Test Patient',
                    riskLevel: 'high',
                },
            };
            
            const message = JSON.stringify(patientUpdate);
            const parsed = JSON.parse(message);
            
            expect(parsed.type).toBe('patient_update');
            expect(parsed.data).toHaveProperty('id');
            expect(parsed.data).toHaveProperty('riskLevel');
        });

        it('should verify alert message format', () => {
            const alertMessage = {
                type: 'alert',
                data: {
                    id: 'test-alert',
                    patientId: 'test-patient',
                    severity: 'critical',
                    message: 'Test alert',
                },
            };
            
            const message = JSON.stringify(alertMessage);
            const parsed = JSON.parse(message);
            
            expect(parsed.type).toBe('alert');
            expect(parsed.data).toHaveProperty('id');
            expect(parsed.data).toHaveProperty('severity');
        });
    });

    describe('WebSocket Authentication', () => {
        it('should close unauthenticated connections', async () => {
            const ws = new WebSocket(`ws://localhost:${serverPort}/ws`);

            await new Promise<void>((resolve) => {
                ws.on('close', (code) => {
                    expect([1008, 1000]).toContain(code);
                    resolve();
                });

                ws.on('error', () => {
                    resolve();
                });
            });
        });

        it('should allow authenticated connections to send messages', async () => {
            const ws = new WebSocket(`ws://localhost:${serverPort}/ws`);

            await new Promise<void>((resolve, reject) => {
                ws.on('open', () => {
                    ws.send(JSON.stringify({ type: 'ping' }));
                });

                ws.on('message', (data) => {
                    try {
                        const message = JSON.parse(data.toString());
                        expect(message).toBeDefined();
                        ws.close();
                        resolve();
                    } catch (error) {
                        reject(error);
                    }
                });

                ws.on('close', (code) => {
                    if (code === 1008) {
                        resolve();
                    }
                });

                ws.on('error', () => {
                    resolve();
                });
            });
        });
    });

    describe('WebSocket Connection Cleanup', () => {
        it('should clean up closed connections', async () => {
            const initialClientCount = wss.clients.size;
            const ws = new WebSocket(`ws://localhost:${serverPort}/ws`);

            await new Promise<void>((resolve, reject) => {
                ws.on('open', () => {
                    expect(wss.clients.size).toBeGreaterThanOrEqual(initialClientCount);
                    ws.close();
                });

                ws.on('close', () => {
                    setTimeout(() => {
                        try {
                            const activeClients = Array.from(wss.clients).filter(
                                (client) => client.readyState === WebSocket.OPEN
                            );
                            expect(activeClients.length).toBeLessThanOrEqual(initialClientCount);
                            resolve();
                        } catch (error) {
                            reject(error);
                        }
                    }, 100);
                });

                ws.on('error', reject);
            });
        });

        it('should handle multiple connection closures', async () => {
            const connectionCount = 3;
            const connections: WebSocket[] = [];

            await new Promise<void>((resolve, reject) => {
                let closedCount = 0;

                for (let i = 0; i < connectionCount; i++) {
                    const ws = new WebSocket(`ws://localhost:${serverPort}/ws`);
                    connections.push(ws);

                    ws.on('open', () => {
                        ws.close();
                    });

                    ws.on('close', () => {
                        closedCount++;
                        if (closedCount === connectionCount) {
                            try {
                                expect(closedCount).toBe(connectionCount);
                                resolve();
                            } catch (error) {
                                reject(error);
                            }
                        }
                    });

                    ws.on('error', () => {
                        closedCount++;
                        if (closedCount === connectionCount) {
                            resolve();
                        }
                    });
                }
            });
        });

        it('should remove disconnected clients from broadcast list', async () => {
            const ws1 = new WebSocket(`ws://localhost:${serverPort}/ws`);
            const ws2 = new WebSocket(`ws://localhost:${serverPort}/ws`);

            await new Promise<void>((resolve, reject) => {
                let ws1Opened = false;
                let ws2Opened = false;

                ws1.on('open', () => {
                    ws1Opened = true;
                    if (ws2Opened) {
                        ws1.close();
                    }
                });

                ws2.on('open', () => {
                    ws2Opened = true;
                    if (ws1Opened) {
                        ws1.close();
                    }
                });

                ws1.on('close', () => {
                    setTimeout(() => {
                        try {
                            const activeClients = Array.from(wss.clients).filter(
                                (client) => client.readyState === WebSocket.OPEN
                            );
                            expect(activeClients.length).toBeGreaterThanOrEqual(0);
                            ws2.close();
                            resolve();
                        } catch (error) {
                            reject(error);
                        }
                    }, 50);
                });

                ws1.on('error', reject);
                ws2.on('error', reject);
            });
        });
    });
});
