import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FileUp, File, Download } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { PatientReport, InsertPatientReport } from "@shared/schema";
import { format } from "date-fns";

interface ReportUploadProps {
    patientId: string;
}

export function ReportUpload({ patientId }: ReportUploadProps) {
    const { toast } = useToast();
    const queryClient = useQueryClient();
    const [isAddOpen, setIsAddOpen] = useState(false);

    const { data: reports, isLoading } = useQuery<PatientReport[]>({
        queryKey: [`/api/patients/${patientId}/reports`],
    });

    const addReportMutation = useMutation({
        mutationFn: async (data: Omit<InsertPatientReport, "id">) => {
            const res = await apiRequest("POST", "/api/reports", data);
            return res.json();
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: [`/api/patients/${patientId}/reports`] });
            setIsAddOpen(false);
            toast({ title: "Report uploaded" });
        },
    });

    const handleAddReport = (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const formData = new FormData(e.currentTarget);

        // In a real app, we would handle file upload here.
        // For this demo, we'll just simulate a file URL.
        const file = formData.get("file") as File;
        const fakeUrl = URL.createObjectURL(file);

        addReportMutation.mutate({
            patientId,
            title: formData.get("title") as string,
            type: formData.get("type") as string,
            description: formData.get("description") as string,
            fileUrl: fakeUrl, // Using blob URL for demo
            uploadedAt: new Date().toISOString(),
        });
    };

    if (isLoading) return <div>Loading reports...</div>;

    return (
        <Card>
            <CardHeader className="flex flex-row items-center justify-between">
                <div>
                    <CardTitle className="flex items-center gap-2">
                        <FileUp className="h-5 w-5" />
                        Patient Reports
                    </CardTitle>
                    <CardDescription>Lab reports, scans, and documents</CardDescription>
                </div>
                <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
                    <DialogTrigger asChild>
                        <Button size="sm">
                            <FileUp className="h-4 w-4 mr-2" />
                            Upload Report
                        </Button>
                    </DialogTrigger>
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle>Upload New Report</DialogTitle>
                        </DialogHeader>
                        <form onSubmit={handleAddReport} className="space-y-4">
                            <div className="space-y-2">
                                <Label htmlFor="title">Report Title</Label>
                                <Input id="title" name="title" required placeholder="e.g. Blood Test Results" />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="type">Type</Label>
                                <Select name="type" required>
                                    <SelectTrigger>
                                        <SelectValue placeholder="Select type" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="lab">Lab Report</SelectItem>
                                        <SelectItem value="scan">Scan/Imaging</SelectItem>
                                        <SelectItem value="other">Other Document</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="description">Description</Label>
                                <Input id="description" name="description" placeholder="Optional notes" />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="file">File</Label>
                                <Input id="file" name="file" type="file" required />
                            </div>
                            <Button type="submit" className="w-full">Upload</Button>
                        </form>
                    </DialogContent>
                </Dialog>
            </CardHeader>
            <CardContent>
                <div className="space-y-2">
                    {reports?.map((report) => (
                        <div key={report.id} className="flex items-center justify-between p-3 border rounded-lg hover:bg-accent/50 transition-colors">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-primary/10 rounded">
                                    <File className="h-4 w-4 text-primary" />
                                </div>
                                <div>
                                    <p className="font-medium">{report.title}</p>
                                    <p className="text-xs text-muted-foreground">
                                        {format(new Date(report.uploadedAt), "MMM d, yyyy")} • {report.type}
                                    </p>
                                </div>
                            </div>
                            <Button variant="ghost" size="icon" asChild>
                                <a href={report.fileUrl} download target="_blank" rel="noopener noreferrer">
                                    <Download className="h-4 w-4" />
                                </a>
                            </Button>
                        </div>
                    ))}
                    {reports?.length === 0 && (
                        <div className="text-center text-muted-foreground py-4">
                            No reports uploaded
                        </div>
                    )}
                </div>
            </CardContent>
        </Card>
    );
}
