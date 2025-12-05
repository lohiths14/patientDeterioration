import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { FileText, Download, Clock } from "lucide-react";
import { generateShiftHandoffReport } from "@/lib/shift-handoff";
import type { Patient, Alert } from "@shared/schema";

const SHIFT_TYPES = [
    { value: "day", label: "Day Shift (7:00 AM - 3:00 PM)", start: 7, end: 15 },
    { value: "evening", label: "Evening Shift (3:00 PM - 11:00 PM)", start: 15, end: 23 },
    { value: "night", label: "Night Shift (11:00 PM - 7:00 AM)", start: 23, end: 7 },
];

const WARDS = [
    "ICU",
    "Emergency",
    "Medical",
    "Surgical",
    "Pediatric",
    "Cardiac",
    "Oncology",
];

export function ShiftHandoffButton() {
    const [open, setOpen] = useState(false);
    const [nurseName, setNurseName] = useState("");
    const [selectedShift, setSelectedShift] = useState("day");
    const [selectedWard, setSelectedWard] = useState("ICU");

    const { data: patients } = useQuery<Patient[]>({
        queryKey: ["/api/patients"],
    });

    const { data: alerts } = useQuery<Alert[]>({
        queryKey: ["/api/alerts"],
    });

    const handleGenerate = () => {
        if (!patients || !nurseName) return;

        const shift = SHIFT_TYPES.find(s => s.value === selectedShift)!;
        const now = new Date();
        const shiftStart = new Date(now);
        shiftStart.setHours(shift.start, 0, 0, 0);

        const shiftEnd = new Date(now);
        if (shift.end < shift.start) {
            // Night shift crosses midnight
            shiftEnd.setDate(shiftEnd.getDate() + 1);
        }
        shiftEnd.setHours(shift.end, 0, 0, 0);

        const wardPatients = patients.filter(p =>
            !selectedWard || selectedWard === "All" || p.ward === selectedWard
        );

        generateShiftHandoffReport({
            patients: wardPatients,
            alerts: alerts || [],
            shiftStart,
            shiftEnd,
            nurseName,
            ward: selectedWard,
        });

        setOpen(false);
    };

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button variant="outline" className="gap-2">
                    <FileText className="h-4 w-4" />
                    Shift Handoff
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <Clock className="h-5 w-5 text-primary" />
                        Generate Shift Handoff Report
                    </DialogTitle>
                    <DialogDescription>
                        Create a comprehensive handoff report for the incoming shift with patient summaries, alerts, and care notes.
                    </DialogDescription>
                </DialogHeader>
                <div className="grid gap-4 py-4">
                    <div className="grid gap-2">
                        <Label htmlFor="nurse-name">Nurse Name</Label>
                        <Input
                            id="nurse-name"
                            placeholder="Enter your name"
                            value={nurseName}
                            onChange={(e) => setNurseName(e.target.value)}
                        />
                    </div>
                    <div className="grid gap-2">
                        <Label>Shift Type</Label>
                        <Select value={selectedShift} onValueChange={setSelectedShift}>
                            <SelectTrigger>
                                <SelectValue placeholder="Select shift" />
                            </SelectTrigger>
                            <SelectContent>
                                {SHIFT_TYPES.map((shift) => (
                                    <SelectItem key={shift.value} value={shift.value}>
                                        {shift.label}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="grid gap-2">
                        <Label>Ward</Label>
                        <Select value={selectedWard} onValueChange={setSelectedWard}>
                            <SelectTrigger>
                                <SelectValue placeholder="Select ward" />
                            </SelectTrigger>
                            <SelectContent>
                                {WARDS.map((ward) => (
                                    <SelectItem key={ward} value={ward}>
                                        {ward}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                </div>
                <DialogFooter>
                    <Button variant="outline" onClick={() => setOpen(false)}>
                        Cancel
                    </Button>
                    <Button onClick={handleGenerate} disabled={!nurseName} className="gap-2">
                        <Download className="h-4 w-4" />
                        Generate PDF
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
