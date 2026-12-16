import { toast as sonnerToast } from "sonner";

type ToastOptions = {
    title: string;
    description?: string;
    variant?: "default" | "destructive";
};

/**
 * Thin adapter over Sonner kept for the pages that still call `useToast()`. Every toast goes
 * through the single `<Toaster />` of the root layout; the id makes a repeated toast (double
 * submit, React strict mode) replace the visible one instead of stacking a duplicate.
 */
export function notify({ title, description, variant = "default" }: ToastOptions) {
    const options = { description, id: `${variant}:${title}:${description ?? ""}` };
    if (variant === "destructive") sonnerToast.error(title, options);
    else sonnerToast.success(title, options);
}

export function useToast() {
    return { toast: notify };
}
