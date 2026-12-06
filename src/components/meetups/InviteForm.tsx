"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { InvitationService } from "@/api/invitationApi";
import { UsersService } from "@/api/userApi";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { clientAuthProvider } from "@/lib/authProvider";
import { getErrorMessage } from "@/lib/errors";
import { userLabel, type User } from "@/types/user";

const SEARCH_DELAY_MS = 250;
const MAX_SUGGESTIONS = 8;

/**
 * Organizer form to invite somebody to a meetup (RF-4.3). As the organizer types, matching
 * usernames are offered through a native `<datalist>`, which keeps keyboard and screen reader
 * support for free. The backend still validates the invitee, duplicates and permissions.
 */
export function InviteForm({
    meetupId,
    organizerUsername,
    onInvited,
}: {
    meetupId: string;
    organizerUsername?: string;
    onInvited?: () => void;
}) {
    const services = useMemo(() => {
        const auth = clientAuthProvider();
        return { invitations: new InvitationService(auth), users: new UsersService(auth) };
    }, []);
    const [invitee, setInvitee] = useState("");
    const [suggestions, setSuggestions] = useState<User[]>([]);
    const [sending, setSending] = useState(false);
    const [error, setError] = useState<string | null>(null);
    // Suggestions of a previous, longer query are hidden instead of reset inside the effect.
    const visibleSuggestions = invitee.trim().length < 2 ? [] : suggestions;

    useEffect(() => {
        const text = invitee.trim();
        if (text.length < 2) return;
        let active = true;
        const timer = setTimeout(() => {
            services.users.searchUsers(text)
                .then(users => {
                    if (!active) return;
                    setSuggestions(users
                        .filter(user => user.username && user.username !== organizerUsername)
                        .slice(0, MAX_SUGGESTIONS));
                })
                .catch(() => {
                    // Suggestions are a convenience: typing the exact username still works.
                    if (active) setSuggestions([]);
                });
        }, SEARCH_DELAY_MS);
        return () => {
            active = false;
            clearTimeout(timer);
        };
    }, [invitee, organizerUsername, services]);

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const username = invitee.trim();
        if (!username || sending) return;
        setSending(true);
        setError(null);
        try {
            await services.invitations.invite(meetupId, username);
            toast.success(`Invitación enviada a ${username}`);
            setInvitee("");
            setSuggestions([]);
            onInvited?.();
        } catch (caught) {
            const message = getErrorMessage(caught);
            setError(message);
            toast.error(message);
        } finally {
            setSending(false);
        }
    }

    return (
        <form
            onSubmit={event => void submit(event)}
            data-testid="invite-form"
            className="mt-4 flex flex-col gap-2 rounded-lg border p-3"
            noValidate
        >
            <Label htmlFor="invitee">Nombre de usuario a invitar</Label>
            <div className="flex gap-2">
                <Input
                    id="invitee"
                    name="invitee"
                    autoComplete="off"
                    placeholder="Escribe al menos 2 letras"
                    list="invitee-suggestions"
                    aria-describedby={error ? "invite-error" : "invitee-help"}
                    aria-invalid={error ? true : undefined}
                    value={invitee}
                    onChange={event => {
                        setInvitee(event.target.value);
                        setError(null);
                    }}
                />
                <datalist id="invitee-suggestions" data-testid="invitee-suggestions">
                    {visibleSuggestions.map(user => (
                        <option key={user.username} value={user.username}>
                            {userLabel(user) !== user.username ? userLabel(user) : undefined}
                        </option>
                    ))}
                </datalist>
                <Button type="submit" data-testid="send-invite" disabled={sending || !invitee.trim()}>
                    {sending ? "Enviando…" : "Enviar"}
                </Button>
            </div>
            {error ? (
                <p id="invite-error" role="alert" data-testid="invite-error" className="text-sm text-destructive">
                    {error}
                </p>
            ) : (
                <p id="invitee-help" className="text-xs text-ink-soft">
                    Recibirá un aviso y podrá aceptar o rechazar la invitación desde «Invitaciones».
                </p>
            )}
        </form>
    );
}
