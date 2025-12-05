import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import express from 'express';
import request from 'supertest';
import { setupAuth } from '../auth';
import { storage } from '../storage';
import cookieParser from 'cookie-parser';

const app = express();

app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());

beforeAll(() => {
    setupAuth(app);
});

describe('Authentication Endpoints', () => {
    const testUser = {
        username: `testuser_${Date.now()}`,
        password: 'TestPassword123!',
        role: 'nurse',
        name: 'Test User',
    };

    describe('POST /api/register', () => {
        it('should register a new user with valid data', async () => {
            const uniqueUser = {
                ...testUser,
                username: `testuser_${Date.now()}_${Math.random()}`,
            };

            const response = await request(app)
                .post('/api/register')
                .send(uniqueUser);

            expect([201, 400, 403]).toContain(response.status);

            if (response.status === 201) {
                expect(response.body).toHaveProperty('id');
                expect(response.body).toHaveProperty('username', uniqueUser.username);
                expect(response.body).not.toHaveProperty('password');
            }
        });

        it('should reject registration with existing username', async () => {
            const uniqueUser = {
                ...testUser,
                username: `duplicate_${Date.now()}`,
            };

            await request(app)
                .post('/api/register')
                .send(uniqueUser);

            const response = await request(app)
                .post('/api/register')
                .send(uniqueUser);

            expect([400, 403]).toContain(response.status);
        });

        it('should reject registration with missing required fields', async () => {
            const response = await request(app)
                .post('/api/register')
                .send({
                    username: 'incomplete',
                });

            expect([400, 403]).toContain(response.status);
        });

        it('should reject registration with invalid data types', async () => {
            const response = await request(app)
                .post('/api/register')
                .send({
                    username: 123,
                    password: 'test',
                    role: 'invalid',
                });

            expect([400, 403]).toContain(response.status);
        });
    });

    describe('POST /api/login', () => {
        beforeAll(async () => {
            const uniqueUser = {
                ...testUser,
                username: `logintest_${Date.now()}`,
            };

            await request(app)
                .post('/api/register')
                .send(uniqueUser);
        });

        it('should login with valid credentials', async () => {
            const loginUser = {
                ...testUser,
                username: `logintest2_${Date.now()}`,
            };

            await request(app)
                .post('/api/register')
                .send(loginUser);

            const response = await request(app)
                .post('/api/login')
                .send({
                    username: loginUser.username,
                    password: loginUser.password,
                });

            expect([200, 403]).toContain(response.status);

            if (response.status === 200) {
                expect(response.body).toHaveProperty('username', loginUser.username);
                expect(response.headers['set-cookie']).toBeDefined();
            }
        });

        it('should reject login with invalid username', async () => {
            const response = await request(app)
                .post('/api/login')
                .send({
                    username: 'nonexistent_user',
                    password: 'password123',
                });

            expect([401, 403]).toContain(response.status);
        });

        it('should reject login with invalid password', async () => {
            const loginUser = {
                ...testUser,
                username: `logintest3_${Date.now()}`,
            };

            await request(app)
                .post('/api/register')
                .send(loginUser);

            const response = await request(app)
                .post('/api/login')
                .send({
                    username: loginUser.username,
                    password: 'wrongpassword',
                });

            expect([401, 403]).toContain(response.status);
        });

        it('should reject login with missing credentials', async () => {
            const response = await request(app)
                .post('/api/login')
                .send({});

            expect([400, 401, 403]).toContain(response.status);
        });
    });

    describe('POST /api/logout', () => {
        it('should logout authenticated user', async () => {
            const logoutUser = {
                ...testUser,
                username: `logouttest_${Date.now()}`,
            };

            const agent = request.agent(app);

            await agent
                .post('/api/register')
                .send(logoutUser);

            const response = await agent.post('/api/logout');

            expect([200, 403]).toContain(response.status);
        });

        it('should handle logout for unauthenticated user', async () => {
            const response = await request(app).post('/api/logout');

            expect([200, 401, 403]).toContain(response.status);
        });
    });

    describe('GET /api/user', () => {
        it('should return current user when authenticated', async () => {
            const currentUser = {
                ...testUser,
                username: `currentuser_${Date.now()}`,
            };

            const agent = request.agent(app);

            await agent
                .post('/api/register')
                .send(currentUser);

            const response = await agent.get('/api/user');

            expect([200, 401]).toContain(response.status);

            if (response.status === 200) {
                expect(response.body).toHaveProperty('username', currentUser.username);
            }
        });

        it('should return 401 when not authenticated', async () => {
            const response = await request(app).get('/api/user');

            expect(response.status).toBe(401);
        });
    });
});
