import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ClipboardCheck, Clock } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { DailyCheck, InsertDailyCheck } from "@shared/schema";
import { format, addHours } from "date-fns";

interface DailyCheckProps {
    patientId: string;
}

export function DailyCheckComponent({ patientId }: DailyCheckProps) {
    const { toast } = useToast();
    const queryClient = useQueryClient();

    const { data: checks, isLoading } = useQuery<DailyCheck[]>({
        queryKey: [`/api/patients/${patientId}/daily-checks`],
    });

    const addCheckMutation = useMutation({
        mutationFn: async (data: Omit<InsertDailyCheck, "id">) => {
            const res = await apiRequest("POST", "/api/daily-checks", data);
            return res.json();
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: [`/api/patients/${patientId}/daily-checks`] });
            toast({ title: "Daily check logged" });
        },
    });

    const handleCheck = () => {
        const now = new Date();
        const nextCheck = addHours(now, 4); // Default next check in 4 hours

        addCheckMutation.mutate({
            patientId,
            checkTime: now.toISOString(),
            checkedBy: "Nurse", // TODO: Get from auth
            nextCheckTime: nextCheck.toISOString(),
            status: "normal",
            notes: "Routine check completed",
        });
    };

    if (isLoading) return <div>Loading checks...</div>;

    const lastCheck = checks?.[0];

    return (
        <Card>
            <CardHeader>
                <CardTitle className="flex items-center gap-2">
                    <ClipboardCheck className="h-5 w-5" />
                    Daily Patient Check
                </CardTitle>
                <CardDescription>Log routine patient checks</CardDescription>
            </CardHeader>
            <CardContent>
                <div className="grid grid-cols-2 gap-4 mb-6">
                    <div className="p-4 bg-muted rounded-lg">
                        <p className="text-sm text-muted-foreground mb-1">Last Checked</p>
                        <p className="font-semibold text-lg">
                            {lastCheck
                                ? format(new Date(lastCheck.checkTime), "h:mm a")
                                : "Never"}
                        </p>
                        {lastCheck && (
                            <p className="text-xs text-muted-foreground">
                                {format(new Date(lastCheck.checkTime), "MMM d")}
                            </p>
                        )}
                    </div>
                    <div className="p-4 bg-muted rounded-lg">
                        <p className="text-sm text-muted-foreground mb-1">Next Check Due</p>
                        <p className="font-semibold text-lg">
                            {lastCheck
                                ? format(new Date(lastCheck.nextCheckTime), "h:mm a")
                                : "Now"}
                        </p>
                        {lastCheck && (
                            <p className="text-xs text-muted-foreground">
                                {format(new Date(lastCheck.nextCheckTime), "MMM d")}
                            </p>
                        )}
                    </div>
                </div>

                <Button className="w-full" onClick={handleCheck} disabled={addCheckMutation.isPending}>
                    <Clock className="h-4 w-4 mr-2" />
                    {addCheckMutation.isPending ? "Logging..." : "Log Check Now"}
                </Button>

                {checks && checks.length > 0 && (
                    <div className="mt-6 space-y-4">
                        <h4 className="text-sm font-medium">Recent Checks</h4>
                        <div className="space-y-2">
                            {checks.slice(0, 3).map((check) => (
                                <div key={check.id} className="text-sm flex justify-between items-center py-2 border-b last:border-0">
                                    <span>{format(new Date(check.checkTime), "MMM d, h:mm a")}</span>
                                    <span className="text-muted-foreground">by {check.checkedBy}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </CardContent>
        </Card>
    );
}
