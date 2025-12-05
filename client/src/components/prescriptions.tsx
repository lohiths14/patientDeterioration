import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { FileText, Plus } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Prescription, InsertPrescription } from "@shared/schema";
import { format } from "date-fns";

interface PrescriptionsProps {
    patientId: string;
}

export function Prescriptions({ patientId }: PrescriptionsProps) {
    const { toast } = useToast();
    const queryClient = useQueryClient();
    const [isAddOpen, setIsAddOpen] = useState(false);

    const { data: prescriptions, isLoading } = useQuery<Prescription[]>({
        queryKey: [`/api/patients/${patientId}/prescriptions`],
    });

    const addPrescriptionMutation = useMutation({
        mutationFn: async (data: Omit<InsertPrescription, "id">) => {
            const res = await apiRequest("POST", "/api/prescriptions", data);
            return res.json();
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: [`/api/patients/${patientId}/prescriptions`] });
            setIsAddOpen(false);
            toast({ title: "Prescription added" });
        },
    });

    const handleAddPrescription = (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const formData = new FormData(e.currentTarget);

        addPrescriptionMutation.mutate({
            patientId,
            doctorName: formData.get("doctorName") as string,
            medicationDetails: formData.get("medicationDetails") as string,
            instructions: formData.get("instructions") as string,
            date: new Date().toISOString(),
        });
    };

    if (isLoading) return <div>Loading prescriptions...</div>;

    return (
        <Card>
            <CardHeader className="flex flex-row items-center justify-between">
                <div>
                    <CardTitle className="flex items-center gap-2">
                        <FileText className="h-5 w-5" />
                        Prescriptions
                    </CardTitle>
                    <CardDescription>Manage doctor prescriptions</CardDescription>
                </div>
                <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
                    <DialogTrigger asChild>
                        <Button size="sm">
                            <Plus className="h-4 w-4 mr-2" />
                            New Prescription
                        </Button>
                    </DialogTrigger>
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle>Add New Prescription</DialogTitle>
                        </DialogHeader>
                        <form onSubmit={handleAddPrescription} className="space-y-4">
                            <div className="space-y-2">
                                <Label htmlFor="doctorName">Doctor Name</Label>
                                <Input id="doctorName" name="doctorName" required placeholder="Dr. Smith" />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="medicationDetails">Medication Details</Label>
                                <Input id="medicationDetails" name="medicationDetails" required placeholder="Medication name and strength" />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="instructions">Instructions</Label>
                                <Textarea id="instructions" name="instructions" required placeholder="Dosing instructions and notes" />
                            </div>
                            <Button type="submit" className="w-full">Save Prescription</Button>
                        </form>
                    </DialogContent>
                </Dialog>
            </CardHeader>
            <CardContent>
                <div className="space-y-4">
                    {prescriptions?.map((prescription) => (
                        <div key={prescription.id} className="p-4 border rounded-lg space-y-2">
                            <div className="flex justify-between items-start">
                                <h4 className="font-semibold">{prescription.medicationDetails}</h4>
                                <span className="text-xs text-muted-foreground">
                                    {format(new Date(prescription.date), "MMM d, yyyy")}
                                </span>
                            </div>
                            <p className="text-sm text-muted-foreground">
                                Prescribed by: {prescription.doctorName}
                            </p>
                            <div className="bg-muted p-2 rounded text-sm">
                                {prescription.instructions}
                            </div>
                        </div>
                    ))}
                    {prescriptions?.length === 0 && (
                        <div className="text-center text-muted-foreground py-4">
                            No prescriptions found
                        </div>
                    )}
                </div>
            </CardContent>
        </Card>
    );
}
