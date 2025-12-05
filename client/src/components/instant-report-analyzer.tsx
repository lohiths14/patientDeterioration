import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
    FileSearch,
    Upload,
    Zap,
    AlertTriangle,
    CheckCircle,
    Clock,
    Activity,
    Loader2,
    FileText,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";

interface ReportFinding {
    finding: string;
    severity: "normal" | "mild" | "moderate" | "severe" | "critical";
    confidence: number;
    location?: string;
}

interface ReportAnalysis {
    reportType: string;
    analysisTimeMs: number;
    findings: ReportFinding[];
    summary: string;
    criticalAlerts: string[];
    recommendations: string[];
    requiresImmediateAttention: boolean;
    confidence: number;
}

const REPORT_TYPES = [
    { value: "ecg", label: "ECG (Electrocardiogram)", icon: Activity, time: "3s" },
    { value: "xray", label: "Chest X-Ray", icon: FileText, time: "7s" },
    { value: "ct_scan", label: "CT Scan", icon: FileSearch, time: "15s" },
    { value: "blood_test", label: "Blood Test", icon: Zap, time: "2s" },
];

const SEVERITY_CONFIG = {
    normal: { color: "text-green-600", bg: "bg-green-50 dark:bg-green-950/30", icon: CheckCircle },
    mild: { color: "text-blue-600", bg: "bg-blue-50 dark:bg-blue-950/30", icon: Activity },
    moderate: {
        color: "text-yellow-600",
        bg: "bg-yellow-50 dark:bg-yellow-950/30",
        icon: AlertTriangle,
    },
    severe: {
        color: "text-orange-600",
        bg: "bg-orange-50 dark:bg-orange-950/30",
        icon: AlertTriangle,
    },
    critical: { color: "text-red-600", bg: "bg-red-50 dark:bg-red-950/30", icon: Zap },
};

