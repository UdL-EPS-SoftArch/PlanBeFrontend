"use client";

import { RequireAuth } from "@/components/common/RequireAuth";
import { GroupForm } from "@/components/groups/GroupForm";
import { clientAuthProvider } from "@/lib/authProvider";
import { GroupService } from "@/api/groupApi";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function NewGroupPage() {
    const router = useRouter();
    const [error, setError] = useState<string | null>(null);

    return (
        <RequireAuth>
            <GroupForm
                mode="create"
                submitLabel="Crear grupo"
                onCreated={(groupId) => {
                    router.push(`/groups/${groupId}`);
                }}
            />
        </RequireAuth>
    );
}
