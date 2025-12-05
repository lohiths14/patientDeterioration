import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FileText, Download, Loader2, CheckCircle } from "lucide-react";
import { generatePatientReport } from "@/lib/pdf-export";
import type { Patient, Alert } from "@shared/schema";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";

interface PDFExportButtonProps {
  patient: Patient;
  alerts?: Alert[];
  variant?: "default" | "outline" | "ghost";
  size?: "default" | "sm" | "lg" | "icon";
}

export function PDFExportButton({
  patient,
  alerts,
  variant = "outline",
  size = "default",
}: PDFExportButtonProps) {
  const [isGenerating, setIsGenerating] = useState(false);
  const { toast } = useToast();

  const handleExport = async () => {
    setIsGenerating(true);
    try {
      const result = await generatePatientReport(patient);
      if (result.success) {
        toast({
          title: "PDF Generated Successfully",
          description: `${result.filename} has been downloaded.`,
          duration: 3000,
        });
      } else {
        toast({
          title: "PDF Generation Failed",
          description: "Please try again or contact support.",
          variant: "destructive",
          duration: 5000,
        });
      }
    } catch (error) {
      toast({
        title: "PDF Generation Failed",
        description: "An unexpected error occurred.",
        variant: "destructive",
        duration: 5000,
      });
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <Button onClick={handleExport} variant={variant} size={size} disabled={isGenerating}>
      {isGenerating ? (
        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
      ) : (
        <FileText className="mr-2 h-4 w-4" />
      )}
      {isGenerating ? "Generating..." : "Export PDF"}
    </Button>
  );
}

export function PDFExportDropdown({ patient, alerts }: PDFExportButtonProps) {
  const [isGenerating, setIsGenerating] = useState(false);
  const { toast } = useToast();

  const handleExport = async () => {
    setIsGenerating(true);
    try {
      const result = await generatePatientReport(patient);
      if (result.success) {
        toast({
          title: "PDF Generated Successfully",
          description: `${result.filename} has been downloaded.`,
          duration: 3000,
        });
      }
    } catch (error) {
      toast({
        title: "PDF Generation Failed",
        description: "Please try again.",
        variant: "destructive",
        duration: 5000,
      });
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" disabled={isGenerating}>
          {isGenerating ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Download className="mr-2 h-4 w-4" />
          )}
          {isGenerating ? "Exporting..." : "Export"}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={handleExport} disabled={isGenerating}>
          {isGenerating ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <FileText className="mr-2 h-4 w-4" />
          )}
          Patient Report (PDF)
        </DropdownMenuItem>
        <DropdownMenuItem disabled>
          <FileText className="mr-2 h-4 w-4" />
          Vitals Chart (PNG)
        </DropdownMenuItem>
        <DropdownMenuItem disabled>
          <FileText className="mr-2 h-4 w-4" />
          Export Data (CSV)
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
