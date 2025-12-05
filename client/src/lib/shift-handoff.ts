import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import type { Patient, VitalSigns, Alert } from "@shared/schema";

interface ShiftHandoffData {
    patients: Patient[];
    alerts: Alert[];
    shiftStart: Date;
    shiftEnd: Date;
    nurseName: string;
    ward: string;
}

export function generateShiftHandoffReport(data: ShiftHandoffData) {
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();

    // Header
    doc.setFontSize(20);
    doc.setTextColor(15, 23, 42);
    doc.text("Shift Handoff Report", pageWidth / 2, 20, { align: "center" });

    doc.setFontSize(12);
    doc.setTextColor(100, 116, 139);
    doc.text(`${data.ward} Ward`, pageWidth / 2, 28, { align: "center" });

    // Shift Info Box
    doc.setFillColor(248, 250, 252);
    doc.roundedRect(14, 35, pageWidth - 28, 25, 3, 3, "F");

    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text(`Nurse: ${data.nurseName}`, 20, 45);
    doc.text(`Shift: ${data.shiftStart.toLocaleTimeString()} - ${data.shiftEnd.toLocaleTimeString()}`, 20, 52);
    doc.text(`Date: ${data.shiftStart.toLocaleDateString()}`, pageWidth - 60, 45);
    doc.text(`Total Patients: ${data.patients.length}`, pageWidth - 60, 52);

    // Critical Alerts Section
    const criticalAlerts = data.alerts.filter(a => a.severity === "critical" && a.status === "active");
    if (criticalAlerts.length > 0) {
        doc.setFontSize(14);
        doc.setTextColor(220, 38, 38);
        doc.text("⚠ Critical Alerts", 14, 75);

        autoTable(doc, {
            startY: 80,
            head: [["Patient", "Room", "Alert", "Time"]],
            body: criticalAlerts.map(a => [
                a.patientName,
                a.roomNumber,
                a.message,
                new Date(a.timestamp).toLocaleTimeString()
            ]),
            theme: "grid",
            headStyles: { fillColor: [220, 38, 38] },
            styles: { fontSize: 9 },
        });
    }

    // Patient Summary Section
    let lastY = criticalAlerts.length > 0 ? (doc as any).lastAutoTable.finalY + 15 : 75;
    doc.setFontSize(14);
    doc.setTextColor(15, 23, 42);
    doc.text("Patient Summary", 14, lastY);

    // Group patients by risk level
    const criticalPatients = data.patients.filter(p => p.riskLevel === "critical");
    const highRiskPatients = data.patients.filter(p => p.riskLevel === "high");
    const mediumRiskPatients = data.patients.filter(p => p.riskLevel === "medium");
    const lowRiskPatients = data.patients.filter(p => p.riskLevel === "low");

    autoTable(doc, {
        startY: lastY + 5,
        head: [["Patient", "Room", "Diagnosis", "Risk", "HR", "SpO2", "Temp", "Notes"]],
        body: [
            ...criticalPatients,
            ...highRiskPatients,
            ...mediumRiskPatients,
            ...lowRiskPatients,
        ].map(p => [
            p.name,
            p.roomNumber,
            p.diagnosis.substring(0, 20) + (p.diagnosis.length > 20 ? "..." : ""),
            p.riskLevel.toUpperCase(),
            p.currentVitals.heartRate.toString(),
            `${p.currentVitals.oxygenSaturation}%`,
            `${p.currentVitals.temperature.toFixed(1)}°C`,
            getRiskNotes(p),
        ]),
        theme: "grid",
        headStyles: { fillColor: [15, 23, 42] },
        styles: { fontSize: 8 },
        columnStyles: {
            0: { cellWidth: 25 },
            1: { cellWidth: 15 },
            2: { cellWidth: 30 },
            3: { cellWidth: 15 },
            4: { cellWidth: 12 },
            5: { cellWidth: 15 },
            6: { cellWidth: 15 },
            7: { cellWidth: 45 },
        },
        didDrawCell: (data) => {
            if (data.section === "body" && data.column.index === 3) {
                const risk = data.cell.raw as string;
                if (risk === "CRITICAL") {
                    doc.setFillColor(254, 202, 202);
                    doc.rect(data.cell.x, data.cell.y, data.cell.width, data.cell.height, "F");
                    doc.setTextColor(153, 27, 27);
                    doc.text(risk, data.cell.x + 2, data.cell.y + data.cell.height / 2 + 2);
                } else if (risk === "HIGH") {
                    doc.setFillColor(254, 215, 170);
                    doc.rect(data.cell.x, data.cell.y, data.cell.width, data.cell.height, "F");
                    doc.setTextColor(154, 52, 18);
                    doc.text(risk, data.cell.x + 2, data.cell.y + data.cell.height / 2 + 2);
                }
            }
        },
    });

    // Special Attention Section
    lastY = (doc as any).lastAutoTable.finalY + 15;

    if (lastY > doc.internal.pageSize.getHeight() - 60) {
        doc.addPage();
        lastY = 20;
    }

    doc.setFontSize(14);
    doc.setTextColor(15, 23, 42);
    doc.text("Special Attention Required", 14, lastY);

    const attentionPatients = data.patients.filter(
        p => p.riskLevel === "critical" || p.riskLevel === "high"
    );

    if (attentionPatients.length > 0) {
        autoTable(doc, {
            startY: lastY + 5,
            head: [["Patient", "Room", "Concern", "Recommended Action"]],
            body: attentionPatients.map(p => [
                p.name,
                p.roomNumber,
                getConcern(p),
                getRecommendedAction(p),
            ]),
            theme: "grid",
            headStyles: { fillColor: [234, 179, 8] },
            styles: { fontSize: 9 },
        });
    } else {
        doc.setFontSize(10);
        doc.setTextColor(100, 116, 139);
        doc.text("No patients requiring special attention at this time.", 14, lastY + 10);
    }

    // Footer with signature lines
    const footerY = doc.internal.pageSize.getHeight() - 30;
    doc.setDrawColor(200, 200, 200);
    doc.line(14, footerY, 80, footerY);
    doc.line(pageWidth - 80, footerY, pageWidth - 14, footerY);

    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text("Outgoing Nurse Signature", 14, footerY + 5);
    doc.text("Incoming Nurse Signature", pageWidth - 80, footerY + 5);

    doc.text(
        `Generated: ${new Date().toLocaleString()}`,
        pageWidth / 2,
        doc.internal.pageSize.getHeight() - 10,
        { align: "center" }
    );

    // Save PDF
    const fileName = `shift-handoff-${data.ward}-${data.shiftStart.toISOString().split("T")[0]}.pdf`;
    doc.save(fileName);
}

