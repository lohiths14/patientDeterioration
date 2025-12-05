import twilio from "twilio";

// Twilio configuration from environment variables
const accountSid = process.env.TWILIO_ACCOUNT_SID;
const authToken = process.env.TWILIO_AUTH_TOKEN;
const twilioPhoneNumber = process.env.TWILIO_PHONE_NUMBER;

// Initialize Twilio client (will be null if credentials not configured)
let twilioClient: ReturnType<typeof twilio> | null = null;

if (accountSid && authToken) {
    try {
        twilioClient = twilio(accountSid, authToken);
        console.log("✅ Twilio client initialized successfully");
    } catch (error) {
        console.error("❌ Failed to initialize Twilio client:", error);
    }
} else {
    console.warn("⚠️ Twilio credentials not configured. Emergency calls will use browser notifications only.");
}

interface EmergencyCallData {
    patientId: string;
    patientName: string;
    roomNumber: string;
    emergencyType: string;
    severity: "warning" | "critical" | "life_threatening";
    vitals: {
        spo2?: number;
        heartRate?: number;
        bloodPressure?: string;
        temperature?: number;
        respiratoryRate?: number;
    };
}

interface CallResult {
    success: boolean;
    callSid?: string;
    status?: string;
    error?: string;
    fallbackToSMS?: boolean;
}

/**
 * Generate TwiML script for emergency voice call
 */