export function InstantReportAnalyzer({ patientId }: { patientId: string }) {
    const [selectedType, setSelectedType] = useState("ecg");
    const [analysis, setAnalysis] = useState<ReportAnalysis | null>(null);
    const [progress, setProgress] = useState(0);
    const { toast } = useToast();

    const analyzeMutation = useMutation({
        mutationFn: async (reportType: string) => {
            const response = await fetch("/api/emergency/analyze-report", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "include",
                body: JSON.stringify({
                    patientId,
                    reportType,
                    urgency: "emergency",
                }),
            });

            if (!response.ok) throw new Error("Analysis failed");
            return response.json() as Promise<ReportAnalysis & { patientName?: string }>;
        },
        onMutate: () => {
            setProgress(0);
            setAnalysis(null);

            // Simulate progress
            const expectedTime =
                REPORT_TYPES.find((r) => r.value === selectedType)?.time || "5s";
            const timeMs = parseInt(expectedTime) * 1000;
            const interval = setInterval(() => {
                setProgress((prev) => {
                    if (prev >= 95) {
                        clearInterval(interval);
                        return 95;
                    }
                    return prev + 5;
                });
            }, timeMs / 20);

            return () => clearInterval(interval);
        },
        onSuccess: (data) => {
            setProgress(100);
            setAnalysis(data);
            toast({
                title: "Analysis Complete",
                description: `${REPORT_TYPES.find((r) => r.value === selectedType)?.label} analyzed in ${(data.analysisTimeMs / 1000).toFixed(1)}s`,
            });
        },
        onError: () => {
            setProgress(0);
            toast({
                title: "Analysis Failed",
                description: "Unable to analyze report. Please try again.",
                variant: "destructive",
            });
        },
    });

    const handleAnalyze = () => {
        analyzeMutation.mutate(selectedType);
    };

    return (
        <Card>
            <CardHeader>
                <CardTitle className="flex items-center gap-2">
                    <FileSearch className="h-5 w-5 text-primary" />
                    Instant AI Report Analysis
                </CardTitle>
                <p className="text-sm text-muted-foreground">
                    Upload and analyze medical reports with AI in seconds
                </p>
            </CardHeader>

            <CardContent className="space-y-6">
                {/* Report Type Selector */}
                <div>
                    <label className="text-sm font-medium mb-3 block">Select Report Type</label>
                    <Tabs value={selectedType} onValueChange={setSelectedType}>
                        <TabsList className="grid w-full grid-cols-2 lg:grid-cols-4">
                            {REPORT_TYPES.map((type) => {
                                const Icon = type.icon;
                                return (
                                    <TabsTrigger key={type.value} value={type.value} className="gap-2">
                                        <Icon className="h-4 w-4" />
                                        <span className="hidden sm:inline">{type.label}</span>
                                        <span className="sm:hidden">{type.value.toUpperCase()}</span>
                                    </TabsTrigger>
                                );
                            })}
                        </TabsList>
                    </Tabs>
                </div>

                {/* Upload Area */}
                <div
                    className={cn(
                        "border-2 border-dashed rounded-lg p-8 text-center transition-colors",
                        analyzeMutation.isPending
                            ? "border-primary bg-primary/5"
                            : "border-muted-foreground/25 hover:border-primary/50 hover:bg-primary/5"
                    )}
                >
                    <Upload className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                    <p className="text-sm font-medium mb-2">
                        {REPORT_TYPES.find((r) => r.value === selectedType)?.label}
                    </p>
                    <p className="text-xs text-muted-foreground mb-4">
                        Analysis time: ~
                        {REPORT_TYPES.find((r) => r.value === selectedType)?.time}
                    </p>
                    <Button
                        onClick={handleAnalyze}
                        disabled={analyzeMutation.isPending}
                        className="gap-2"
                    >
                        {analyzeMutation.isPending ? (
                            <>
                                <Loader2 className="h-4 w-4 animate-spin" />
                                Analyzing...
                            </>
                        ) : (
                            <>
                                <Zap className="h-4 w-4" />
                                Analyze Report
                            </>
                        )}
                    </Button>
                </div>

                {/* Progress Bar */}
                {analyzeMutation.isPending && (
                    <div className="space-y-2">
                        <div className="flex items-center justify-between text-sm">
                            <span className="font-medium">AI Analysis in Progress</span>
                            <span className="text-muted-foreground">{progress}%</span>
                        </div>
                        <Progress value={progress} className="h-2" />
                        <p className="text-xs text-muted-foreground flex items-center gap-2">
                            <Clock className="h-3 w-3" />
                            Processing medical imaging and vital correlations...
                        </p>
                    </div>
                )}

                {/* Analysis Results */}
                {analysis && (
                    <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
                        {/* Critical Alerts */}
                        {analysis.criticalAlerts.length > 0 && (
                            <div className="p-4 rounded-lg bg-red-50 dark:bg-red-950/30 border-2 border-red-200 dark:border-red-800">
                                <div className="flex items-center gap-2 mb-3">
                                    <Zap className="h-5 w-5 text-red-600" />
                                    <h3 className="font-semibold text-red-900 dark:text-red-100">
                                        Critical Alerts
                                    </h3>
                                </div>
                                <div className="space-y-2">
                                    {analysis.criticalAlerts.map((alert, i) => (
                                        <div
                                            key={i}
                                            className="flex items-start gap-2 text-sm text-red-800 dark:text-red-200"
                                        >
                                            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                                            <span>{alert}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Summary */}
                        <div className="p-4 rounded-lg bg-muted/50">
                            <h3 className="font-semibold mb-2 flex items-center gap-2">
                                <FileText className="h-4 w-4" />
                                Analysis Summary
                            </h3>
                            <p className="text-sm text-muted-foreground">{analysis.summary}</p>
                            <div className="flex items-center gap-4 mt-3 text-xs text-muted-foreground">
                                <span className="flex items-center gap-1">
                                    <Clock className="h-3 w-3" />
                                    {(analysis.analysisTimeMs / 1000).toFixed(1)}s
                                </span>
                                <span className="flex items-center gap-1">
                                    <Activity className="h-3 w-3" />
                                    {(analysis.confidence * 100).toFixed(0)}% confidence
                                </span>
                            </div>
                        </div>

                        {/* Findings */}
                        <div>
                            <h3 className="font-semibold mb-3">Detailed Findings</h3>
                            <div className="space-y-2">
                                {analysis.findings.map((finding, i) => {
                                    const config = SEVERITY_CONFIG[finding.severity];
                                    const Icon = config.icon;
                                    return (
                                        <div
                                            key={i}
                                            className={cn("p-3 rounded-lg border", config.bg)}
                                        >
                                            <div className="flex items-start gap-3">
                                                <Icon className={cn("h-5 w-5 shrink-0 mt-0.5", config.color)} />
                                                <div className="flex-1 min-w-0">
                                                    <div className="flex items-center gap-2 mb-1">
                                                        <p className="text-sm font-medium">{finding.finding}</p>
                                                        <Badge
                                                            variant="outline"
                                                            className={cn("text-xs", config.color)}
                                                        >
                                                            {finding.severity}
                                                        </Badge>
                                                    </div>
                                                    {finding.location && (
                                                        <p className="text-xs text-muted-foreground">
                                                            Location: {finding.location}
                                                        </p>
                                                    )}
                                                    <div className="flex items-center gap-2 mt-2">
                                                        <span className="text-xs text-muted-foreground">
                                                            Confidence:
                                                        </span>
                                                        <Progress
                                                            value={finding.confidence * 100}
                                                            className="h-1.5 w-20"
                                                        />
                                                        <span className="text-xs font-medium">
                                                            {(finding.confidence * 100).toFixed(0)}%
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Recommendations */}
                        <div className="p-4 rounded-lg bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800">
                            <h3 className="font-semibold mb-3 text-blue-900 dark:text-blue-100">
                                Recommendations
                            </h3>
                            <ul className="space-y-2">
                                {analysis.recommendations.map((rec, i) => (
                                    <li
                                        key={i}
                                        className="flex items-start gap-2 text-sm text-blue-800 dark:text-blue-200"
                                    >
                                        <CheckCircle className="h-4 w-4 shrink-0 mt-0.5" />
                                        <span>{rec}</span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    </div>
                )}
            </CardContent>
        </Card>
    );
}
