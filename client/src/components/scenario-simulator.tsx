import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select";
import { 
  Beaker, 
  Play, 
  RotateCcw, 
  TrendingUp,
  Droplets,
  Wind,
  Pill,
  ArrowRight
} from "lucide-react";
import { cn } from "@/lib/utils";
import { apiRequest } from "@/lib/queryClient";
import type { VitalSigns } from "@shared/schema";

interface ScenarioSimulatorProps {
  patientId: string;
  currentVitals: VitalSigns;
}

interface SimulationResult {
  projectedVitals: VitalSigns;
  explanation: string;
  riskChange: string;
}

export function ScenarioSimulator({ patientId, currentVitals }: ScenarioSimulatorProps) {
  const [oxygenFlow, setOxygenFlow] = useState(0);
  const [fluidBolus, setFluidBolus] = useState(false);
  const [medication, setMedication] = useState<string>("");
  const [result, setResult] = useState<SimulationResult | null>(null);

  const simulateMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", `/api/patients/${patientId}/simulate`, {
        oxygenFlow,
        fluidBolus,
        medication: medication || undefined,
      });
      return response.json();
    },
    onSuccess: (data: SimulationResult) => {
      setResult(data);
    },
  });

  const resetSimulation = () => {
    setOxygenFlow(0);
    setFluidBolus(false);
    setMedication("");
    setResult(null);
  };

  const hasInterventions = oxygenFlow > 0 || fluidBolus || medication;

  return (
    <Card className="border-blue-500/20 bg-gradient-to-br from-blue-500/5 to-transparent" data-testid="panel-scenario-simulator">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-blue-500/20">
            <Beaker className="h-5 w-5 text-blue-500" />
          </div>
          What-If Scenario Simulator
        </CardTitle>
      </CardHeader>

      <CardContent className="space-y-6">
        <div className="space-y-4">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Wind className="h-4 w-4 text-blue-400" />
              <Label className="text-sm font-medium">Supplemental Oxygen</Label>
              <Badge variant="outline" className="ml-auto">
                {oxygenFlow} L/min
              </Badge>
            </div>
            <Slider
              value={[oxygenFlow]}
              onValueChange={(v) => setOxygenFlow(v[0])}
              max={15}
              step={1}
              className="w-full"
              data-testid="slider-oxygen"
            />
            <p className="text-xs text-muted-foreground">
              Adjust oxygen flow rate (0-15 L/min via nasal cannula or mask)
            </p>
          </div>

          <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
            <div className="flex items-center gap-2">
              <Droplets className="h-4 w-4 text-cyan-400" />
              <div>
                <Label className="text-sm font-medium">IV Fluid Bolus</Label>
                <p className="text-xs text-muted-foreground">500mL Normal Saline</p>
              </div>
            </div>
            <Switch
              checked={fluidBolus}
              onCheckedChange={setFluidBolus}
              data-testid="switch-fluid-bolus"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Pill className="h-4 w-4 text-purple-400" />
              <Label className="text-sm font-medium">Medication</Label>
            </div>
            <Select value={medication} onValueChange={setMedication}>
              <SelectTrigger data-testid="select-medication">
                <SelectValue placeholder="Select intervention..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No medication</SelectItem>
                <SelectItem value="antipyretic">Antipyretic (Acetaminophen)</SelectItem>
                <SelectItem value="bronchodilator">Bronchodilator (Albuterol)</SelectItem>
                <SelectItem value="vasopressor">Vasopressor (Norepinephrine)</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="flex gap-2">
          <Button
            className="flex-1"
            onClick={() => simulateMutation.mutate()}
            disabled={!hasInterventions || simulateMutation.isPending}
            data-testid="button-run-simulation"
          >
            {simulateMutation.isPending ? (
              <>Running simulation...</>
            ) : (
              <>
                <Play className="h-4 w-4 mr-2" />
                Run Simulation
              </>
            )}
          </Button>
          <Button
            variant="outline"
            onClick={resetSimulation}
            disabled={!hasInterventions && !result}
            data-testid="button-reset-simulation"
          >
            <RotateCcw className="h-4 w-4" />
          </Button>
        </div>

        {result && (
          <div className="space-y-4 p-4 rounded-lg border bg-muted/30 animate-in fade-in slide-in-from-bottom-2">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-emerald-500" />
              <h4 className="font-semibold">Projected Outcome (30 min)</h4>
            </div>

            <div className="grid grid-cols-2 gap-3 text-sm">
              <VitalComparison
                label="SpO2"
                current={currentVitals.oxygenSaturation}
                projected={result.projectedVitals.oxygenSaturation}
                unit="%"
                higherIsBetter
              />
              <VitalComparison
                label="Heart Rate"
                current={currentVitals.heartRate}
                projected={result.projectedVitals.heartRate}
                unit="bpm"
              />
              <VitalComparison
                label="Systolic BP"
                current={currentVitals.bloodPressureSystolic}
                projected={result.projectedVitals.bloodPressureSystolic}
                unit="mmHg"
              />
              <VitalComparison
                label="Temp"
                current={currentVitals.temperature}
                projected={result.projectedVitals.temperature}
                unit="°C"
                format={(v) => v.toFixed(1)}
              />
            </div>

            <div className="p-3 rounded-lg bg-background/50">
              <p className="text-sm">{result.explanation}</p>
            </div>

            <Badge 
              variant="outline" 
              className={cn(
                "w-full justify-center py-2",
                result.riskChange.includes("decrease") && "border-emerald-500 text-emerald-500"
              )}
            >
              {result.riskChange}
            </Badge>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

interface VitalComparisonProps {
  label: string;
  current: number;
  projected: number;
  unit: string;
  higherIsBetter?: boolean;
  format?: (v: number) => string;
}

function VitalComparison({ label, current, projected, unit, higherIsBetter, format }: VitalComparisonProps) {
  const diff = projected - current;
  const improved = higherIsBetter ? diff > 0 : Math.abs(diff) < 0.1;
  const formatVal = format || ((v: number) => Math.round(v).toString());

  return (
    <div className="p-2 rounded-lg bg-background/50">
      <p className="text-xs text-muted-foreground mb-1">{label}</p>
      <div className="flex items-center gap-2">
        <span className="font-mono">{formatVal(current)}</span>
        <ArrowRight className="h-3 w-3 text-muted-foreground" />
        <span className={cn(
          "font-mono font-semibold",
          diff !== 0 && (improved ? "text-emerald-500" : "text-amber-500")
        )}>
          {formatVal(projected)}
        </span>
        <span className="text-xs text-muted-foreground">{unit}</span>
      </div>
    </div>
  );
}