function getRiskNotes(patient: Patient): string {
    const notes: string[] = [];
    const v = patient.currentVitals;

    if (v.heartRate > 100) notes.push("Tachycardia");
    if (v.heartRate < 60) notes.push("Bradycardia");
    if (v.oxygenSaturation < 95) notes.push("Low SpO2");
    if (v.temperature > 38) notes.push("Fever");
    if (v.respiratoryRate > 20) notes.push("Tachypnea");
    if (v.bloodPressureSystolic > 140) notes.push("High BP");

    return notes.length > 0 ? notes.join(", ") : "Stable";
}

function getConcern(patient: Patient): string {
    const v = patient.currentVitals;

    if (patient.riskLevel === "critical") {
        if (v.oxygenSaturation < 90) return "Critical hypoxemia";
        if (v.heartRate > 120) return "Severe tachycardia";
        return "Multiple concerning vitals";
    }

    if (v.oxygenSaturation < 95) return "Declining oxygen levels";
    if (v.heartRate > 100) return "Elevated heart rate";
    if (v.temperature > 38.5) return "Persistent fever";

    return "Elevated risk indicators";
}

function getRecommendedAction(patient: Patient): string {
    const v = patient.currentVitals;

    if (patient.riskLevel === "critical") {
        return "Immediate physician notification, continuous monitoring";
    }

    if (v.oxygenSaturation < 95) return "Check O2 therapy, consider escalation";
    if (v.heartRate > 100) return "ECG monitoring, review medications";
    if (v.temperature > 38) return "Blood cultures if not done, antipyretics";

    return "Close monitoring, hourly vital checks";
}
