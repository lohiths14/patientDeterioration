import type { CapacitorConfig } from "@capacitor/cli";

/**
 * Capacitor Configuration
 * Enables building native iOS and Android apps from this web application
 *
 * Setup Instructions:
 * 1. npm install @capacitor/core @capacitor/cli @capacitor/ios @capacitor/android
 * 2. npx cap init "Patient Deterioration Predictor" "com.healthcare.pdp"
 * 3. npm run build
 * 4. npx cap add ios    (for iOS)
 * 5. npx cap add android (for Android)
 * 6. npx cap sync
 * 7. npx cap open ios   (opens in Xcode)
 * 8. npx cap open android (opens in Android Studio)
 */

const config: CapacitorConfig = {
    appId: "com.healthcare.pdp",
    appName: "Patient Deterioration Predictor",
    webDir: "dist/public",
    bundledWebRuntime: false,

    // Server configuration for development
    server: {
        // Use local development server during development
        // Comment out for production builds
        // url: "http://localhost:5000",
        cleartext: true, // Allow HTTP for development
    },

    // iOS specific configuration
    ios: {
        contentInset: "always",
        preferredContentMode: "mobile",
        scheme: "Patient Deterioration Predictor",
    },

    // Android specific configuration
    android: {
        allowMixedContent: true,
        captureInput: true,
        webContentsDebuggingEnabled: true, // Set to false for production
    },

    // Plugins configuration
    plugins: {
        // Push notifications
        PushNotifications: {
            presentationOptions: ["badge", "sound", "alert"],
        },

        // Status bar styling
        StatusBar: {
            style: "dark",
            backgroundColor: "#0f172a", // Match app dark theme
        },

        // Splash screen
        SplashScreen: {
            launchAutoHide: true,
            launchShowDuration: 2000,
            backgroundColor: "#0f172a",
            androidSplashResourceName: "splash",
            androidScaleType: "CENTER_CROP",
            showSpinner: true,
            spinnerColor: "#3b82f6",
        },

        // Keyboard behavior
        Keyboard: {
            resize: "body",
            style: "dark",
        },
    },
};

export default config;
