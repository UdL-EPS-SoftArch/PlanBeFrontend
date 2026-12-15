"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/app/components/authentication";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { clientAuthProvider } from "@/lib/authProvider";
import { isWebMcpSupported, registerTools } from "@/lib/webmcp/registerTools";
import { meetupTools } from "@/lib/webmcp/tools/meetupTools";
import { sessionTools } from "@/lib/webmcp/tools/sessionTools";
import type { Meetup } from "@/types/meetup";

type PendingJoin = { key: number; meetup: Meetup; resolve: (accepted: boolean) => void };

function formatStart(value: string): string {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return date.toLocaleString("es-ES", { dateStyle: "full", timeStyle: "short" });
}

/**
 * Exposes PlanBe to the browser's AI agent through WebMCP (RF-9 extra, issue #105). Renders
 * nothing and registers nothing in browsers without WebMCP. Read-only tools are always exposed;
 * the ones that need a session only while a user is signed in, and are re-registered when the
 * session changes. `join_meetup` waits for the user to accept this dialog before posting.
 */
export function WebMcpTools() {
    const { user, loading } = useAuth();
    const router = useRouter();
    const [pending, setPending] = useState<PendingJoin | null>(null);
    const pendingRef = useRef<PendingJoin | null>(null);
    const requests = useRef(0);

    const answer = useCallback((accepted: boolean) => {
        const current = pendingRef.current;
        pendingRef.current = null;
        setPending(null);
        current?.resolve(accepted);
        if (accepted) router.refresh();
    }, [router]);

    const confirmJoin = useCallback((meetup: Meetup) => new Promise<boolean>(resolve => {
        // Only one confirmation at a time: a new request declines the previous one.
        pendingRef.current?.resolve(false);
        const next = { key: ++requests.current, meetup, resolve };
        pendingRef.current = next;
        setPending(next);
    }), []);

    useEffect(() => {
        if (loading || !isWebMcpSupported()) return;
        const authProvider = clientAuthProvider();
        const tools = [
            ...meetupTools(authProvider, user),
            ...(user ? sessionTools(authProvider, user, confirmJoin) : []),
        ];
        return registerTools(tools);
    }, [user, loading, confirmJoin]);

    // A pending confirmation must not outlive the session that asked for it.
    useEffect(() => {
        if (!user && pendingRef.current) answer(false);
    }, [user, answer]);

    if (!pending) return null;

    // A fresh dialog per request: reopening the same Radix dialog right after closing it can leave
    // its overlay above the content, blocking the buttons.
    return (
        <Dialog key={pending.key} open onOpenChange={open => { if (!open) answer(false); }}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>¿Apuntarte a esta quedada?</DialogTitle>
                    <DialogDescription>
                        Un asistente de IA de tu navegador quiere apuntarte en tu nombre. No se enviará nada sin tu confirmación.
                    </DialogDescription>
                </DialogHeader>
                <div className="space-y-1 text-sm">
                    <p className="font-semibold">{pending.meetup.title}</p>
                    <p className="text-muted-foreground">{formatStart(pending.meetup.startDate)}</p>
                    {pending.meetup.location?.city && <p className="text-muted-foreground">{pending.meetup.location.city}</p>}
                </div>
                <DialogFooter>
                    <Button variant="ghost" onClick={() => answer(false)}>No, gracias</Button>
                    <Button onClick={() => answer(true)}>Sí, apuntarme</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
