import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
    AlertTriangle,
    Zap,
    Activity,
    Users,
    BookOpen,
    MessageSquare,
    FileSearch,
    Clock,
    TrendingUp,
    Stethoscope,
} from "lucide-react";
import { EmergencyTriage } from "@/components/emergency-triage";
import { EmergencyChatBot } from "@/components/emergency-chat-bot";
import { InstantReportAnalyzer } from "@/components/instant-report-analyzer";
import { EmergencyMessaging } from "@/components/emergency-messaging";
import { PageHeader } from "@/components/page-header";
import { cn } from "@/lib/utils";

interface EmergencyProtocol {
    condition: string;
    name: string;
    source: string;
    actionCount: number;
    medicationCount: number;
    teamRequired: string[];
}

interface EmergencyStats {
    totalPatients: number;
    immediate: number;
    urgent: number;
    delayed: number;
    minor: number;
    emergencyCount: number;
}

export default function Emergency() {
    const [selectedProtocol, setSelectedProtocol] = useState<string | null>(null);

    // Fetch protocols
    const { data: protocolsData } = useQuery<{
        totalProtocols: number;
        protocols: EmergencyProtocol[];
    }>({
        queryKey: ["/api/emergency/protocols"],
    });

    // Fetch triage stats
    const { data: triageStats } = useQuery<EmergencyStats>({
        queryKey: ["/api/emergency/triage-queue"],
        refetchInterval: 10000,
        select: (data: any) => ({
            totalPatients: data.totalPatients,
            immediate: data.immediate,
            urgent: data.urgent,
            delayed: data.delayed,
            minor: data.minor,
            emergencyCount: data.emergencyCount,
        }),
    });

    return (
        <div className="min-h-screen bg-gradient-to-br from-background via-background to-muted/20">
            <PageHeader
                title="Emergency Command Center"
                description="Real-time emergency response and critical patient monitoring"
            />

            <div className="container mx-auto p-6 space-y-6">
                {/* Emergency Stats Overview */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    <Card className="border-l-4 border-l-red-600 bg-gradient-to-br from-red-50 to-white dark:from-red-950/20 dark:to-background">
                        <CardContent className="p-6">
                            <div className="flex items-center justify-between">
                                <div>
                                    <p className="text-sm font-medium text-muted-foreground">
                                        Critical Emergencies
                                    </p>
                                    <p className="text-4xl font-bold text-red-600 mt-2">
                                        {triageStats?.emergencyCount ?? 0}
                                    </p>
                                    <p className="text-xs text-muted-foreground mt-1">
                                        Requires immediate attention
                                    </p>
                                </div>
                                <Zap className="h-12 w-12 text-red-600 opacity-75" />
                            </div>
                        </CardContent>
                    </Card>

                    <Card className="border-l-4 border-l-orange-500 bg-gradient-to-br from-orange-50 to-white dark:from-orange-950/20 dark:to-background">
                        <CardContent className="p-6">
                            <div className="flex items-center justify-between">
                                <div>
                                    <p className="text-sm font-medium text-muted-foreground">
                                        Immediate Triage
                                    </p>
                                    <p className="text-4xl font-bold text-orange-600 mt-2">
                                        {triageStats?.immediate ?? 0}
                                    </p>
                                    <p className="text-xs text-muted-foreground mt-1">
                                        Life-threatening conditions
                                    </p>
                                </div>
                                <AlertTriangle className="h-12 w-12 text-orange-600 opacity-75" />
                            </div>
                        </CardContent>
                    </Card>

                    <Card className="border-l-4 border-l-yellow-500 bg-gradient-to-br from-yellow-50 to-white dark:from-yellow-950/20 dark:to-background">
                        <CardContent className="p-6">
                            <div className="flex items-center justify-between">
                                <div>
                                    <p className="text-sm font-medium text-muted-foreground">Urgent Care</p>
                                    <p className="text-4xl font-bold text-yellow-600 mt-2">
                                        {triageStats?.urgent ?? 0}
                                    </p>
                                    <p className="text-xs text-muted-foreground mt-1">
                                        Within 15 minutes
                                    </p>
                                </div>
                                <Clock className="h-12 w-12 text-yellow-600 opacity-75" />
                            </div>
                        </CardContent>
                    </Card>

                    <Card className="border-l-4 border-l-blue-500 bg-gradient-to-br from-blue-50 to-white dark:from-blue-950/20 dark:to-background">
                        <CardContent className="p-6">
                            <div className="flex items-center justify-between">
                                <div>
                                    <p className="text-sm font-medium text-muted-foreground">
                                        Total Patients
                                    </p>
                                    <p className="text-4xl font-bold text-blue-600 mt-2">
                                        {triageStats?.totalPatients ?? 0}
                                    </p>
                                    <p className="text-xs text-muted-foreground mt-1">
                                        Under monitoring
                                    </p>
                                </div>
                                <Users className="h-12 w-12 text-blue-600 opacity-75" />
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* Main Content Tabs */}
                <Tabs defaultValue="triage" className="space-y-6">
                    <TabsList className="grid w-full grid-cols-5 lg:w-auto lg:inline-grid">
                        <TabsTrigger value="triage" className="gap-2">
                            <Activity className="h-4 w-4" />
                            <span className="hidden sm:inline">Triage</span>
                        </TabsTrigger>
                        <TabsTrigger value="protocols" className="gap-2">
                            <BookOpen className="h-4 w-4" />
                            <span className="hidden sm:inline">Protocols</span>
                        </TabsTrigger>
                        <TabsTrigger value="chat" className="gap-2">
                            <MessageSquare className="h-4 w-4" />
                            <span className="hidden sm:inline">AI Chat</span>
                        </TabsTrigger>
                        <TabsTrigger value="messages" className="gap-2">
                            <MessageSquare className="h-4 w-4" />
                            <span className="hidden sm:inline">Messages</span>
                        </TabsTrigger>
                        <TabsTrigger value="analysis" className="gap-2">
                            <FileSearch className="h-4 w-4" />
                            <span className="hidden sm:inline">Analysis</span>
                        </TabsTrigger>
                    </TabsList>

                    {/* Triage Queue Tab */}
                    <TabsContent value="triage" className="space-y-4">
                        <EmergencyTriage />
                    </TabsContent>

                    {/* Emergency Protocols Tab */}
                    <TabsContent value="protocols" className="space-y-4">
                        <Card>
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2">
                                    <BookOpen className="h-5 w-5" />
                                    Emergency Protocols Quick Reference
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                <ScrollArea className="h-[600px] pr-4">
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        {protocolsData?.protocols.map((protocol) => (
                                            <Card
                                                key={protocol.condition}
                                                className={cn(
                                                    "cursor-pointer transition-all hover:shadow-lg",
                                                    selectedProtocol === protocol.condition &&
                                                    "ring-2 ring-primary"
                                                )}
                                                onClick={() => setSelectedProtocol(protocol.condition)}
                                            >
                                                <CardHeader className="pb-3">
                                                    <CardTitle className="text-lg flex items-center gap-2">
                                                        <Stethoscope className="h-5 w-5 text-primary" />
                                                        {protocol.name}
                                                    </CardTitle>
                                                    <Badge variant="outline" className="w-fit">
                                                        {protocol.condition.replace("_", " ").toUpperCase()}
                                                    </Badge>
                                                </CardHeader>
                                                <CardContent className="space-y-2">
                                                    <p className="text-sm text-muted-foreground">
                                                        <strong>Source:</strong> {protocol.source}
                                                    </p>
                                                    <div className="flex gap-4 text-sm">
                                                        <span className="flex items-center gap-1">
                                                            <TrendingUp className="h-4 w-4 text-orange-600" />
                                                            {protocol.actionCount} actions
                                                        </span>
                                                        <span className="flex items-center gap-1">
                                                            <Activity className="h-4 w-4 text-blue-600" />
                                                            {protocol.medicationCount} medications
                                                        </span>
                                                    </div>
                                                    <div className="pt-2">
                                                        <p className="text-xs text-muted-foreground">Team required:</p>
                                                        <div className="flex flex-wrap gap-1 mt-1">
                                                            {protocol.teamRequired.slice(0, 3).map((member) => (
                                                                <Badge
                                                                    key={member}
                                                                    variant="secondary"
                                                                    className="text-xs"
                                                                >
                                                                    {member}
                                                                </Badge>
                                                            ))}
                                                            {protocol.teamRequired.length > 3 && (
                                                                <Badge variant="secondary" className="text-xs">
                                                                    +{protocol.teamRequired.length - 3} more
                                                                </Badge>
                                                            )}
                                                        </div>
                                                    </div>
                                                </CardContent>
                                            </Card>
                                        ))}
                                    </div>
                                </ScrollArea>
                            </CardContent>
                        </Card>
                    </TabsContent>

                    {/* Emergency Chat Tab */}
                    <TabsContent value="chat" className="space-y-4">
                        <EmergencyChatBot />
                    </TabsContent>

                    {/* Emergency Messaging Tab */}
                    <TabsContent value="messages" className="space-y-4">
                        <EmergencyMessaging
                            currentUserId="current_user"
                            currentUserName="Dr. Current"
                            recipients={[
                                { id: "dr_1", name: "Dr. Smith", role: "Cardiologist" },
                                { id: "dr_2", name: "Dr. Johnson", role: "Emergency Medicine" },
                                { id: "nurse_1", name: "Nurse Williams", role: "ICU Nurse" },
                            ]}
                        />
                    </TabsContent>

                    {/* Report Analysis Tab */}
                    <TabsContent value="analysis" className="space-y-4">
                        <InstantReportAnalyzer patientId="demo-patient" />
                    </TabsContent>
                </Tabs>
            </div>
        </div>
    );
}
