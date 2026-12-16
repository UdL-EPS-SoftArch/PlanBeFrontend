"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { GroupService } from "@/api/groupApi";
import { clientAuthProvider } from "@/lib/authProvider";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";

export function GroupActions({ groupId }: { groupId: string | number }) {
    return (
        <div className="flex flex-wrap gap-3">
            <LinkEditGroup groupId={groupId} />
            <DeleteGroupButton groupId={groupId} />
        </div>
    );
}

function LinkEditGroup({ groupId }: { groupId: string | number }) {
    return (
        <a href={`/groups/${groupId}/edit`}>
            <Button data-testid="edit-group">Editar grupo</Button>
        </a>
    );
}

function DeleteGroupButton({ groupId }: { groupId: string | number }) {
    const router = useRouter();

    return (
        <ConfirmDialog
            trigger={
                <Button data-testid="delete-group" variant="destructive">
                    Eliminar grupo
                </Button>
            }
            title="Eliminar grupo"
            description="¿Estás seguro de que quieres eliminar este grupo? Esta acción no se puede deshacer."
            onConfirm={async () => {
                const service = new GroupService(clientAuthProvider());
                await service.deleteGroup(groupId);
                router.push("/me/groups");
            }}
        />
    );
}
