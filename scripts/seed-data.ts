/**
 * Database Seed Script
 * Generates comprehensive sample data for the Patient Deterioration Prediction System
 */

import { db, pool } from "../server/db";
import { patients, alerts, medications, prescriptions, dailyChecks, users } from "@shared/schema";
import { randomUUID } from "crypto";
import { scrypt, randomBytes } from "crypto";
import { promisify } from "util";

const scryptAsync = promisify(scrypt);

// Configuration
const NUM_PATIENTS = 50;
const VITALS_HISTORY_COUNT = 48; // 24 hours of 30-min intervals

// Sample data arrays
const firstNames = [
    "James", "Mary", "Robert", "Patricia", "John", "Jennifer", "Michael", "Linda",
    "David", "Elizabeth", "William", "Barbara", "Richard", "Susan", "Joseph", "Jessica",
    "Thomas", "Sarah", "Christopher", "Karen", "Charles", "Lisa", "Daniel", "Nancy",
    "Matthew", "Betty", "Anthony", "Margaret", "Mark", "Sandra", "Donald", "Ashley",
    "Steven", "Kimberly", "Paul", "Emily", "Andrew", "Donna", "Joshua", "Michelle",
    "Kenneth", "Dorothy", "Kevin", "Carol", "Brian", "Amanda", "George", "Melissa",
    "Timothy", "Deborah"
];

const lastNames = [
    "Smith", "Johnson", "Williams", "Brown", "Jones", "Garcia", "Miller", "Davis",
    "Rodriguez", "Martinez", "Hernandez", "Lopez", "Gonzalez", "Wilson", "Anderson",
    "Thomas", "Taylor", "Moore", "Jackson", "Martin", "Lee", "Perez", "Thompson",
    "White", "Harris", "Sanchez", "Clark", "Ramirez", "Lewis", "Robinson", "Walker",
    "Young", "Allen", "King", "Wright", "Scott", "Torres", "Nguyen", "Hill", "Flores"
];

const diagnoses = [
    "Acute Pneumonia",
    "Congestive Heart Failure",
    "Type 2 Diabetes with Complications",
    "Post-Surgical Recovery - Cardiac Bypass",
    "Sepsis - Under Treatment",
    "Acute Respiratory Distress Syndrome",
    "Hypertensive Crisis",
    "Chronic Kidney Disease Stage 4",
    "Acute Myocardial Infarction",
    "Severe COPD Exacerbation",
    "Stroke Recovery - Ischemic",
    "Post-Operative Monitoring - Hip Replacement",
    "Diabetic Ketoacidosis",
    "Pulmonary Embolism",
    "Atrial Fibrillation",
    "Acute Pancreatitis",
    "Gastrointestinal Bleeding",
    "Cellulitis with Sepsis",
    "Acute Kidney Injury",
    "Pneumothorax - Post Procedure",
    "Hepatic Encephalopathy",
    "Acute Asthma Exacerbation",
    "Deep Vein Thrombosis",
    "Anaphylaxis Recovery",
    "Traumatic Brain Injury",
    "Spinal Cord Injury Monitoring",
    "Burns - Second Degree",
    "Drug Overdose - Monitoring",
    "Alcohol Withdrawal Syndrome",
    "Meningitis"
];

const wards = [
    "ICU",
    "CCU",
    "General Ward A",
    "General Ward B",
    "Surgical Ward",
    "Emergency",
    "Cardiac Care",
    "Respiratory Ward",
    "Neurology Ward",
    "Orthopedic Ward"
];

const medicationNames = [
    { name: "Metoprolol", dosage: "50mg", frequency: "twice daily", route: "oral" },
    { name: "Lisinopril", dosage: "10mg", frequency: "once daily", route: "oral" },
    { name: "Aspirin", dosage: "81mg", frequency: "once daily", route: "oral" },
    { name: "Furosemide", dosage: "40mg", frequency: "twice daily", route: "IV" },
    { name: "Insulin Glargine", dosage: "20units", frequency: "once daily", route: "subcutaneous" },
    { name: "Vancomycin", dosage: "1g", frequency: "every 12 hours", route: "IV" },
    { name: "Piperacillin-Tazobactam", dosage: "4.5g", frequency: "every 6 hours", route: "IV" },
    { name: "Morphine", dosage: "2mg", frequency: "every 4 hours PRN", route: "IV" },
    { name: "Ondansetron", dosage: "4mg", frequency: "every 8 hours PRN", route: "IV" },
    { name: "Heparin", dosage: "5000units", frequency: "every 8 hours", route: "subcutaneous" },
    { name: "Pantoprazole", dosage: "40mg", frequency: "once daily", route: "IV" },
    { name: "Albuterol", dosage: "2.5mg", frequency: "every 4 hours", route: "nebulizer" },
    { name: "Prednisone", dosage: "40mg", frequency: "once daily", route: "oral" },
    { name: "Acetaminophen", dosage: "650mg", frequency: "every 6 hours PRN", route: "oral" },
    { name: "Potassium Chloride", dosage: "20mEq", frequency: "twice daily", route: "oral" }
];

