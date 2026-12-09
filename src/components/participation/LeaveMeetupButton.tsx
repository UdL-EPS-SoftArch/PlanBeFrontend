"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { LogOut } from "lucide-react";
import { ParticipationService } from "@/api/participationApi";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { clientAuthProvider } from "@/lib/authProvider";
import { getErrorMessage } from "@/lib/errors";
import type { ParticipationStatus } from "@/types/participation";

/**
 * "Abandonar" with a confirmation step (RF-4.4). The backend marks the participation CANCELLED and,
 * if the user had a confirmed spot, gives it to the first person on the waiting list.
 */
export function LeaveMeetupButton({
    participationId,
    status,
    disabled = false,
    size = "default",
    onError,
}: {
    participationId: number | string;
    status?: ParticipationStatus;
    disabled?: boolean;
    size?: "default" | "sm";
    /** Lets the parent show the error next to its other actions; a toast is always shown. */
    onError?: (message: string) => void;
}) {
    const router = useRouter();
    const service = useMemo(() => new ParticipationService(clientAuthProvider()), []);
    const waiting = status === "WAITING";

    async function leave() {
        try {
            await service.leave(participationId);
            toast.success(waiting ? "Has salido de la lista de espera" : "Has abandonado la quedada");
            router.refresh();
        } catch (caught) {
            const message = getErrorMessage(caught);
            toast.error(message);
            onError?.(message);
        }
    }

    return (
        <ConfirmDialog
            trigger={
                <Button type="button" variant="outline" size={size} data-testid="leave-meetup" disabled={disabled}>
                    <LogOut aria-hidden="true" />
                    {waiting ? "Salir de la lista de espera" : "Abandonar"}
                </Button>
            }
            title={waiting ? "¿Salir de la lista de espera?" : "¿Abandonar la quedada?"}
            description={waiting
                ? "Perderás tu turno. Si vuelves a apuntarte, entrarás al final de la lista."
                : "Liberarás tu plaza y, si hay lista de espera, pasará a la siguiente persona. Si vuelves a apuntarte, puede que ya no quede sitio."}
            confirmLabel={waiting ? "Salir de la lista" : "Abandonar quedada"}
            onConfirm={leave}
        />
    );
}
