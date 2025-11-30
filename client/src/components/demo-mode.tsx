import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle,
  DialogDescription 
} from "@/components/ui/dialog";
import { 
  Play, 
  Pause, 
  SkipForward, 
  X,
  Presentation,
  Sparkles,
  Brain,
  AlertTriangle,
  Activity,
  Zap
} from "lucide-react";
import { cn } from "@/lib/utils";

interface DemoStep {
  id: string;
  title: string;
  description: string;
  highlight: string;
  icon: typeof Play;
  duration: number;
}

const demoSteps: DemoStep[] = [
  {
    id: "overview",
    title: "Real-Time Patient Monitoring",
    description: "The dashboard shows all patients with their current vital signs and risk levels, updating every 5 seconds with simulated real-time data.",
    highlight: "Look at the ward summary cards showing patient distribution by risk level.",
    icon: Activity,
    duration: 6000,
  },
  {
    id: "risk-detection",
    title: "AI-Powered Risk Detection",
    description: "Our AI continuously analyzes vital sign patterns to predict patient deterioration before it becomes critical.",
    highlight: "Patients are color-coded: Green (low), Yellow (medium), Orange (high), Red (critical).",
    icon: Brain,
    duration: 6000,
  },
  {
    id: "alerts",
    title: "Smart Alert System",
    description: "When vital signs indicate potential deterioration, the system generates alerts with specific recommendations.",
    highlight: "Check the alerts panel on the right - critical alerts pulse to draw attention.",
    icon: AlertTriangle,
    duration: 5000,
  },
  {
    id: "command-center",
    title: "Command Center Overview",
    description: "The Command Center provides a bird's-eye view of all patients with risk heatmaps and trend sparklines.",
    highlight: "Click 'Command Center' button to see the ward-level monitoring view.",
    icon: Zap,
    duration: 5000,
  },
  {
    id: "ai-copilot",
    title: "AI Care Copilot",
    description: "Click any patient to see AI-generated clinical insights, risk explanations, and recommended interventions.",
    highlight: "The AI Copilot uses OpenAI to provide natural language clinical assessments.",
    icon: Sparkles,
    duration: 6000,
  },
  {
    id: "simulator",
    title: "What-If Scenario Simulator",
    description: "Clinicians can test treatment scenarios to see projected vital sign changes before applying interventions.",
    highlight: "Adjust oxygen flow, fluid bolus, or medications to see predicted outcomes.",
    icon: Play,
    duration: 5000,
  },
];

interface DemoModeProps {
  isOpen: boolean;
  onClose: () => void;
}

export function DemoMode({ isOpen, onClose }: DemoModeProps) {
  const [currentStep, setCurrentStep] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [progress, setProgress] = useState(0);

  const step = demoSteps[currentStep];

  useEffect(() => {
    if (!isOpen || !isPlaying) return;

    const startTime = Date.now();
    const duration = step.duration;

    const updateProgress = () => {
      const elapsed = Date.now() - startTime;
      const newProgress = Math.min((elapsed / duration) * 100, 100);
      setProgress(newProgress);

      if (newProgress < 100) {
        requestAnimationFrame(updateProgress);
      } else {
        if (currentStep < demoSteps.length - 1) {
          setCurrentStep(prev => prev + 1);
          setProgress(0);
        } else {
          setIsPlaying(false);
        }
      }
    };

    const animationId = requestAnimationFrame(updateProgress);
    return () => cancelAnimationFrame(animationId);
  }, [isOpen, isPlaying, currentStep, step.duration]);

  const handleNext = () => {
    if (currentStep < demoSteps.length - 1) {
      setCurrentStep(prev => prev + 1);
      setProgress(0);
    }
  };

  const handleRestart = () => {
    setCurrentStep(0);
    setProgress(0);
    setIsPlaying(true);
  };

  const StepIcon = step.icon;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <DialogTitle className="flex items-center gap-2">
              <Presentation className="h-5 w-5 text-primary" />
              Demo Mode
            </DialogTitle>
            <Badge variant="outline">
              {currentStep + 1} / {demoSteps.length}
            </Badge>
          </div>
          <DialogDescription>
            Interactive walkthrough of key features
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          <div className="flex items-center gap-4">
            <div className={cn(
              "p-3 rounded-xl",
              "bg-primary/10"
            )}>
              <StepIcon className="h-8 w-8 text-primary" />
            </div>
            <div>
              <h3 className="font-semibold text-lg">{step.title}</h3>
              <p className="text-sm text-muted-foreground">{step.description}</p>
            </div>
          </div>

          <div className="p-4 rounded-lg bg-amber-500/10 border border-amber-500/20">
            <p className="text-sm font-medium text-amber-600 dark:text-amber-400">
              {step.highlight}
            </p>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>Progress</span>
              <span>{Math.round(progress)}%</span>
            </div>
            <div className="h-2 bg-muted rounded-full overflow-hidden">
              <div 
                className="h-full bg-primary transition-all duration-100"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>

          <div className="flex items-center gap-1 overflow-x-auto py-2">
            {demoSteps.map((s, i) => (
              <button
                key={s.id}
                onClick={() => {
                  setCurrentStep(i);
                  setProgress(0);
                  setIsPlaying(true);
                }}
                className={cn(
                  "w-3 h-3 rounded-full transition-all shrink-0",
                  i === currentStep ? "bg-primary w-6" : 
                  i < currentStep ? "bg-primary/50" : "bg-muted"
                )}
              />
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between">
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="icon"
              onClick={() => setIsPlaying(!isPlaying)}
            >
              {isPlaying ? (
                <Pause className="h-4 w-4" />
              ) : (
                <Play className="h-4 w-4" />
              )}
            </Button>
            <Button
              variant="outline"
              size="icon"
              onClick={handleNext}
              disabled={currentStep >= demoSteps.length - 1}
            >
              <SkipForward className="h-4 w-4" />
            </Button>
          </div>

          {currentStep >= demoSteps.length - 1 ? (
            <Button onClick={handleRestart}>
              <Play className="h-4 w-4 mr-2" />
              Restart Demo
            </Button>
          ) : (
            <Button variant="ghost" onClick={onClose}>
              <X className="h-4 w-4 mr-2" />
              Close
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function DemoButton() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <Button 
        variant="outline" 
        onClick={() => setIsOpen(true)}
        className="gap-2"
        data-testid="button-demo"
      >
        <Presentation className="h-4 w-4" />
        Demo
      </Button>
      <DemoMode isOpen={isOpen} onClose={() => setIsOpen(false)} />
    </>
  );
}
