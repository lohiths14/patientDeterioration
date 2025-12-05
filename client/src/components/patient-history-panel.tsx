import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { FileText, Pill, Syringe, AlertTriangle, History, Heart, Activity } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Patient } from "@shared/schema";

interface MedicalHistoryItem {
  type: string;
  category?: string;
  condition?: string;
  medication?: string;
  severity?: string;
  date?: string;
  notes?: string;
  [key: string]: any;
}

interface PatientWithHistory extends Patient {
  medicalHistory?: MedicalHistoryItem[];
  bloodType?: string;
}

interface PatientHistoryPanelProps {
  patient: PatientWithHistory;
}

export function PatientHistoryPanel({ patient }: PatientHistoryPanelProps) {
  // Extract medical history from patient data
  const medicalHistory: MedicalHistoryItem[] = patient.medicalHistory || [];
  const allergies = medicalHistory.filter(
    (h: MedicalHistoryItem) => h.type === "allergy" || h.category === "allergy"
  );
  const chronicConditions = medicalHistory.filter(
    (h: MedicalHistoryItem) => h.type === "chronic_condition" || h.category === "chronic"
  );
  const surgicalHistory = medicalHistory.filter(
    (h: MedicalHistoryItem) => h.type === "surgery" || h.category === "surgical"
  );
  const pastMedications = medicalHistory.filter(
    (h: MedicalHistoryItem) => h.type === "past_medication" || h.category === "medication"
  );

  return (
    <Card className="h-full">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-lg">
          <History className="h-5 w-5 text-primary" />
          Medical History
        </CardTitle>
        <p className="text-sm text-muted-foreground">Complete patient medical record and history</p>
      </CardHeader>

      <CardContent>
        <ScrollArea className="h-[600px] pr-4">
          <div className="space-y-6">
            {/* Critical Allergies Section */}
            <div>
              <div className="flex items-center gap-2 mb-3">
                <AlertTriangle className="h-4 w-4 text-red-600" />
                <h3 className="font-semibold text-red-900 dark:text-red-100">
                  Allergies & Contraindications
                </h3>
              </div>
              {allergies.length > 0 ? (
                <div className="space-y-2">
                  {allergies.map((allergy, i) => (
                    <div
                      key={i}
                      className="p-3 rounded-lg bg-red-50 dark:bg-red-950/30 border-2 border-red-200 dark:border-red-800"
                    >
                      <div className="flex items-start gap-2">
                        <AlertTriangle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
                        <div className="flex-1">
                          <p className="font-semibold text-sm text-red-900 dark:text-red-100">
                            {allergy.condition || allergy.description}
                          </p>
                          {allergy.severity && (
                            <Badge variant="destructive" className="mt-1 text-xs">
                              {allergy.severity}
                            </Badge>
                          )}
                          {allergy.notes && (
                            <p className="text-xs text-red-700 dark:text-red-300 mt-2">
                              {allergy.notes}
                            </p>
                          )}
                          {allergy.diagnosedDate && (
                            <p className="text-xs text-muted-foreground mt-1">
                              Noted: {new Date(allergy.diagnosedDate).toLocaleDateString()}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-4 rounded-lg bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-800 text-sm text-green-800 dark:text-green-200">
                  No known allergies
                </div>
              )}
            </div>

            <Separator />

            {/* Chronic Conditions */}
            <div>
              <div className="flex items-center gap-2 mb-3">
                <Heart className="h-4 w-4 text-orange-600" />
                <h3 className="font-semibold">Chronic Conditions</h3>
              </div>
              {chronicConditions.length > 0 ? (
                <div className="space-y-2">
                  {chronicConditions.map((condition, i) => (
                    <div
                      key={i}
                      className="p-3 rounded-lg bg-orange-50 dark:bg-orange-950/20 border border-orange-200 dark:border-orange-800"
                    >
                      <p className="font-medium text-sm">
                        {condition.condition || condition.description}
                      </p>
                      {condition.diagnosedDate && (
                        <p className="text-xs text-muted-foreground mt-1">
                          Diagnosed: {new Date(condition.diagnosedDate).toLocaleDateString()}
                        </p>
                      )}
                      {condition.notes && (
                        <p className="text-xs text-muted-foreground mt-2">{condition.notes}</p>
                      )}
                      {condition.status && (
                        <Badge variant="outline" className="mt-2 text-xs">
                          {condition.status}
                        </Badge>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground italic">
                  No chronic conditions recorded
                </p>
              )}
            </div>

            <Separator />

            {/* Surgical History */}
            <div>
              <div className="flex items-center gap-2 mb-3">
                <Syringe className="h-4 w-4 text-blue-600" />
                <h3 className="font-semibold">Surgical History</h3>
              </div>
              {surgicalHistory.length > 0 ? (
                <div className="space-y-2">
                  {surgicalHistory.map((surgery, i) => (
                    <div
                      key={i}
                      className="p-3 rounded-lg bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800"
                    >
                      <p className="font-medium text-sm">
                        {surgery.condition || surgery.description}
                      </p>
                      {surgery.diagnosedDate && (
                        <p className="text-xs text-muted-foreground mt-1">
                          Date: {new Date(surgery.diagnosedDate).toLocaleDateString()}
                        </p>
                      )}
                      {surgery.notes && (
                        <p className="text-xs text-muted-foreground mt-2">{surgery.notes}</p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground italic">No surgical history recorded</p>
              )}
            </div>

            <Separator />

            {/* Past Medications */}
            <div>
              <div className="flex items-center gap-2 mb-3">
                <Pill className="h-4 w-4 text-purple-600" />
                <h3 className="font-semibold">Previous Medications</h3>
              </div>
              {pastMedications.length > 0 ? (
                <div className="space-y-2">
                  {pastMedications.map((med, i) => (
                    <div
                      key={i}
                      className="p-3 rounded-lg bg-purple-50 dark:bg-purple-950/20 border border-purple-200 dark:border-purple-800"
                    >
                      <p className="font-medium text-sm">{med.condition || med.description}</p>
                      {med.notes && (
                        <p className="text-xs text-muted-foreground mt-2">{med.notes}</p>
                      )}
                      {med.diagnosedDate && (
                        <p className="text-xs text-muted-foreground mt-1">
                          Period: {new Date(med.diagnosedDate).toLocaleDateString()}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground italic">
                  No past medication history recorded
                </p>
              )}
            </div>

            <Separator />

            {/* General Medical History */}
            {medicalHistory.length === 0 && (
              <div className="p-8 text-center">
                <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <p className="text-sm text-muted-foreground">
                  No medical history available for this patient
                </p>
              </div>
            )}

            {/* Patient Demographics */}
            <div>
              <div className="flex items-center gap-2 mb-3">
                <Activity className="h-4 w-4 text-gray-600" />
                <h3 className="font-semibold">Patient Information</h3>
              </div>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="p-3 rounded-lg bg-muted/50">
                  <p className="text-xs text-muted-foreground">Age</p>
                  <p className="font-semibold">{patient.age} years</p>
                </div>
                <div className="p-3 rounded-lg bg-muted/50">
                  <p className="text-xs text-muted-foreground">Gender</p>
                  <p className="font-semibold capitalize">{patient.gender}</p>
                </div>
                <div className="p-3 rounded-lg bg-muted/50">
                  <p className="text-xs text-muted-foreground">Blood Type</p>
                  <p className="font-semibold">{patient.bloodType || "Not recorded"}</p>
                </div>
                <div className="p-3 rounded-lg bg-muted/50">
                  <p className="text-xs text-muted-foreground">Ward</p>
                  <p className="font-semibold">{patient.ward}</p>
                </div>
              </div>
            </div>
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
