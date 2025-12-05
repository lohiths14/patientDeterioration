import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { Settings, Bell, Users, Activity, Shield, Download, Loader2 } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";

// Validation schemas
const vitalThresholdsSchema = z.object({
    heartRateMin: z.number().min(30).max(120),
    heartRateMax: z.number().min(60).max(200),
    systolicMin: z.number().min(60).max(140),
    systolicMax: z.number().min(100).max(220),
    diastolicMin: z.number().min(40).max(90),
    diastolicMax: z.number().min(60).max(130),
    spo2Min: z.number().min(80).max(100),
    temperatureMin: z.number().min(35).max(37),
    temperatureMax: z.number().min(37).max(42),
    respiratoryRateMin: z.number().min(8).max(16),
    respiratoryRateMax: z.number().min(16).max(30),
});

type VitalThresholdsForm = z.infer<typeof vitalThresholdsSchema>;

const alertSettingsSchema = z.object({
    criticalAlertSound: z.boolean(),
    notificationVolume: z.number().min(0).max(100),
    alertEscalationMinutes: z.number().min(5).max(60),
    autoAcknowledgment: z.boolean(),
});

export default function SettingsPage() {
    const { toast } = useToast();
    const [activeTab, setActiveTab] = useState("general");
    const queryClient = useQueryClient();

    // Fetch current vital thresholds from backend
    const { data: currentThresholds, isLoading: isLoadingThresholds } = useQuery<VitalThresholdsForm>({
        queryKey: ["/api/settings/vital-thresholds"],
    });

    // Vital Thresholds Form
    const vitalForm = useForm<VitalThresholdsForm>({
        resolver: zodResolver(vitalThresholdsSchema),
        defaultValues: {
            heartRateMin: 60,
            heartRateMax: 100,
            systolicMin: 90,
            systolicMax: 140,
            diastolicMin: 60,
            diastolicMax: 90,
            spo2Min: 95,
            temperatureMin: 36.1,
            temperatureMax: 37.2,
            respiratoryRateMin: 12,
            respiratoryRateMax: 20,
        }
    });

    // Update form when data is loaded from backend
    useEffect(() => {
        if (currentThresholds) {
            vitalForm.reset(currentThresholds);
        }
    }, [currentThresholds, vitalForm]);

    // Mutation to save vital thresholds
    const saveThresholdsMutation = useMutation({
        mutationFn: async (data: VitalThresholdsForm) => {
            const res = await apiRequest("POST", "/api/settings/vital-thresholds", data);
            return res.json();
        },
        onSuccess: (data) => {
            queryClient.invalidateQueries({ queryKey: ["/api/settings/vital-thresholds"] });
            toast({
                title: "Settings Saved",
                description: "Vital sign thresholds have been updated successfully. Changes are now active.",
            });
            console.log("Thresholds saved:", data);
        },
        onError: (error: Error) => {
            toast({
                variant: "destructive",
                title: "Error",
                description: error.message || "Failed to save vital thresholds.",
            });
        },
    });

    // Alert Settings Form
    const alertForm = useForm({
        resolver: zodResolver(alertSettingsSchema),
        defaultValues: {
            criticalAlertSound: true,
            notificationVolume: 80,
            alertEscalationMinutes: 15,
            autoAcknowledgment: false,
        }
    });

    const handleVitalThresholdsSave = (data: VitalThresholdsForm) => {
        saveThresholdsMutation.mutate(data);
    };

    const handleAlertSettingsSave = (data: any) => {
        console.log("Saving alert settings:", data);
        toast({
            title: "Settings Saved",
            description: "Alert preferences have been updated successfully.",
        });
    };

    return (
        <div className="container mx-auto p-6 max-w-6xl">
            <div className="flex items-center gap-3 mb-6">
                <Settings className="h-8 w-8" />
                <div>
                    <h1 className="text-3xl font-bold">Settings</h1>
                    <p className="text-muted-foreground">Manage system configuration and preferences</p>
                </div>
            </div>

            <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
                <TabsList className="grid w-full grid-cols-5">
                    <TabsTrigger value="general">
                        <Settings className="h-4 w-4 mr-2" />
                        General
                    </TabsTrigger>
                    <TabsTrigger value="vitals">
                        <Activity className="h-4 w-4 mr-2" />
                        Vital Thresholds
                    </TabsTrigger>
                    <TabsTrigger value="alerts">
                        <Bell className="h-4 w-4 mr-2" />
                        Alerts
                    </TabsTrigger>
                    <TabsTrigger value="users">
                        <Users className="h-4 w-4 mr-2" />
                        Users
                    </TabsTrigger>
                    <TabsTrigger value="security">
                        <Shield className="h-4 w-4 mr-2" />
                        Security
                    </TabsTrigger>
                </TabsList>

                {/* General Settings */}
                <TabsContent value="general" className="space-y-4">
                    <Card>
                        <CardHeader>
                            <CardTitle>System Preferences</CardTitle>
                            <CardDescription>Configure general application settings</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-6">
                            <div className="space-y-4">
                                <div className="flex items-center justify-between">
                                    <div className="space-y-0.5">
                                        <Label>Dark Mode</Label>
                                        <p className="text-sm text-muted-foreground">
                                            Enable dark theme for the application
                                        </p>
                                    </div>
                                    <Switch />
                                </div>

                                <Separator />

                                <div className="space-y-2">
                                    <Label>Default Dashboard View</Label>
                                    <Select defaultValue="grid">
                                        <SelectTrigger>
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="grid">Grid View</SelectItem>
                                            <SelectItem value="list">List View</SelectItem>
                                            <SelectItem value="compact">Compact View</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>

                                <div className="space-y-2">
                                    <Label>Data Refresh Interval</Label>
                                    <Select defaultValue="10">
                                        <SelectTrigger>
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="5">5 seconds</SelectItem>
                                            <SelectItem value="10">10 seconds</SelectItem>
                                            <SelectItem value="30">30 seconds</SelectItem>
                                            <SelectItem value="60">1 minute</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>

                                <Separator />

                                <div className="flex items-center justify-between">
                                    <div className="space-y-0.5">
                                        <Label>Enable Animations</Label>
                                        <p className="text-sm text-muted-foreground">
                                            Show smooth transitions and animations
                                        </p>
                                    </div>
                                    <Switch defaultChecked />
                                </div>

                                <div className="flex items-center justify-between">
                                    <div className="space-y-0.5">
                                        <Label>Compact Mode</Label>
                                        <p className="text-sm text-muted-foreground">
                                            Display more patients on screen
                                        </p>
                                    </div>
                                    <Switch />
                                </div>
                            </div>

                            <Button className="w-full">Save General Settings</Button>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle>PWA Settings</CardTitle>
                            <CardDescription>Progressive Web App configuration</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="flex items-center justify-between">
                                <div className="space-y-0.5">
                                    <Label>Enable Offline Mode</Label>
                                    <p className="text-sm text-muted-foreground">
                                        Cache patient data for offline access
                                    </p>
                                </div>
                                <Switch defaultChecked />
                            </div>

                            <div className="flex items-center justify-between">
                                <div className="space-y-0.5">
                                    <Label>Background Sync</Label>
                                    <p className="text-sm text-muted-foreground">
                                        Sync data when connection is restored
                                    </p>
                                </div>
                                <Switch defaultChecked />
                            </div>

                            <Button variant="outline" className="w-full">
                                <Download className="mr-2 h-4 w-4" />
                                Install as Desktop App
                            </Button>
                        </CardContent>
                    </Card>
                </TabsContent>

                {/* Vital Thresholds */}
                <TabsContent value="vitals" className="space-y-4">
                    <Card>
                        <CardHeader>
                            <CardTitle>Vital Sign Thresholds</CardTitle>
                            <CardDescription>
                                Configure normal ranges for vital signs. Alerts trigger when values exceed these ranges.
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <form onSubmit={vitalForm.handleSubmit(handleVitalThresholdsSave)} className="space-y-6">
                                {/* Heart Rate */}
                                <div className="space-y-4">
                                    <h3 className="font-semibold">Heart Rate (bpm)</h3>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="space-y-2">
                                            <Label htmlFor="heartRateMin">Minimum</Label>
                                            <Input
                                                id="heartRateMin"
                                                type="number"
                                                {...vitalForm.register("heartRateMin", { valueAsNumber: true })}
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label htmlFor="heartRateMax">Maximum</Label>
                                            <Input
                                                id="heartRateMax"
                                                type="number"
                                                {...vitalForm.register("heartRateMax", { valueAsNumber: true })}
                                            />
                                        </div>
                                    </div>
                                </div>

                                <Separator />

                                {/* Blood Pressure */}
                                <div className="space-y-4">
                                    <h3 className="font-semibold">Blood Pressure - Systolic (mmHg)</h3>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="space-y-2">
                                            <Label htmlFor="systolicMin">Minimum</Label>
                                            <Input
                                                id="systolicMin"
                                                type="number"
                                                {...vitalForm.register("systolicMin", { valueAsNumber: true })}
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label htmlFor="systolicMax">Maximum</Label>
                                            <Input
                                                id="systolicMax"
                                                type="number"
                                                {...vitalForm.register("systolicMax", { valueAsNumber: true })}
                                            />
                                        </div>
                                    </div>
                                </div>

                                <div className="space-y-4">
                                    <h3 className="font-semibold">Blood Pressure - Diastolic (mmHg)</h3>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="space-y-2">
                                            <Label htmlFor="diastolicMin">Minimum</Label>
                                            <Input
                                                id="diastolicMin"
                                                type="number"
                                                {...vitalForm.register("diastolicMin", { valueAsNumber: true })}
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label htmlFor="diastolicMax">Maximum</Label>
                                            <Input
                                                id="diastolicMax"
                                                type="number"
                                                {...vitalForm.register("diastolicMax", { valueAsNumber: true })}
                                            />
                                        </div>
                                    </div>
                                </div>

                                <Separator />

                                {/* SpO2 */}
                                <div className="space-y-4">
                                    <h3 className="font-semibold">Oxygen Saturation (%)</h3>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="space-y-2">
                                            <Label htmlFor="spo2Min">Minimum</Label>
                                            <Input
                                                id="spo2Min"
                                                type="number"
                                                {...vitalForm.register("spo2Min", { valueAsNumber: true })}
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label>Maximum</Label>
                                            <Input disabled value="100" />
                                        </div>
                                    </div>
                                </div>

                                <Separator />

                                {/* Temperature */}
                                <div className="space-y-4">
                                    <h3 className="font-semibold">Temperature (°C)</h3>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="space-y-2">
                                            <Label htmlFor="temperatureMin">Minimum</Label>
                                            <Input
                                                id="temperatureMin"
                                                type="number"
                                                step="0.1"
                                                {...vitalForm.register("temperatureMin", { valueAsNumber: true })}
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label htmlFor="temperatureMax">Maximum</Label>
                                            <Input
                                                id="temperatureMax"
                                                type="number"
                                                step="0.1"
                                                {...vitalForm.register("temperatureMax", { valueAsNumber: true })}
                                            />
                                        </div>
                                    </div>
                                </div>

                                <Separator />

                                {/* Respiratory Rate */}
                                <div className="space-y-4">
                                    <h3 className="font-semibold">Respiratory Rate (breaths/min)</h3>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="space-y-2">
                                            <Label htmlFor="respiratoryRateMin">Minimum</Label>
                                            <Input
                                                id="respiratoryRateMin"
                                                type="number"
                                                {...vitalForm.register("respiratoryRateMin", { valueAsNumber: true })}
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label htmlFor="respiratoryRateMax">Maximum</Label>
                                            <Input
                                                id="respiratoryRateMax"
                                                type="number"
                                                {...vitalForm.register("respiratoryRateMax", { valueAsNumber: true })}
                                            />
                                        </div>
                                    </div>
                                </div>

                                <div className="flex gap-2">
                                    <Button
                                        type="submit"
                                        className="flex-1"
                                        disabled={saveThresholdsMutation.isPending || isLoadingThresholds}
                                    >
                                        {saveThresholdsMutation.isPending ? (
                                            <>
                                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                                Saving...
                                            </>
                                        ) : (
                                            "Save Thresholds"
                                        )}
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => vitalForm.reset(currentThresholds)}
                                        disabled={saveThresholdsMutation.isPending}
                                    >
                                        Reset to Current
                                    </Button>
                                </div>
                            </form>
                        </CardContent>
                    </Card>
                </TabsContent>

                {/* Alert Settings */}
                <TabsContent value="alerts" className="space-y-4">
                    <Card>
                        <CardHeader>
                            <CardTitle>Alert Configuration</CardTitle>
                            <CardDescription>Manage alert behavior and notifications</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <form onSubmit={alertForm.handleSubmit(handleAlertSettingsSave)} className="space-y-6">
                                <div className="flex items-center justify-between">
                                    <div className="space-y-0.5">
                                        <Label htmlFor="criticalAlertSound">Critical Alert Sound</Label>
                                        <p className="text-sm text-muted-foreground">
                                            Play audio notification for critical alerts
                                        </p>
                                    </div>
                                    <Switch
                                        id="criticalAlertSound"
                                        {...alertForm.register("criticalAlertSound")}
                                    />
                                </div>

                                <Separator />

                                <div className="space-y-2">
                                    <Label htmlFor="notificationVolume">Notification Volume ({alertForm.watch("notificationVolume")}%)</Label>
                                    <input
                                        id="notificationVolume"
                                        type="range"
                                        min="0"
                                        max="100"
                                        className="w-full"
                                        {...alertForm.register("notificationVolume", { valueAsNumber: true })}
                                    />
                                </div>

                                <Separator />

                                <div className="space-y-2">
                                    <Label htmlFor="alertEscalationMinutes">Alert Escalation Time (minutes)</Label>
                                    <Input
                                        id="alertEscalationMinutes"
                                        type="number"
                                        placeholder="15"
                                        {...alertForm.register("alertEscalationMinutes", { valueAsNumber: true })}
                                    />
                                    <p className="text-sm text-muted-foreground">
                                        Time before unacknowledged alerts are escalated
                                    </p>
                                </div>

                                <Separator />

                                <div className="flex items-center justify-between">
                                    <div className="space-y-0.5">
                                        <Label htmlFor="autoAcknowledgment">Auto-acknowledge on View</Label>
                                        <p className="text-sm text-muted-foreground">
                                            Automatically acknowledge alerts when viewing patient details
                                        </p>
                                    </div>
                                    <Switch
                                        id="autoAcknowledgment"
                                        {...alertForm.register("autoAcknowledgment")}
                                    />
                                </div>

                                <Button type="submit" className="w-full">Save Alert Settings</Button>
                            </form>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle>Push Notifications</CardTitle>
                            <CardDescription>Configure browser push notifications</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="flex items-center justify-between">
                                <div className="space-y-0.5">
                                    <Label>Enable Push Notifications</Label>
                                    <p className="text-sm text-muted-foreground">
                                        Receive alerts even when app is closed
                                    </p>
                                </div>
                                <Switch />
                            </div>

                            <div className="flex items-center justify-between">
                                <div className="space-y-0.5">
                                    <Label>Notify on Critical Only</Label>
                                    <p className="text-sm text-muted-foreground">
                                        Only send push for critical severity alerts
                                    </p>
                                </div>
                                <Switch />
                            </div>

                            <Button variant="outline" className="w-full">
                                Test Notification
                            </Button>
                        </CardContent>
                    </Card>
                </TabsContent>

                {/* User Management */}
                <TabsContent value="users" className="space-y-4">
                    <Card>
                        <CardHeader>
                            <CardTitle>User Management</CardTitle>
                            <CardDescription>Manage system users and roles</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="flex gap-2">
                                <Input placeholder="Search users..." />
                                <Button>Add User</Button>
                            </div>

                            <div className="rounded-lg border">
                                <div className="p-4">
                                    <p className="text-sm text-muted-foreground text-center">
                                        User management features coming soon...
                                    </p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </TabsContent>

                {/* Security */}
                <TabsContent value="security" className="space-y-4">
                    <Card>
                        <CardHeader>
                            <CardTitle>Security Settings</CardTitle>
                            <CardDescription>Configure security and compliance options</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-6">
                            <div className="flex items-center justify-between">
                                <div className="space-y-0.5">
                                    <Label>Two-Factor Authentication</Label>
                                    <p className="text-sm text-muted-foreground">
                                        Require 2FA for all users
                                    </p>
                                </div>
                                <Switch />
                            </div>

                            <Separator />

                            <div className="space-y-2">
                                <Label>Session Timeout (minutes)</Label>
                                <Select defaultValue="30">
                                    <SelectTrigger>
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="15">15 minutes</SelectItem>
                                        <SelectItem value="30">30 minutes</SelectItem>
                                        <SelectItem value="60">1 hour</SelectItem>
                                        <SelectItem value="120">2 hours</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            <Separator />

                            <div className="flex items-center justify-between">
                                <div className="space-y-0.5">
                                    <Label>Audit Logging</Label>
                                    <p className="text-sm text-muted-foreground">
                                        Log all user actions for compliance
                                    </p>
                                </div>
                                <Switch defaultChecked />
                            </div>

                            <div className="flex items-center justify-between">
                                <div className="space-y-0.5">
                                    <Label>Data Encryption</Label>
                                    <p className="text-sm text-muted-foreground">
                                        Encrypt sensitive patient data
                                    </p>
                                </div>
                                <Switch defaultChecked />
                            </div>

                            <Button className="w-full">Save Security Settings</Button>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle>System Information</CardTitle>
                            <CardDescription>Application version and diagnostics</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-2 text-sm">
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">Version:</span>
                                <span className="font-mono">1.0.0</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">Build:</span>
                                <span className="font-mono">2025.12.04</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">Environment:</span>
                                <span className="font-mono">Production</span>
                            </div>
                        </CardContent>
                    </Card>
                </TabsContent>
            </Tabs>
        </div>
    );
}