export function generateEmergencyTwiML(data: EmergencyCallData): string {
    const { patientName, roomNumber, emergencyType, vitals } = data;

    let vitalDetails = "";
    if (vitals.spo2) vitalDetails += `Oxygen saturation is ${vitals.spo2} percent. `;
    if (vitals.heartRate) vitalDetails += `Heart rate is ${vitals.heartRate} beats per minute. `;
    if (vitals.bloodPressure) vitalDetails += `Blood pressure is ${vitals.bloodPressure}. `;
    if (vitals.temperature) vitalDetails += `Temperature is ${vitals.temperature} degrees. `;
    if (vitals.respiratoryRate) vitalDetails += `Respiratory rate is ${vitals.respiratoryRate} per minute. `;

    return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
    <Say voice="alice">
        Emergency Alert from Patient Deterioration Predictor System.
    </Say>
    <Pause length="1"/>
    <Say voice="alice">
        Patient ${patientName} in Room ${roomNumber} has ${emergencyType}.
    </Say>
    <Pause length="1"/>
    <Say voice="alice">
        ${vitalDetails}
    </Say>
    <Say voice="alice">
        Immediate medical attention required.
    </Say>
    <Pause length="1"/>
    <Say voice="alice">
        Press 1 to acknowledge this emergency alert.
    </Say>
    <Gather numDigits="1" action="/api/emergency/twilio/acknowledge" method="POST">
        <Say>Waiting for your acknowledgment.</Say>
    </Gather>
    <Say voice="alice">
        No acknowledgment received. Please respond immediately.
    </Say>
</Response>`;
}

/**
 * Generate emergency SMS message
 */
export function generateEmergencySMS(data: EmergencyCallData, patientUrl?: string): string {
    const { patientName, roomNumber, emergencyType, severity, vitals } = data;

    let vitalInfo = "";
    if (vitals.spo2) vitalInfo += `SpO2: ${vitals.spo2}% `;
    if (vitals.heartRate) vitalInfo += `HR: ${vitals.heartRate} bpm `;
    if (vitals.bloodPressure) vitalInfo += `BP: ${vitals.bloodPressure} `;

    const severityEmoji = severity === "life_threatening" ? "🚨🚨🚨" : severity === "critical" ? "🚨" : "⚠️";

    return `${severityEmoji} EMERGENCY ALERT

Patient: ${patientName}
Room: ${roomNumber}
Emergency: ${emergencyType}
${vitalInfo ? `Vitals: ${vitalInfo}` : ""}

Action Required: IMMEDIATE

${patientUrl || "Check Patient Deterioration Predictor System"}`;
}

/**
 * Initiate emergency voice call via Twilio
 */
export async function initiateEmergencyCall(
    doctorPhone: string,
    emergencyData: EmergencyCallData,
    twimlUrl?: string
): Promise<CallResult> {
    if (!twilioClient || !twilioPhoneNumber) {
        return {
            success: false,
            error: "Twilio not configured",
            fallbackToSMS: true,
        };
    }

    try {
        // If no TwiML URL provided, use inline TwiML
        const callParams: any = {
            to: doctorPhone,
            from: twilioPhoneNumber,
            statusCallback: `${process.env.BASE_URL || "http://localhost:5000"}/api/emergency/twilio/status`,
            statusCallbackEvent: ["initiated", "ringing", "answered", "completed"],
        };

        if (twimlUrl) {
            callParams.url = twimlUrl;
        } else {
            callParams.twiml = generateEmergencyTwiML(emergencyData);
        }

        const call = await twilioClient.calls.create(callParams);

        console.log(`📞 Emergency call initiated to ${doctorPhone}, SID: ${call.sid}`);

        return {
            success: true,
            callSid: call.sid,
            status: call.status,
        };
    } catch (error: any) {
        console.error("❌ Failed to initiate Twilio call:", error);
        return {
            success: false,
            error: error.message,
            fallbackToSMS: true,
        };
    }
}

/**
 * Send emergency SMS via Twilio
 */
export async function sendEmergencySMS(
    doctorPhone: string,
    emergencyData: EmergencyCallData,
    patientUrl?: string
): Promise<CallResult> {
    if (!twilioClient || !twilioPhoneNumber) {
        return {
            success: false,
            error: "Twilio not configured",
        };
    }

    try {
        const message = await twilioClient.messages.create({
            to: doctorPhone,
            from: twilioPhoneNumber,
            body: generateEmergencySMS(emergencyData, patientUrl),
        });

        console.log(`📱 Emergency SMS sent to ${doctorPhone}, SID: ${message.sid}`);

        return {
            success: true,
            callSid: message.sid,
            status: message.status,
        };
    } catch (error: any) {
        console.error("❌ Failed to send Twilio SMS:", error);
        return {
            success: false,
            error: error.message,
        };
    }
}

/**
 * Get call or message status from Twilio
 */
export async function getCallStatus(callSid: string): Promise<any> {
    if (!twilioClient) {
        throw new Error("Twilio not configured");
    }

    try {
        // Try to fetch as call first
        try {
            const call = await twilioClient.calls(callSid).fetch();
            return {
                type: "call",
                sid: call.sid,
                status: call.status,
                duration: call.duration,
                direction: call.direction,
                from: call.from,
                to: call.to,
                startTime: call.startTime,
                endTime: call.endTime,
            };
        } catch (callError) {
            // If not a call, try as message
            const message = await twilioClient.messages(callSid).fetch();
            return {
                type: "sms",
                sid: message.sid,
                status: message.status,
                direction: message.direction,
                from: message.from,
                to: message.to,
                dateSent: message.dateSent,
            };
        }
    } catch (error: any) {
        console.error("❌ Failed to get Twilio status:", error);
        throw error;
    }
}

/**
 * Check if Twilio is configured and available
 */
export function isTwilioConfigured(): boolean {
    return twilioClient !== null && twilioPhoneNumber !== null;
}

/**
 * Auto-escalate: Call primary doctor, if no answer → call backup, if no answer → send SMS to both
 */
export async function escalateEmergencyCall(
    primaryDoctorPhone: string,
    backupDoctorPhone: string | null,
    emergencyData: EmergencyCallData,
    patientUrl?: string
): Promise<{
    attempted: string[];
    successful: string[];
    failed: string[];
}> {
    const attempted: string[] = [];
    const successful: string[] = [];
    const failed: string[] = [];

    // Try primary doctor voice call
    attempted.push(`Call to ${primaryDoctorPhone}`);
    const primaryCall = await initiateEmergencyCall(primaryDoctorPhone, emergencyData);

    if (primaryCall.success && primaryCall.callSid) {
        // Wait a bit and check if answered
        await new Promise((resolve) => setTimeout(resolve, 5000));
        const status = await getCallStatus(primaryCall.callSid);

        if (status.status === "completed" || status.status === "in-progress") {
            successful.push(`Call to ${primaryDoctorPhone} answered`);
            return { attempted, successful, failed };
        }
    }

    // Primary call failed or not answered - try backup
    if (backupDoctorPhone) {
        attempted.push(`Call to ${backupDoctorPhone}`);
        const backupCall = await initiateEmergencyCall(backupDoctorPhone, emergencyData);

        if (backupCall.success && backupCall.callSid) {
            await new Promise((resolve) => setTimeout(resolve, 5000));
            const status = await getCallStatus(backupCall.callSid);

            if (status.status === "completed" || status.status === "in-progress") {
                successful.push(`Call to ${backupDoctorPhone} answered`);
                return { attempted, successful, failed };
            }
        }
    }

    // Both calls failed - send SMS to both
    attempted.push(`SMS to ${primaryDoctorPhone}`);
    const primarySMS = await sendEmergencySMS(primaryDoctorPhone, emergencyData, patientUrl);
    if (primarySMS.success) {
        successful.push(`SMS to ${primaryDoctorPhone} sent`);
    } else {
        failed.push(`SMS to ${primaryDoctorPhone} failed`);
    }

    if (backupDoctorPhone) {
        attempted.push(`SMS to ${backupDoctorPhone}`);
        const backupSMS = await sendEmergencySMS(backupDoctorPhone, emergencyData, patientUrl);
        if (backupSMS.success) {
            successful.push(`SMS to ${backupDoctorPhone} sent`);
        } else {
            failed.push(`SMS to ${backupDoctorPhone} failed`);
        }
    }

    return { attempted, successful, failed };
}
