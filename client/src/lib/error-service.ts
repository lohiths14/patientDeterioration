import { toast } from "@/hooks/use-toast";

class ErrorService {
    private static instance: ErrorService;

    private constructor() { }

    public static getInstance(): ErrorService {
        if (!ErrorService.instance) {
            ErrorService.instance = new ErrorService();
        }
        return ErrorService.instance;
    }

    public logError(error: Error | unknown, context?: object) {
        // In a real app, this would send to Sentry or another logging service
        console.error("ErrorService caught error:", error, context);
    }

    public showErrorToast(message: string, title: string = "Error") {
        toast({
            variant: "destructive",
            title: title,
            description: message,
        });
    }

    public handleApiError(error: Error | unknown) {
        this.logError(error, { type: "API_ERROR" });

        let message = "An unexpected error occurred.";
        if (error instanceof Error) {
            message = error.message;
        }

        this.showErrorToast(message, "Request Failed");
    }
}

export const errorService = ErrorService.getInstance();
