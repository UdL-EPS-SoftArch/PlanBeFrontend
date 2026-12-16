"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { GroupService } from "@/api/groupApi";
import { PageContainer } from "@/components/common/PageContainer";
import { PageHeader } from "@/components/common/PageHeader";
import { GroupForm } from "@/components/groups/GroupForm";
import { ErrorState } from "@/components/common/ErrorState";
import { clientAuthProvider } from "@/lib/authProvider";
import { getErrorMessage } from "@/lib/errors";
import type { GroupEntity } from "@/types/group";
import { groupId } from "@/types/group";

export default function EditGroupPage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const router = useRouter();
    const [group, setGroup] = useState<GroupEntity | null>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let active = true;
        (async () => {
            try {
                const { id } = await params;
                const loaded = await new GroupService(clientAuthProvider()).getGroupById(id);
                if (active) setGroup(loaded);
            } catch (err) {
                if (active) setError(getErrorMessage(err));
            }
        })();
        return () => { active = false; };
    }, [params]);

    if (error) {
        return (
            <PageContainer width="default">
                <PageHeader title="Editar grupo" />
                <ErrorState title="No se ha podido cargar el grupo" message={error} />
            </PageContainer>
        );
    }

    if (!group) {
        return (
            <PageContainer width="default">
                <PageHeader title="Editar grupo" />
            </PageContainer>
        );
    }

    return (
        <PageContainer width="default">
            <PageHeader title="Editar grupo" description="Modifica los datos del grupo." />
            <GroupForm
                mode="edit"
                groupId={groupId(group) ?? group.id}
                initial={{
                    name: group.name,
                    description: group.description ?? "",
                    visibility: group.visibility ?? "PUBLIC",
                    avatarUrl: group.avatarUrl ?? "",
                }}
                submitLabel="Guardar cambios"
                onUpdated={() => {
                    router.push(`/groups/${groupId(group) ?? ""}`);
                }}
            />
        </PageContainer>
    );
}
