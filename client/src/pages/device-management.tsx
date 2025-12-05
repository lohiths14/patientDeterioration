import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { apiRequest } from "@/lib/queryClient";
import { Device, InsertDevice } from "@shared/schema";
import { Plus, Battery, BatteryCharging, BatteryWarning, Wifi, WifiOff } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function DeviceManagement() {
    const { toast } = useToast();
    const queryClient = useQueryClient();
    const [isAddOpen, setIsAddOpen] = useState(false);
    const [newDevice, setNewDevice] = useState<Partial<InsertDevice>>({
        type: "monitor",
        status: "offline",
    });

    const { data: devices } = useQuery<Device[]>({
        queryKey: ["/api/devices"],
    });

    const addDeviceMutation = useMutation({
        mutationFn: async (device: InsertDevice) => {
            await apiRequest("POST", "/api/devices", device);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["/api/devices"] });
            setIsAddOpen(false);
            toast({ title: "Device added successfully" });
            setNewDevice({ type: "monitor", status: "offline" });
        },
    });

    const updateStatusMutation = useMutation({
        mutationFn: async ({ id, status }: { id: string; status: string }) => {
            await apiRequest("PATCH", `/api/devices/${id}/status`, { status });
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["/api/devices"] });
            toast({ title: "Device status updated" });
        },
    });

    const handleAdd = () => {
        if (newDevice.name && newDevice.type) {
            addDeviceMutation.mutate(newDevice as InsertDevice);
        }
    };

    const getBatteryIcon = (level: number | null) => {
        if (level === null) return <Battery className="h-4 w-4 text-muted-foreground" />;
        if (level > 80) return <BatteryCharging className="h-4 w-4 text-green-500" />;
        if (level < 20) return <BatteryWarning className="h-4 w-4 text-red-500" />;
        return <Battery className="h-4 w-4" />;
    };

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <h1 className="text-3xl font-bold">IoT Device Management</h1>
                <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
                    <DialogTrigger asChild>
                        <Button>
                            <Plus className="mr-2 h-4 w-4" /> Add Device
                        </Button>
                    </DialogTrigger>
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle>Add New Device</DialogTitle>
                        </DialogHeader>
                        <div className="grid gap-4 py-4">
                            <div className="grid gap-2">
                                <label>Device Name</label>
                                <Input
                                    value={newDevice.name || ""}
                                    onChange={(e) => setNewDevice({ ...newDevice, name: e.target.value })}
                                    placeholder="e.g. Bed 1 Monitor"
                                />
                            </div>
                            <div className="grid gap-2">
                                <label>Type</label>
                                <Select
                                    value={newDevice.type}
                                    onValueChange={(val) => setNewDevice({ ...newDevice, type: val })}
                                >
                                    <SelectTrigger>
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="monitor">Vital Monitor</SelectItem>
                                        <SelectItem value="pump">Infusion Pump</SelectItem>
                                        <SelectItem value="ventilator">Ventilator</SelectItem>
                                        <SelectItem value="other">Other</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>
                        <Button onClick={handleAdd} disabled={!newDevice.name}>
                            Add Device
                        </Button>
                    </DialogContent>
                </Dialog>
            </div>

            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {devices?.map((device) => (
                    <Card key={device.id}>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">
                                {device.name}
                            </CardTitle>
                            {device.status === "online" ? (
                                <Wifi className="h-4 w-4 text-green-500" />
                            ) : (
                                <WifiOff className="h-4 w-4 text-muted-foreground" />
                            )}
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold capitalize">{device.type}</div>
                            <div className="flex items-center justify-between mt-4">
                                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                    {getBatteryIcon(device.batteryLevel)}
                                    {device.batteryLevel}% Battery
                                </div>
                                <Badge variant={device.status === "online" ? "default" : "secondary"}>
                                    {device.status}
                                </Badge>
                            </div>
                            <div className="mt-4 flex gap-2">
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="w-full"
                                    onClick={() =>
                                        updateStatusMutation.mutate({
                                            id: device.id,
                                            status: device.status === "online" ? "offline" : "online",
                                        })
                                    }
                                >
                                    Toggle Status
                                </Button>
                            </div>
                        </CardContent>
                    </Card>
                ))}
                {devices?.length === 0 && (
                    <div className="col-span-full text-center py-12 text-muted-foreground">
                        No devices found. Add one to get started.
                    </div>
                )}
            </div>
        </div>
    );
}
