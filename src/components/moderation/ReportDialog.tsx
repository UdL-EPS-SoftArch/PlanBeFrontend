"use client";

import { useState } from "react";
import { useForm, useWatch, type SubmitHandler } from "react-hook-form";
import { Flag } from "lucide-react";
import { toast } from "sonner";
import { ReportService } from "@/api/reportApi";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { clientAuthProvider } from "@/lib/authProvider";
import { getErrorMessage, HalError } from "@/lib/errors";
import { REPORT_REASON_MAX_LENGTH, validateReportReason } from "@/types/report";

type ReportFormValues = { reason: string };

/**
 * «Reportar» for a user, a meetup or a review (RF-11). The reason is required and limited to the
 * backend maximum; the backend sets reporter, `OPEN` status and date. Callers hide it on the
 * viewer's own content.
 */
export function ReportDialog({
    targetUri,
    targetLabel,
    triggerLabel = "Reportar",
    size = "sm",
}: {
    /** `/users/{id}`, `/meetups/{id}` or `/reviews/{id}`. */
    targetUri: string;
    /** What is being reported, for the title: «este usuario», «esta quedada»… */
    targetLabel: string;
    triggerLabel?: string;
    size?: "sm" | "default";
}) {
    const [open, setOpen] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const {
        register,
        handleSubmit,
        reset,
        control,
        formState: { errors, isSubmitting },
    } = useForm<ReportFormValues>({ defaultValues: { reason: "" } });
    const length = useWatch({ control, name: "reason" })?.length ?? 0;

    function onOpenChange(next: boolean) {
        setOpen(next);
        if (!next) {
            reset({ reason: "" });
            setError(null);
        }
    }

    const submit: SubmitHandler<ReportFormValues> = async ({ reason }) => {
        setError(null);
        try {
            await new ReportService(clientAuthProvider()).createReport(targetUri, reason);
            onOpenChange(false);
            toast.success("Reporte enviado. El equipo de moderación lo revisará.");
        } catch (err) {
            setError(err instanceof HalError ? err.fieldMessage("reason") ?? getErrorMessage(err) : getErrorMessage(err));
        }
    };

    const fieldError = errors.reason?.message;

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogTrigger asChild>
                <Button type="button" variant="ghost" size={size} data-testid="report-button">
                    <Flag aria-hidden="true" /> {triggerLabel}
                </Button>
            </DialogTrigger>
            <DialogContent>
                <form onSubmit={handleSubmit(submit)} noValidate className="flex flex-col gap-4" data-testid="report-form">
                    <DialogHeader>
                        <DialogTitle>Reportar {targetLabel}</DialogTitle>
                        <DialogDescription>
                            Cuéntanos qué pasa. Solo lo verá el equipo de moderación.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="flex flex-col gap-2">
                        <Label htmlFor="report-reason">Motivo</Label>
                        <Textarea
                            id="report-reason"
                            rows={4}
                            maxLength={REPORT_REASON_MAX_LENGTH}
                            // Fixed size with its own scroll: auto-sizing to the content made the dialog
                            // keep resizing with long unbroken text.
                            className="field-sizing-fixed max-h-48 min-w-0 resize-none overflow-y-auto break-all"
                            placeholder="Por ejemplo: contenido ofensivo, spam, suplantación…"
                            aria-invalid={!!fieldError}
                            aria-describedby="report-reason-help"
                            {...register("reason", { validate: value => validateReportReason(value) ?? true })}
                        />
                        <p
                            id="report-reason-help"
                            className={length > REPORT_REASON_MAX_LENGTH ? "text-xs text-destructive" : "text-xs text-ink-soft"}
                        >
                            {length} / {REPORT_REASON_MAX_LENGTH}
                        </p>
                        {(fieldError || error) && (
                            <p role="alert" data-testid="report-reason-error" className="text-sm text-destructive">
                                {fieldError ?? error}
                            </p>
                        )}
                    </div>
                    <DialogFooter>
                        <DialogClose asChild>
                            <Button type="button" variant="ghost" disabled={isSubmitting}>Cancelar</Button>
                        </DialogClose>
                        <Button type="submit" variant="destructive" data-testid="submit-report" disabled={isSubmitting}>
                            {isSubmitting ? "Enviando…" : "Enviar reporte"}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