type RiskLevel = "low" | "medium" | "high" | "critical";

interface VitalSigns {
    heartRate: number;
    bloodPressureSystolic: number;
    bloodPressureDiastolic: number;
    oxygenSaturation: number;
    temperature: number;
    respiratoryRate: number;
    timestamp: string;
}

// Helper functions
function randomElement<T>(arr: T[]): T {
    return arr[Math.floor(Math.random() * arr.length)];
}

function randomInt(min: number, max: number): number {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

function generateVitals(riskLevel: RiskLevel, timestamp: Date): VitalSigns {
    let heartRate: number, systolic: number, diastolic: number, spo2: number, temp: number, respRate: number;

    switch (riskLevel) {
        case "critical":
            heartRate = Math.random() < 0.5 ? randomInt(40, 55) : randomInt(115, 140);
            systolic = Math.random() < 0.5 ? randomInt(70, 85) : randomInt(160, 190);
            diastolic = Math.random() < 0.5 ? randomInt(40, 55) : randomInt(100, 115);
            spo2 = randomInt(82, 92);
            temp = Math.random() < 0.5 ? 34.5 + Math.random() : 38.5 + Math.random() * 1.5;
            respRate = Math.random() < 0.5 ? randomInt(6, 10) : randomInt(28, 36);
            break;
        case "high":
            heartRate = Math.random() < 0.5 ? randomInt(50, 58) : randomInt(105, 120);
            systolic = Math.random() < 0.5 ? randomInt(85, 95) : randomInt(145, 165);
            diastolic = Math.random() < 0.5 ? randomInt(50, 60) : randomInt(92, 105);
            spo2 = randomInt(89, 94);
            temp = Math.random() < 0.5 ? 35.3 + Math.random() * 0.5 : 37.5 + Math.random();
            respRate = Math.random() < 0.5 ? randomInt(10, 12) : randomInt(24, 28);
            break;
        case "medium":
            heartRate = randomInt(55, 105);
            systolic = randomInt(100, 145);
            diastolic = randomInt(60, 90);
            spo2 = randomInt(93, 97);
            temp = 36 + Math.random() * 1.5;
            respRate = randomInt(12, 22);
            break;
        default: // low
            heartRate = randomInt(60, 100);
            systolic = randomInt(110, 135);
            diastolic = randomInt(65, 85);
            spo2 = randomInt(96, 100);
            temp = 36.3 + Math.random() * 0.8;
            respRate = randomInt(12, 20);
    }

    return {
        heartRate: Math.round(heartRate),
        bloodPressureSystolic: Math.round(systolic),
        bloodPressureDiastolic: Math.round(diastolic),
        oxygenSaturation: Math.round(spo2 * 10) / 10,
        temperature: Math.round(temp * 10) / 10,
        respiratoryRate: Math.round(respRate),
        timestamp: timestamp.toISOString(),
    };
}

function generateVitalsHistory(riskLevel: RiskLevel, count: number): VitalSigns[] {
    const history: VitalSigns[] = [];
    const now = new Date();

    for (let i = count - 1; i >= 0; i--) {
        const timestamp = new Date(now.getTime() - i * 30 * 60 * 1000);
        history.push(generateVitals(riskLevel, timestamp));
    }

    return history;
}

function calculateRiskScore(riskLevel: RiskLevel): number {
    switch (riskLevel) {
        case "critical": return randomInt(75, 95);
        case "high": return randomInt(50, 74);
        case "medium": return randomInt(25, 49);
        default: return randomInt(5, 24);
    }
}

async function hashPassword(password: string): Promise<string> {
    const salt = randomBytes(16).toString("hex");
    const derivedKey = (await scryptAsync(password, salt, 64)) as Buffer;
    return `${derivedKey.toString("hex")}.${salt}`;
}

async function seed() {
    if (!db || !pool) {
        console.error("❌ Database not configured. Set DATABASE_URL in .env");
        process.exit(1);
    }

    console.log("🌱 Seeding database...\n");

    try {
        // Clear existing data
        console.log("🗑️  Clearing existing data...");
        await db.delete(dailyChecks);
        await db.delete(prescriptions);
        await db.delete(medications);
        await db.delete(alerts);
        await db.delete(patients);
        console.log("   ✓ Existing data cleared\n");

        // Create demo user
        console.log("👤 Creating demo user...");
        const existingUsers = await db.select().from(users);
        if (existingUsers.length === 0) {
            await db.insert(users).values({
                username: "demo",
                password: await hashPassword("demo123"),
            });
            console.log("   ✓ Demo user created (username: demo, password: demo123)\n");
        } else {
            console.log("   ℹ️  Users already exist, skipping\n");
        }

        // Generate patients with realistic distribution
        console.log(`🏥 Creating ${NUM_PATIENTS} patients...`);
        const riskDistribution: RiskLevel[] = [];

        // 60% low, 25% medium, 10% high, 5% critical
        for (let i = 0; i < NUM_PATIENTS; i++) {
            const rand = Math.random();
            if (rand < 0.05) riskDistribution.push("critical");
            else if (rand < 0.15) riskDistribution.push("high");
            else if (rand < 0.40) riskDistribution.push("medium");
            else riskDistribution.push("low");
        }

        const createdPatients: any[] = [];

        for (let i = 0; i < NUM_PATIENTS; i++) {
            const id = randomUUID();
            const riskLevel = riskDistribution[i];
            const vitals = generateVitals(riskLevel, new Date());
            const history = generateVitalsHistory(riskLevel, VITALS_HISTORY_COUNT);
            const riskScore = calculateRiskScore(riskLevel);

            const admissionDate = new Date();
            admissionDate.setDate(admissionDate.getDate() - randomInt(1, 14));

            const patient = {
                id,
                name: `${randomElement(firstNames)} ${randomElement(lastNames)}`,
                age: randomInt(25, 90),
                gender: Math.random() > 0.5 ? "male" : "female",
                roomNumber: `${randomInt(1, 5)}${String(randomInt(1, 30)).padStart(2, "0")}`,
                ward: randomElement(wards),
                admissionDate: admissionDate.toISOString(),
                diagnosis: randomElement(diagnoses),
                riskLevel,
                riskScore,
                currentVitals: vitals,
                vitalsHistory: history,
            };

            await db.insert(patients).values(patient as any);
            createdPatients.push(patient);

            // Create alerts for high-risk patients
            if (riskLevel === "critical" || riskLevel === "high") {
                const alertId = randomUUID();
                await db.insert(alerts).values({
                    id: alertId,
                    patientId: id,
                    patientName: patient.name,
                    roomNumber: patient.roomNumber,
                    type: riskLevel === "critical" ? "Critical Deterioration" : "Risk Elevated",
                    message: riskLevel === "critical"
                        ? "Critical vital sign abnormalities detected. Immediate attention required."
                        : "Elevated risk detected. Multiple vital signs outside normal range.",
                    severity: riskLevel === "critical" ? "critical" : "warning",
                    triggeredVitals: ["Heart Rate", "Blood Pressure", "SpO2"],
                    timestamp: new Date().toISOString(),
                    status: "active",
                } as any);
            }

            // Add medications for some patients
            if (Math.random() > 0.3) {
                const numMeds = randomInt(2, 5);
                const selectedMeds = [...medicationNames].sort(() => Math.random() - 0.5).slice(0, numMeds);

                for (const med of selectedMeds) {
                    const startDate = new Date();
                    startDate.setDate(startDate.getDate() - randomInt(1, 7));

                    await db.insert(medications).values({
                        id: randomUUID(),
                        patientId: id,
                        name: med.name,
                        dosage: med.dosage,
                        frequency: med.frequency,
                        route: med.route,
                        startDate: startDate.toISOString(),
                        endDate: null,
                        active: true,
                    } as any);
                }
            }

            // Progress indicator
            if ((i + 1) % 10 === 0) {
                console.log(`   ✓ Created ${i + 1}/${NUM_PATIENTS} patients`);
            }
        }

        console.log(`\n📊 Summary:`);
        console.log(`   - Total patients: ${NUM_PATIENTS}`);
        console.log(`   - Critical: ${riskDistribution.filter(r => r === "critical").length}`);
        console.log(`   - High risk: ${riskDistribution.filter(r => r === "high").length}`);
        console.log(`   - Medium risk: ${riskDistribution.filter(r => r === "medium").length}`);
        console.log(`   - Low risk: ${riskDistribution.filter(r => r === "low").length}`);

        console.log("\n✅ Database seeded successfully!");

    } catch (error) {
        console.error("❌ Seeding failed:", error);
        process.exit(1);
    } finally {
        await pool.end();
    }
}

seed();
