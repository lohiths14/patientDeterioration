import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { 
  Brain, 
  Sparkles, 
  Clock, 
  AlertTriangle, 
  CheckCircle2,
  ChevronDown,
  TrendingUp,
  Lightbulb,
  RefreshCw
} from "lucide-react";
import { cn } from "@/lib/utils";

interface AIInsight {
  summary: string;
  riskExplanation: string;
  predictedTimeline: string;
  recommendations: string[];
  confidence: number;
  criticalFindings: string[];
  trendAnalysis: string;
}

interface AICopilotPanelProps {
  patientId: string;
}

export function AICopilotPanel({ patientId }: AICopilotPanelProps) {
  const [isExpanded, setIsExpanded] = useState(true);

  const { data: insights, isLoading, error, refetch, isFetching } = useQuery<AIInsight>({
    queryKey: ["/api/patients", patientId, "insights"],
    refetchInterval: 30000,
    staleTime: 25000,
  });

  if (isLoading) {
    return (
      <Card className="border-primary/20 bg-gradient-to-br from-primary/5 to-transparent">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2">
            <Brain className="h-5 w-5 text-primary animate-pulse" />
            AI Care Copilot
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-32 w-full" />
        </CardContent>
      </Card>
    );
  }

  if (error || !insights) {
    return (
      <Card className="border-destructive/20">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-destructive">
            <AlertTriangle className="h-5 w-5" />
            AI Analysis Unavailable
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Unable to generate AI insights at this time. Please try again later.
          </p>
          <Button 
            variant="outline" 
            size="sm" 
            className="mt-3"
            onClick={() => refetch()}
          >
            <RefreshCw className="h-4 w-4 mr-2" />
            Retry
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card 
      className="border-primary/20 bg-gradient-to-br from-primary/5 to-transparent"
      data-testid="panel-ai-copilot"
    >
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <div className="relative">
              <Brain className="h-5 w-5 text-primary" />
              <Sparkles className="h-3 w-3 text-yellow-500 absolute -top-1 -right-1" />
            </div>
            AI Care Copilot
          </CardTitle>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="text-xs">
              {Math.round(insights.confidence * 100)}% confidence
            </Badge>
            <Button 
              variant="ghost" 
              size="icon"
              onClick={() => refetch()}
              disabled={isFetching}
            >
              <RefreshCw className={cn("h-4 w-4", isFetching && "animate-spin")} />
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="p-4 rounded-lg bg-background/50 border">
          <h4 className="font-semibold text-sm mb-2 flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            Clinical Summary
          </h4>
          <p className="text-sm leading-relaxed">{insights.summary}</p>
        </div>

        {insights.criticalFindings.length > 0 && (
          <div className="p-4 rounded-lg bg-destructive/10 border border-destructive/20">
            <h4 className="font-semibold text-sm mb-2 flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-4 w-4" />
              Critical Findings
            </h4>
            <ul className="space-y-1">
              {insights.criticalFindings.map((finding, i) => (
                <li key={i} className="text-sm flex items-start gap-2">
                  <span className="text-destructive mt-1">*</span>
                  {finding}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="p-4 rounded-lg bg-muted/50">
          <h4 className="font-semibold text-sm mb-2 flex items-center gap-2">
            <Clock className="h-4 w-4 text-amber-500" />
            Predicted Timeline
          </h4>
          <p className="text-sm">{insights.predictedTimeline}</p>
        </div>

        <Collapsible open={isExpanded} onOpenChange={setIsExpanded}>
          <CollapsibleTrigger asChild>
            <Button variant="ghost" className="w-full justify-between" size="sm">
              <span className="flex items-center gap-2">
                <Lightbulb className="h-4 w-4 text-primary" />
                Recommendations ({insights.recommendations.length})
              </span>
              <ChevronDown className={cn(
                "h-4 w-4 transition-transform",
                isExpanded && "rotate-180"
              )} />
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent className="pt-2">
            <div className="space-y-2">
              {insights.recommendations.map((rec, i) => (
                <div 
                  key={i}
                  className="flex items-start gap-3 p-3 rounded-lg bg-muted/30 text-sm"
                >
                  <CheckCircle2 className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                  <span>{rec}</span>
                </div>
              ))}
            </div>
          </CollapsibleContent>
        </Collapsible>

        <div className="p-4 rounded-lg border bg-muted/20">
          <h4 className="font-semibold text-sm mb-2 flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-blue-500" />
            Trend Analysis
          </h4>
          <p className="text-sm text-muted-foreground">{insights.trendAnalysis}</p>
        </div>

        <div className="p-3 rounded-lg border bg-muted/30">
          <h4 className="font-semibold text-sm mb-2">Risk Explanation</h4>
          <p className="text-xs text-muted-foreground leading-relaxed">
            {insights.riskExplanation}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
