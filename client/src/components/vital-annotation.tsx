import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { MessageSquarePlus, AlertCircle as AlertTriangle, Clock, User } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { formatDistanceToNow } from "date-fns";
import type { VitalAnnotation, InsertVitalAnnotation } from "@shared/schema";

const ANNOTATION_REASONS = [
    { value: "exercise", label: "Patient was exercising" },
    { value: "medication", label: "Medication effect" },
    { value: "procedure", label: "During/after procedure" },
    { value: "anxiety", label: "Patient anxiety/stress" },
    { value: "error", label: "Measurement error" },
    { value: "expected", label: "Expected for condition" },
    { value: "other", label: "Other" },
];

interface VitalAnnotationButtonProps {
    patientId: string;
    vitalType: string;
    vitalValue: number;
    vitalLabel: string;
    timestamp: string;
}

export function VitalAnnotationButton({
    patientId,
    vitalType,
    vitalValue,
    vitalLabel,
    timestamp,
}: VitalAnnotationButtonProps) {
    const [open, setOpen] = useState(false);
    const [reason, setReason] = useState("");
    const [annotation, setAnnotation] = useState("");
    const { toast } = useToast();
    const queryClient = useQueryClient();

    const addAnnotationMutation = useMutation({
        mutationFn: async (data: Omit<InsertVitalAnnotation, "id">) => {
            return apiRequest("POST", `/api/patients/${patientId}/annotations`, data);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: [`/api/patients/${patientId}/annotations`] });
            toast({
                title: "Annotation Added",
                description: "Your note has been saved for this vital reading.",
            });
            setOpen(false);
            setReason("");
            setAnnotation("");
        },
    });

    const handleSubmit = () => {
        if (!reason || !annotation) return;

        addAnnotationMutation.mutate({
            patientId,
            vitalType,
            vitalValue,
            timestamp,
            reason,
            annotation,
            createdBy: "Current User", // Would come from auth context
            createdAt: new Date().toISOString(),
        });
    };

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button variant="ghost" size="icon" className="h-6 w-6">
                    <MessageSquarePlus className="h-3 w-3" />
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <AlertTriangle className="h-5 w-5 text-amber-500" />
                        Add Annotation
                    </DialogTitle>
                    <DialogDescription>
                        Add context to explain this abnormal vital reading.
                    </DialogDescription>
                </DialogHeader>
                <div className="grid gap-4 py-4">
                    <div className="p-3 bg-muted rounded-lg">
                        <p className="text-sm font-medium">{vitalLabel}</p>
                        <p className="text-2xl font-bold">{vitalValue}</p>
                        <p className="text-xs text-muted-foreground">
                            Recorded {formatDistanceToNow(new Date(timestamp), { addSuffix: true })}
                        </p>
                    </div>

                    <div className="grid gap-2">
                        <Label>Reason</Label>
                        <Select value={reason} onValueChange={setReason}>
                            <SelectTrigger>
                                <SelectValue placeholder="Select reason" />
                            </SelectTrigger>
                            <SelectContent>
                                {ANNOTATION_REASONS.map((r) => (
                                    <SelectItem key={r.value} value={r.value}>
                                        {r.label}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="grid gap-2">
                        <Label>Notes</Label>
                        <Textarea
                            placeholder="Add additional context..."
                            value={annotation}
                            onChange={(e) => setAnnotation(e.target.value)}
                            rows={3}
                        />
                    </div>
                </div>
                <DialogFooter>
                    <Button variant="outline" onClick={() => setOpen(false)}>
                        Cancel
                    </Button>
                    <Button
                        onClick={handleSubmit}
                        disabled={!reason || !annotation || addAnnotationMutation.isPending}
                    >
                        Save Annotation
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

interface VitalAnnotationsListProps {
    patientId: string;
}

export function VitalAnnotationsList({ patientId }: VitalAnnotationsListProps) {
    const { data: annotations } = useQuery<VitalAnnotation[]>({
        queryKey: [`/api/patients/${patientId}/annotations`],
        enabled: !!patientId,
    });

    if (!annotations || annotations.length === 0) {
        return null;
    }

    return (
        <div className="space-y-2">
            <h4 className="text-sm font-medium flex items-center gap-2">
                <MessageSquarePlus className="h-4 w-4" />
                Recent Annotations
            </h4>
            <div className="space-y-2">
                {annotations.slice(0, 5).map((ann) => (
                    <div key={ann.id} className="p-2 bg-muted/50 rounded-lg text-sm">
                        <div className="flex items-center justify-between">
                            <Badge variant="outline" className="text-xs">
                                {ann.vitalType}
                            </Badge>
                            <span className="text-xs text-muted-foreground">
                                {formatDistanceToNow(new Date(ann.createdAt), { addSuffix: true })}
                            </span>
                        </div>
                        <p className="text-xs mt-1">{ann.annotation}</p>
                        <p className="text-xs text-muted-foreground flex items-center gap-1 mt-1">
                            <User className="h-3 w-3" />
                            {ann.createdBy}
                        </p>
                    </div>
                ))}
            </div>
        </div>
    );
}
