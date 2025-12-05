
import { fetch } from 'undici';

async function verifyAuth() {
    const baseUrl = 'http://localhost:5000';
    const username = `testuser_${Date.now()}`;
    const password = 'Password123!';
    const name = 'Test User';

    console.log(`Attempting to register user: ${username}`);

    try {
        // 1. Register
        const registerRes = await fetch(`${baseUrl}/api/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password, name, role: 'nurse' }),
        });

        if (!registerRes.ok) {
            const text = await registerRes.text();
            throw new Error(`Registration failed: ${registerRes.status} ${text}`);
        }

        const registeredUser = await registerRes.json();
        console.log('Registration successful:', registeredUser);

        // 2. Login
        console.log('Attempting to login...');
        // Note: In a real browser, cookies would be handled automatically. 
        // Here we just check if the endpoint accepts the credentials.
        // For session persistence in node we'd need a cookie jar, but for now let's just see if login returns 200.

        const loginRes = await fetch(`${baseUrl}/api/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password }),
        });

        if (!loginRes.ok) {
            const text = await loginRes.text();
            throw new Error(`Login failed: ${loginRes.status} ${text}`);
        }

        const loggedInUser = await loginRes.json();
        console.log('Login successful:', loggedInUser);

        console.log('VERIFICATION PASSED');

    } catch (error) {
        console.error('VERIFICATION FAILED:', error);
        process.exit(1);
    }
}

verifyAuth();
