import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App"; // Keep original App import path
import "./index.css";
import "./lib/i18n";
import { registerServiceWorker } from "./lib/pwa"; // New import
import { initSentry, reportWebVitals } from "./lib/sentry.client";

// Initialize Sentry before anything else for comprehensive error tracking
initSentry();

// Register service worker for PWA functionality
if (import.meta.env.PROD) {
    registerServiceWorker().then((registration) => {
        if (registration) {
            console.log('Service worker registered');
        }
    });
}

// Report Web Vitals to Sentry
reportWebVitals();

createRoot(document.getElementById("root")!).render(
    <StrictMode>
        <App />
    </StrictMode>
);
