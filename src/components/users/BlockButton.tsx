"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Ban } from "lucide-react";
import { toast } from "sonner";
import { BlockService } from "@/api/blockApi";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { clientAuthProvider } from "@/lib/authProvider";
import { getErrorMessage } from "@/lib/errors";
import { BLOCK_CONSEQUENCES } from "@/types/block";

type State = { kind: "loading" } | { kind: "blocked" } | { kind: "not-blocked" };

/**
 * «Bloquear» on another user's profile (RF-11). Hidden on your own profile; once the user is blocked
 * the button gives way to a notice with a link to `/me/blocks`, where blocks are undone.
 */
export function BlockButton({ targetUsername, viewerUsername }: { targetUsername: string; viewerUsername: string }) {
    const service = useMemo(() => new BlockService(clientAuthProvider()), []);
    const [state, setState] = useState<State>({ kind: "loading" });
    const isSelf = targetUsername === viewerUsername;

    useEffect(() => {
        if (isSelf) return;
        let active = true;
        service.findBlock(viewerUsername, targetUsername)
            .then(block => { if (active) setState({ kind: block ? "blocked" : "not-blocked" }); })
            // If the check fails, offer the button: the backend answers 409 when already blocked.
            .catch(() => { if (active) setState({ kind: "not-blocked" }); });
        return () => { active = false; };
    }, [isSelf, service, targetUsername, viewerUsername]);

    if (isSelf || state.kind === "loading") return null;

    if (state.kind === "blocked") {
        return (
            <div data-testid="blocked-notice" className="flex flex-wrap items-center gap-2 text-sm">
                <Badge variant="danger">Bloqueado</Badge>
                <span className="text-ink-soft">Has bloqueado a este usuario.</span>
                <Link href="/me/blocks" className="font-medium text-primary underline-offset-4 hover:underline">
                    Gestionar bloqueos
                </Link>
            </div>
        );
    }

    async function block() {
        try {
            await service.block(targetUsername);
            setState({ kind: "blocked" });
            toast.success("Usuario bloqueado");
        } catch (error) {
            toast.error(getErrorMessage(error));
        }
    }

    return (
        <ConfirmDialog
            trigger={
                <Button type="button" variant="outline" size="sm" data-testid="block-user">
                    <Ban aria-hidden="true" /> Bloquear
                </Button>
            }
            title={`¿Bloquear a @${targetUsername}?`}
            description="Al bloquear a este usuario:"
            confirmLabel="Bloquear usuario"
            onConfirm={block}
        >
            <ul data-testid="block-consequences" className="list-disc space-y-1 pl-5 text-sm text-ink-soft">
                {BLOCK_CONSEQUENCES.map(line => <li key={line}>{line}</li>)}
            </ul>
        </ConfirmDialog>
    );
}
