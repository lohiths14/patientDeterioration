import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Pill, Plus, Check, X, Clock } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Medication, MedicationLog, InsertMedication, InsertMedicationLog } from "@shared/schema";
import { format } from "date-fns";

interface MedicationsProps {
    patientId: string;
}

export function Medications({ patientId }: MedicationsProps) {
    const { toast } = useToast();
    const queryClient = useQueryClient();
    const [isAddOpen, setIsAddOpen] = useState(false);

    const { data: medications, isLoading: isLoadingMeds } = useQuery<Medication[]>({
        queryKey: [`/api/patients/${patientId}/medications`],
    });

    const { data: logs } = useQuery<MedicationLog[]>({
        queryKey: [`/api/patients/${patientId}/medication-logs`],
    });

    const addMedicationMutation = useMutation({
        mutationFn: async (data: Omit<InsertMedication, "id">) => {
            const res = await apiRequest("POST", "/api/medications", data);
            return res.json();
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: [`/api/patients/${patientId}/medications`] });
            setIsAddOpen(false);
            toast({ title: "Medication added" });
        },
    });

    const logMedicationMutation = useMutation({
        mutationFn: async (data: Omit<InsertMedicationLog, "id">) => {
            const res = await apiRequest("POST", "/api/medication-logs", data);
            return res.json();
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: [`/api/patients/${patientId}/medication-logs`] });
            toast({ title: "Medication logged" });
        },
    });

    const handleAddMedication = (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const formData = new FormData(e.currentTarget);

        addMedicationMutation.mutate({
            patientId,
            name: formData.get("name") as string,
            dosage: formData.get("dosage") as string,
            frequency: formData.get("frequency") as string,
            startDate: new Date().toISOString(),
            active: true,
        });
    };

    const handleLogMedication = (medicationId: string, status: "taken" | "missed" | "refused") => {
        logMedicationMutation.mutate({
            medicationId,
            patientId,
            takenAt: new Date().toISOString(),
            givenBy: "Nurse", // TODO: Get from auth context
            status,
        });
    };

    if (isLoadingMeds) return <div>Loading medications...</div>;

    return (
        <Card>
            <CardHeader className="flex flex-row items-center justify-between">
                <div>
                    <CardTitle className="flex items-center gap-2">
                        <Pill className="h-5 w-5" />
                        Medications
                    </CardTitle>
                    <CardDescription>Track patient medications and administration</CardDescription>
                </div>
                <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
                    <DialogTrigger asChild>
                        <Button size="sm">
                            <Plus className="h-4 w-4 mr-2" />
                            Add Medication
                        </Button>
                    </DialogTrigger>
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle>Add New Medication</DialogTitle>
                        </DialogHeader>
                        <form onSubmit={handleAddMedication} className="space-y-4">
                            <div className="space-y-2">
                                <Label htmlFor="name">Medication Name</Label>
                                <Input id="name" name="name" required placeholder="e.g. Amoxicillin" />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="dosage">Dosage</Label>
                                <Input id="dosage" name="dosage" required placeholder="e.g. 500mg" />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="frequency">Frequency</Label>
                                <Select name="frequency" required>
                                    <SelectTrigger>
                                        <SelectValue placeholder="Select frequency" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="QD">Once daily (QD)</SelectItem>
                                        <SelectItem value="BID">Twice daily (BID)</SelectItem>
                                        <SelectItem value="TID">Three times daily (TID)</SelectItem>
                                        <SelectItem value="QID">Four times daily (QID)</SelectItem>
                                        <SelectItem value="PRN">As needed (PRN)</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <Button type="submit" className="w-full">Add Medication</Button>
                        </form>
                    </DialogContent>
                </Dialog>
            </CardHeader>
            <CardContent>
                <div className="space-y-6">
                    {medications?.map((med) => {
                        const lastLog = logs?.find(l => l.medicationId === med.id);
                        return (
                            <div key={med.id} className="flex items-center justify-between p-4 border rounded-lg">
                                <div>
                                    <h4 className="font-semibold">{med.name}</h4>
                                    <p className="text-sm text-muted-foreground">
                                        {med.dosage} • {med.frequency}
                                    </p>
                                    {lastLog && (
                                        <p className="text-xs text-muted-foreground mt-1">
                                            Last: {format(new Date(lastLog.takenAt), "MMM d, h:mm a")} ({lastLog.status})
                                        </p>
                                    )}
                                </div>
                                <div className="flex gap-2">
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        className="text-green-600 hover:text-green-700 hover:bg-green-50"
                                        onClick={() => handleLogMedication(med.id, "taken")}
                                    >
                                        <Check className="h-4 w-4 mr-1" />
                                        Given
                                    </Button>
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        className="text-red-600 hover:text-red-700 hover:bg-red-50"
                                        onClick={() => handleLogMedication(med.id, "missed")}
                                    >
                                        <X className="h-4 w-4 mr-1" />
                                        Missed
                                    </Button>
                                </div>
                            </div>
                        );
                    })}
                    {medications?.length === 0 && (
                        <div className="text-center text-muted-foreground py-4">
                            No medications prescribed
                        </div>
                    )}
                </div>
            </CardContent>
        </Card>
    );
}
