"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { BlockService } from "@/api/blockApi";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { clientAuthProvider } from "@/lib/authProvider";
import { getErrorMessage } from "@/lib/errors";

/** «Desbloquear» in `/me/blocks`: `DELETE /blocks/{id}` and refresh the server-rendered list. */
export function UnblockButton({ blockId, username }: { blockId: number; username: string }) {
    const router = useRouter();

    async function unblock() {
        try {
            await new BlockService(clientAuthProvider()).unblock(blockId);
            toast.success(`Has desbloqueado a @${username}`);
            router.refresh();
        } catch (error) {
            toast.error(getErrorMessage(error));
        }
    }

    return (
        <ConfirmDialog
            trigger={<Button type="button" variant="outline" size="sm" data-testid="unblock-user">Desbloquear</Button>}
            title={`¿Desbloquear a @${username}?`}
            description="Podrá volver a apuntarse a tus quedadas e invitarte a las suyas. No recuperará las plazas ni las invitaciones que perdió al bloquearle."
            confirmLabel="Desbloquear"
            destructive={false}
            onConfirm={unblock}
        />
    );
}
