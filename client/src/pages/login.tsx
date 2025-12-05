import { useState } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Activity, AlertCircle } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";

export default function Login() {
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const { login } = useAuth();
    const [, setLocation] = useLocation();
    const { toast } = useToast();

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        setIsLoading(true);
        setError(null);

        try {
            await login(username, password);
            toast({
                title: "Login successful",
                description: "Welcome back!",
            });
        } catch (err) {
            const errorMessage = err instanceof Error ? err.message : "Invalid credentials";
            setError(errorMessage);
            toast({
                variant: "destructive",
                title: "Login failed",
                description: errorMessage,
            });
        } finally {
            setIsLoading(false);
        }
    }

    return (
        <div className="min-h-screen flex items-center justify-center relative overflow-hidden bg-background">
            {/* Animated Background Elements */}
            <div className="absolute inset-0 w-full h-full bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-primary/20 via-background to-background pointer-events-none" />
            <div className="absolute -top-24 -left-24 w-96 h-96 bg-primary/30 rounded-full blur-3xl opacity-50 animate-pulse-glow" />
            <div className="absolute top-1/2 -right-24 w-64 h-64 bg-accent/30 rounded-full blur-3xl opacity-40 animate-pulse-glow delay-1000" />
            <div className="absolute -bottom-24 left-1/3 w-80 h-80 bg-indigo-500/20 rounded-full blur-3xl opacity-40 animate-pulse-glow delay-700" />

            <Card className="w-full max-w-md shadow-2xl border-white/10 bg-white/60 dark:bg-black/40 backdrop-blur-xl relative z-10 animate-fade-in">
                <CardHeader className="space-y-2 text-center pb-2">
                    <div className="flex justify-center mb-4">
                        <div className="p-4 bg-gradient-to-br from-primary to-indigo-600 rounded-2xl shadow-lg shadow-primary/30 animate-slide-in-from-top">
                            <Activity className="h-8 w-8 text-white" />
                        </div>
                    </div>
                    <CardTitle className="text-3xl font-bold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-primary to-indigo-600">
                        Welcome Back
                    </CardTitle>
                    <CardDescription className="text-base">
                        Sign in to the Patient Deterioration Predictor
                    </CardDescription>
                </CardHeader>
                <CardContent className="pt-6">
                    <form onSubmit={handleSubmit} className="space-y-5">
                        <div className="space-y-2">
                            <Label htmlFor="username">Username</Label>
                            <Input
                                id="username"
                                type="text"
                                placeholder="Enter your username"
                                value={username}
                                onChange={(e) => setUsername(e.target.value)}
                                required
                                disabled={isLoading}
                                className="bg-white/50 dark:bg-black/20"
                            />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="password">Password</Label>
                            <Input
                                id="password"
                                type="password"
                                placeholder="Enter your password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                required
                                disabled={isLoading}
                                className="bg-white/50 dark:bg-black/20"
                            />
                        </div>
                        {error && (
                            <Alert variant="destructive" className="animate-in fade-in-0 slide-in-from-top-1 border-destructive/50 bg-destructive/10">
                                <AlertCircle className="h-4 w-4" />
                                <AlertDescription>{error}</AlertDescription>
                            </Alert>
                        )}
                        <Button type="submit" className="w-full h-11 text-base shadow-lg shadow-primary/25" disabled={isLoading}>
                            {isLoading ? "Signing in..." : "Sign In"}
                        </Button>
                    </form>
                    <div className="mt-6 text-center text-sm">
                        <span className="text-muted-foreground">Don&apos;t have an account? </span>
                        <Button
                            variant="link"
                            className="p-0 h-auto font-semibold text-primary hover:text-primary/80"
                            onClick={() => setLocation("/register")}
                        >
                            Create Account
                        </Button>
                    </div>
                    <div className="mt-8 pt-6 border-t border-border/50 text-center">
                        <p className="text-xs text-muted-foreground mb-2">Demo Access</p>
                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-muted/50 border border-border/50 text-xs font-mono text-muted-foreground">
                            <span>admin</span>
                            <span className="text-border">/</span>
                            <span>admin123</span>
                        </div>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}
