import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { useLocation } from "wouter";

interface User {
    id: number;
    username: string;
    name: string;
    role: string;
}

interface AuthContextType {
    user: User | null;
    login: (username: string, password: string) => Promise<void>;
    register: (username: string, password: string, name: string, role: string) => Promise<void>;
    logout: () => Promise<void>;
    isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<User | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [, setLocation] = useLocation();

    // Check if user is already logged in
    useEffect(() => {
        checkAuth();
    }, []);

    async function checkAuth() {
        try {
            const response = await fetch("/api/user", {
                credentials: "include",
            });
            if (response.ok) {
                const userData = await response.json();
                setUser(userData);
            }
        } catch (error) {
            console.error("Auth check failed:", error);
        } finally {
            setIsLoading(false);
        }
    }

    async function login(username: string, password: string) {
        const response = await fetch("/api/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ username, password }),
            credentials: "include",
        });

        if (!response.ok) {
            // Parse error response for more specific messaging
            let errorMessage = "Login failed";
            try {
                const errorData = await response.text();
                if (response.status === 401) {
                    errorMessage = "Invalid username or password. Please check your credentials and try again.";
                } else if (response.status === 429) {
                    errorMessage = "Too many login attempts. Please wait a moment and try again.";
                } else if (response.status >= 500) {
                    errorMessage = "Server error. Please try again later.";
                } else if (errorData) {
                    errorMessage = errorData;
                }
            } catch {
                // Use default message if parsing fails
            }
            throw new Error(errorMessage);
        }

        const userData = await response.json();
        setUser(userData);
        setLocation("/");
    }

    async function register(username: string, password: string, name: string, role: string) {
        const response = await fetch("/api/register", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ username, password, name, role }),
            credentials: "include",
        });

        if (!response.ok) {
            const error = await response.text();
            throw new Error(error || "Registration failed");
        }

        const userData = await response.json();
        setUser(userData);
        setLocation("/");
    }

    async function logout() {
        await fetch("/api/logout", {
            method: "POST",
            credentials: "include",
        });
        setUser(null);
        setLocation("/login");
    }

    return (
        <AuthContext.Provider value={{ user, login, register, logout, isLoading }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error("useAuth must be used within an AuthProvider");
    }
    return context;
}
