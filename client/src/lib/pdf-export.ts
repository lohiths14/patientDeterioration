import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import type { Patient, VitalSigns, Medication, Prescription } from "@shared/schema";

// Color scheme for risk levels
const RISK_COLORS = {
  low: [34, 197, 94], // green
  medium: [234, 179, 8], // yellow
  high: [249, 115, 22], // orange
  critical: [239, 68, 68], // red
};

// Helper to get risk color
function getRiskColor(riskLevel: string): number[] {
  return RISK_COLORS[riskLevel as keyof typeof RISK_COLORS] || [100, 116, 139];
}

// Helper to clean text for PDF
function cleanText(text: string): string {
  return text
    .replace(/[^\x00-\x7F]/g, "") // Remove non-ASCII characters
    .replace(/[\u0000-\u001F\u007F-\u009F]/g, ""); // Remove control characters
}

export function generatePatientReport(
  patient: Patient,
  medications: Medication[] = [],
  prescriptions: Prescription[] = []
) {
  try {
    const doc = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a4",
      compress: true,
    });
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();

    // Set default font to helvetica for better compatibility
    doc.setFont("helvetica", "normal");

    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, pageWidth, 35, "F");

    doc.setFontSize(22);
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.text("Patient Deterioration Report", pageWidth / 2, 15, { align: "center" });

    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text("Generated: " + new Date().toLocaleString(), pageWidth / 2, 25, { align: "center" });

    // Risk indicator badge
    const riskColor = getRiskColor(patient.riskLevel);
    doc.setFillColor(riskColor[0], riskColor[1], riskColor[2]);
    doc.roundedRect(pageWidth / 2 - 25, 28, 50, 6, 2, 2, "F");
    doc.setFontSize(9);
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.text("RISK: " + patient.riskLevel.toUpperCase(), pageWidth / 2, 32.5, { align: "center" });

    // Patient Information Section
    doc.setFontSize(16);
    doc.setTextColor(15, 23, 42);
    doc.setFont("helvetica", "bold");
    doc.text("PATIENT INFORMATION", 14, 48);

    // Section divider line
    doc.setDrawColor(200, 200, 200);
    doc.setLineWidth(0.5);
    doc.line(14, 50, pageWidth - 14, 50);

    autoTable(doc, {
      startY: 53,
      head: [["Field", "Value"]],
      body: [
        ["Patient Name", cleanText(patient.name)],
        ["Age", patient.age + " years old"],
        ["Gender", patient.gender.charAt(0).toUpperCase() + patient.gender.slice(1)],
        ["Room Number", cleanText(patient.roomNumber)],
        ["Ward", cleanText(patient.ward)],
        ["Diagnosis", cleanText(patient.diagnosis)],
        ["Risk Level", patient.riskLevel.toUpperCase()],
        ["Risk Score", patient.riskScore + "/100"],
        [
          "Admission Date",
          patient.admissionDate ? new Date(patient.admissionDate).toLocaleDateString() : "N/A",
        ],
      ],
      theme: "striped",
      headStyles: {
        fillColor: [15, 23, 42],
        fontSize: 11,
        fontStyle: "bold",
        textColor: [255, 255, 255],
      },
      bodyStyles: {
        fontSize: 10,
        textColor: [15, 23, 42],
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252],
      },
      margin: { left: 14, right: 14 },
      styles: {
        font: "helvetica",
        overflow: "linebreak",
        cellPadding: 3,
      },
    });

    // Current Vitals Section
    let lastY = (doc as any).lastAutoTable.finalY + 12;
    doc.setFontSize(16);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(15, 23, 42);
    doc.text("CURRENT VITAL SIGNS", 14, lastY);

    doc.setDrawColor(200, 200, 200);
    doc.setLineWidth(0.5);
    doc.line(14, lastY + 2, pageWidth - 14, lastY + 2);

    autoTable(doc, {
      startY: lastY + 5,
      head: [["Vital Sign", "Current Value", "Normal Range", "Status"]],
      body: [
        [
          "Heart Rate",
          patient.currentVitals.heartRate + " bpm",
          "60-100 bpm",
          patient.currentVitals.heartRate < 60 || patient.currentVitals.heartRate > 100
            ? "ABNORMAL"
            : "NORMAL",
        ],
        [
          "Blood Pressure",
          patient.currentVitals.bloodPressureSystolic +
            "/" +
            patient.currentVitals.bloodPressureDiastolic +
            " mmHg",
          "90-140 / 60-90 mmHg",
          patient.currentVitals.bloodPressureSystolic < 90 ||
          patient.currentVitals.bloodPressureSystolic > 140
            ? "ABNORMAL"
            : "NORMAL",
        ],
        [
          "Oxygen Saturation",
          patient.currentVitals.oxygenSaturation + "%",
          ">= 95%",
          patient.currentVitals.oxygenSaturation < 95 ? "LOW" : "NORMAL",
        ],
        [
          "Temperature",
          patient.currentVitals.temperature.toFixed(1) + " C",
          "36.1-37.2 C",
          patient.currentVitals.temperature < 36.1 || patient.currentVitals.temperature > 37.2
            ? "ABNORMAL"
            : "NORMAL",
        ],
        [
          "Respiratory Rate",
          patient.currentVitals.respiratoryRate + "/min",
          "12-20/min",
          patient.currentVitals.respiratoryRate < 12 || patient.currentVitals.respiratoryRate > 20
            ? "ABNORMAL"
            : "NORMAL",
        ],
      ],
      theme: "grid",
      headStyles: {
        fillColor: [15, 23, 42],
        fontSize: 10,
        fontStyle: "bold",
        textColor: [255, 255, 255],
      },
      bodyStyles: {
        fontSize: 9,
        textColor: [15, 23, 42],
      },
      columnStyles: {
        0: { fontStyle: "bold", cellWidth: 45 },
        1: { cellWidth: 40 },
        2: { cellWidth: 45 },
        3: { cellWidth: "auto", fontStyle: "bold" },
      },
      margin: { left: 14, right: 14 },
      styles: {
        font: "helvetica",
        overflow: "linebreak",
        cellPadding: 2,
      },
    });

    // Vital Trends (last 6 readings)
    if (patient.vitalsHistory && patient.vitalsHistory.length > 0) {
      lastY = (doc as any).lastAutoTable.finalY + 12;
      doc.setFontSize(16);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(15, 23, 42);
      doc.text("VITAL SIGNS TREND (Last 6 Readings)", 14, lastY);

      doc.setDrawColor(200, 200, 200);
      doc.setLineWidth(0.5);
      doc.line(14, lastY + 2, pageWidth - 14, lastY + 2);

      const recentHistory = (patient.vitalsHistory as VitalSigns[]).slice(-6).reverse();
      autoTable(doc, {
        startY: lastY + 5,
        head: [["Time", "HR (bpm)", "BP (mmHg)", "SpO2 (%)", "Temp (°C)", "RR (/min)"]],
        body: recentHistory.map((v: VitalSigns) => [
          new Date(v.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          v.heartRate.toString(),
          v.bloodPressureSystolic + "/" + v.bloodPressureDiastolic,
          v.oxygenSaturation + "%",
          v.temperature.toFixed(1),
          v.respiratoryRate.toString(),
        ]),
        theme: "striped",
        headStyles: {
          fillColor: [15, 23, 42],
          fontSize: 9,
          fontStyle: "bold",
          textColor: [255, 255, 255],
        },
        bodyStyles: {
          fontSize: 8,
          halign: "center",
          textColor: [15, 23, 42],
        },
        alternateRowStyles: {
          fillColor: [248, 250, 252],
        },
        margin: { left: 14, right: 14 },
        styles: {
          font: "helvetica",
          overflow: "linebreak",
        },
      });
    }

    // Medications Section
    if (medications.length > 0) {
      lastY = (doc as any).lastAutoTable.finalY + 12;
      doc.setFontSize(16);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(15, 23, 42);
      doc.text("ACTIVE MEDICATIONS", 14, lastY);

      doc.setDrawColor(200, 200, 200);
      doc.setLineWidth(0.5);
      doc.line(14, lastY + 2, pageWidth - 14, lastY + 2);

      autoTable(doc, {
        startY: lastY + 5,
        head: [["Medication Name", "Dosage", "Frequency", "Start Date", "Status"]],
        body: medications.map((m) => [
          cleanText(m.name),
          cleanText(m.dosage),
          cleanText(m.frequency),
          new Date(m.startDate).toLocaleDateString(),
          m.active ? "Active" : "Discontinued",
        ]),
        theme: "striped",
        headStyles: {
          fillColor: [15, 23, 42],
          fontSize: 10,
          fontStyle: "bold",
          textColor: [255, 255, 255],
        },
        bodyStyles: {
          fontSize: 9,
          textColor: [15, 23, 42],
        },
        alternateRowStyles: {
          fillColor: [248, 250, 252],
        },
        margin: { left: 14, right: 14 },
        styles: {
          font: "helvetica",
          overflow: "linebreak",
          cellPadding: 3,
        },
      });
    }

    // Prescriptions Section
    if (prescriptions.length > 0) {
      lastY = (doc as any).lastAutoTable.finalY + 12;
      doc.setFontSize(16);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(15, 23, 42);
      doc.text("RECENT PRESCRIPTIONS", 14, lastY);

      doc.setDrawColor(200, 200, 200);
      doc.setLineWidth(0.5);
      doc.line(14, lastY + 2, pageWidth - 14, lastY + 2);

      autoTable(doc, {
        startY: lastY + 5,
        head: [["Date", "Prescribing Doctor", "Medication Details", "Instructions"]],
        body: prescriptions.map((p) => [
          new Date(p.date).toLocaleDateString(),
          cleanText(p.doctorName),
          cleanText(p.medicationDetails),
          cleanText(p.instructions),
        ]),
        theme: "striped",
        headStyles: {
          fillColor: [15, 23, 42],
          fontSize: 10,
          fontStyle: "bold",
          textColor: [255, 255, 255],
        },
        bodyStyles: {
          fontSize: 9,
          textColor: [15, 23, 42],
        },
        alternateRowStyles: {
          fillColor: [248, 250, 252],
        },
        columnStyles: {
          0: { cellWidth: 25 },
          1: { cellWidth: 35 },
          2: { cellWidth: "auto" },
          3: { cellWidth: "auto" },
        },
        margin: { left: 14, right: 14 },
        styles: {
          font: "helvetica",
          overflow: "linebreak",
          cellPadding: 3,
        },
      });
    }

    // Add confidentiality notice if on last page
    lastY = (doc as any).lastAutoTable.finalY;
    if (lastY && pageHeight - lastY > 30) {
      doc.setFontSize(9);
      doc.setTextColor(239, 68, 68);
      doc.setFont("helvetica", "bold");
      doc.text("*** CONFIDENTIAL MEDICAL DOCUMENT ***", 14, lastY + 15);
      doc.setFontSize(8);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(100, 116, 139);
      doc.text(
        "This document contains sensitive patient information. Handle according to HIPAA regulations.",
        14,
        lastY + 20
      );
    }

    // Footer on all pages
    const pageCount = doc.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);

      // Footer background
      doc.setFillColor(248, 250, 252);
      doc.rect(0, pageHeight - 15, pageWidth, 15, "F");

      // Footer text
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.setFont("helvetica", "normal");
      doc.text("Page " + i + " of " + pageCount, 14, pageHeight - 7);
      doc.text("Patient Deterioration Prediction System", pageWidth / 2, pageHeight - 7, {
        align: "center",
      });
      doc.text(new Date().toLocaleDateString(), pageWidth - 14, pageHeight - 7, { align: "right" });
    }

    // Generate filename with .pdf extension (ensure it ends with .pdf)
    const date = new Date().toISOString().split("T")[0];
    const time = new Date().toTimeString().split(" ")[0].replace(/:/g, "-");
    const patientName = patient.name.replace(/[^a-zA-Z0-9]/g, "-").toLowerCase();
    let filename = `patient-report-${patientName}-${date}-${time}`;

    // Ensure .pdf extension
    if (!filename.toLowerCase().endsWith(".pdf")) {
      filename = `${filename}.pdf`;
    }

    // Save PDF with proper extension
    console.log(`Generating PDF: ${filename}`);
    doc.save(filename);
    console.log(`✓ PDF generated successfully: ${filename}`);

    return { success: true, filename };
  } catch (error) {
    console.error("Error generating PDF:", error);
    alert("Failed to generate PDF. Please try again.");
    return { success: false, error };
  }
}
