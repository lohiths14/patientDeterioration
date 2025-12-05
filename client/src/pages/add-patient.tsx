import { useState } from "react";
import { useLocation } from "wouter";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { UserPlus } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { InsertPatient } from "@shared/schema";

export default function AddPatient() {
    const [, setLocation] = useLocation();
    const { toast } = useToast();
    const queryClient = useQueryClient();
    const [isLoading, setIsLoading] = useState(false);

    const [formData, setFormData] = useState<Partial<InsertPatient>>({
        name: "",
        age: 0,
        gender: "male",
        roomNumber: "",
        ward: "General Ward A",
        diagnosis: "",
        admissionDate: new Date().toISOString().split('T')[0],
    });

    const mutation = useMutation({
        mutationFn: async (data: InsertPatient) => {
            const res = await apiRequest("POST", "/api/patients", data);
            return res.json();
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["/api/patients"] });
            toast({
                title: "Patient registered",
                description: "New patient has been successfully added.",
            });
            setLocation("/");
        },
        onError: (error) => {
            toast({
                variant: "destructive",
                title: "Registration failed",
                description: error instanceof Error ? error.message : "Could not register patient",
            });
        },
    });

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsLoading(true);

        try {
            // Ensure age is a number
            const dataToSubmit = {
                ...formData,
                age: Number(formData.age),
                // Default values for required fields not in form
                riskLevel: "low",
                riskScore: 0,
                currentVitals: {
                    heartRate: 80,
                    bloodPressureSystolic: 120,
                    bloodPressureDiastolic: 80,
                    oxygenSaturation: 98,
                    temperature: 37,
                    respiratoryRate: 16,
                    timestamp: new Date().toISOString()
                },
                vitalsHistory: []
            };

            await mutation.mutateAsync(dataToSubmit as InsertPatient);
        } catch (error) {
            // Error handled in mutation callback
        } finally {
            setIsLoading(false);
        }
    };

    const handleChange = (field: keyof InsertPatient, value: string | number) => {
        setFormData(prev => ({ ...prev, [field]: value }));
    };

    return (
        <div className="container mx-auto py-8 px-4 max-w-2xl">
            <Card>
                <CardHeader>
                    <div className="flex items-center gap-2 mb-2">
                        <div className="p-2 bg-primary/10 rounded-full">
                            <UserPlus className="h-6 w-6 text-primary" />
                        </div>
                        <CardTitle className="text-2xl">Register New Patient</CardTitle>
                    </div>
                    <CardDescription>Enter patient details to start monitoring</CardDescription>
                </CardHeader>
                <CardContent>
                    <form onSubmit={handleSubmit} className="space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="space-y-2">
                                <Label htmlFor="name">Full Name</Label>
                                <Input
                                    id="name"
                                    placeholder="John Doe"
                                    value={formData.name}
                                    onChange={(e) => handleChange("name", e.target.value)}
                                    required
                                />
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="age">Age</Label>
                                <Input
                                    id="age"
                                    type="number"
                                    min="0"
                                    max="120"
                                    value={formData.age || ""}
                                    onChange={(e) => handleChange("age", parseInt(e.target.value))}
                                    required
                                />
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="gender">Gender</Label>
                                <Select
                                    value={formData.gender}
                                    onValueChange={(value) => handleChange("gender", value)}
                                >
                                    <SelectTrigger id="gender">
                                        <SelectValue placeholder="Select gender" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="male">Male</SelectItem>
                                        <SelectItem value="female">Female</SelectItem>
                                        <SelectItem value="other">Other</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="admissionDate">Admission Date</Label>
                                <Input
                                    id="admissionDate"
                                    type="date"
                                    value={formData.admissionDate}
                                    onChange={(e) => handleChange("admissionDate", e.target.value)}
                                    required
                                />
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="ward">Ward</Label>
                                <Select
                                    value={formData.ward}
                                    onValueChange={(value) => handleChange("ward", value)}
                                >
                                    <SelectTrigger id="ward">
                                        <SelectValue placeholder="Select ward" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="ICU">ICU</SelectItem>
                                        <SelectItem value="CCU">CCU</SelectItem>
                                        <SelectItem value="General Ward A">General Ward A</SelectItem>
                                        <SelectItem value="General Ward B">General Ward B</SelectItem>
                                        <SelectItem value="Surgical Ward">Surgical Ward</SelectItem>
                                        <SelectItem value="Emergency">Emergency</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="roomNumber">Room Number</Label>
                                <Input
                                    id="roomNumber"
                                    placeholder="101"
                                    value={formData.roomNumber}
                                    onChange={(e) => handleChange("roomNumber", e.target.value)}
                                    required
                                />
                            </div>
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="diagnosis">Diagnosis</Label>
                            <Input
                                id="diagnosis"
                                placeholder="e.g. Acute Pneumonia"
                                value={formData.diagnosis}
                                onChange={(e) => handleChange("diagnosis", e.target.value)}
                                required
                            />
                        </div>

                        <div className="flex justify-end gap-4 pt-4">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setLocation("/")}
                                disabled={isLoading}
                            >
                                Cancel
                            </Button>
                            <Button type="submit" disabled={isLoading}>
                                {isLoading ? "Registering..." : "Register Patient"}
                            </Button>
                        </div>
                    </form>
                </CardContent>
            </Card>
        </div>
    );
}
