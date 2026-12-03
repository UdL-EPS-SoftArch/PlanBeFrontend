"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { CommentService } from "@/api/commentApi";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { LoadingState } from "@/components/common/LoadingState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { clientAuthProvider } from "@/lib/authProvider";
import { getErrorMessage } from "@/lib/errors";
import { canDeleteComment, type CommentAuthor, type CommentView } from "@/types/comment";
import { CommentCard } from "./CommentCard";
import { CommentForm } from "./CommentForm";

export type CommentViewer = CommentAuthor & { isAdmin: boolean };

type LoadState =
    | { kind: "loading" }
    | { kind: "error"; message: string }
    | { kind: "ready"; comments: CommentView[] };

/**
 * Comments of a meetup (RF-7). The backend only returns comments of meetups the viewer can see
 * and checks author/ADMIN on delete; this section mirrors those rules to show the right actions.
 */
export function CommentSection({
    meetupId,
    canComment,
    viewer,
}: {
    meetupId: string;
    /** `false` when the meetup status does not allow comments (cancelled or finished). */
    canComment: boolean;
    /** `null` for anonymous visitors: they can only read. */
    viewer: CommentViewer | null;
}) {
    const service = useMemo(() => new CommentService(clientAuthProvider()), []);
    const [state, setState] = useState<LoadState>({ kind: "loading" });

    const fetchComments = useCallback(async (): Promise<LoadState> => {
        try {
            return { kind: "ready", comments: await service.getMeetupComments(meetupId) };
        } catch (error) {
            return { kind: "error", message: getErrorMessage(error) };
        }
    }, [meetupId, service]);

    useEffect(() => {
        let active = true;
        void fetchComments().then(next => { if (active) setState(next); });
        return () => { active = false; };
    }, [fetchComments]);

    async function retry() {
        setState({ kind: "loading" });
        setState(await fetchComments());
    }

    async function create(text: string) {
        if (!viewer) return;
        const comment = await service.createComment(meetupId, text, viewer);
        setState(current => current.kind === "ready"
            ? { kind: "ready", comments: [...current.comments, comment] }
            : { kind: "ready", comments: [comment] });
        toast.success("Comentario publicado");
    }

    async function remove(comment: CommentView) {
        try {
            await service.deleteComment(comment.id);
            setState(current => current.kind === "ready"
                ? { kind: "ready", comments: current.comments.filter(c => c.id !== comment.id) }
                : current);
            toast.success("Comentario borrado");
        } catch (error) {
            toast.error(getErrorMessage(error));
        }
    }

    const count = state.kind === "ready" ? state.comments.length : undefined;

    return (
        <section id="comentarios" aria-label="Comentarios" className="scroll-mt-8 rounded-xl border bg-card p-5">
            <div className="mb-4 flex items-center gap-2">
                <h2 className="font-display text-xl font-semibold">Comentarios</h2>
                {count !== undefined && <Badge variant="muted" data-testid="comment-count">{count}</Badge>}
            </div>

            {state.kind === "loading" && <LoadingState label="Cargando comentarios…" />}

            {state.kind === "error" && (
                <ErrorState
                    title="No se han podido cargar los comentarios"
                    message={state.message}
                    action={<Button variant="outline" onClick={() => void retry()}>Reintentar</Button>}
                />
            )}

            {state.kind === "ready" && (
                state.comments.length > 0 ? (
                    <ul data-testid="comment-list" className="flex flex-col gap-3">
                        {state.comments.map(comment => (
                            <CommentCard
                                key={comment.id}
                                comment={comment}
                                canDelete={canDeleteComment(comment, viewer)}
                                onDelete={remove}
                            />
                        ))}
                    </ul>
                ) : (
                    <EmptyState
                        icon={<MessageCircle />}
                        title="Aún no hay comentarios"
                        description={canComment && viewer
                            ? "Sé la primera persona en comentar esta quedada."
                            : "Nadie ha comentado esta quedada."}
                    />
                )
            )}

            {/* Only once the list has loaded: a comment posted earlier would be overwritten by the first load. */}
            {state.kind !== "loading" && <div className="mt-5">
                {!viewer ? (
                    <p data-testid="comment-login-hint" className="text-sm text-ink-soft">
                        Inicia sesión para comentar.
                    </p>
                ) : canComment ? (
                    <CommentForm onSubmit={create} />
                ) : (
                    <p data-testid="comments-closed" className="rounded-lg bg-muted px-4 py-3 text-sm text-ink-soft">
                        Esta quedada ya no admite comentarios nuevos.
                    </p>
                )}
            </div>}
        </section>
    );
}
