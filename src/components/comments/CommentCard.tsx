"use client";

import Link from "next/link";
import { Trash2 } from "lucide-react";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { UserAvatar } from "@/components/common/UserAvatar";
import { Button } from "@/components/ui/button";
import type { CommentView } from "@/types/comment";
import { userLabel } from "@/types/user";

function formatCommentDate(iso: string | undefined): string | undefined {
    if (!iso) return undefined;
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return undefined;
    return date.toLocaleString("es-ES", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Europe/Madrid",
    });
}

/** One comment: author, date and text, plus «Borrar» for its author or an ADMIN. */
export function CommentCard({
    comment,
    canDelete,
    onDelete,
}: {
    comment: CommentView;
    canDelete: boolean;
    onDelete: (comment: CommentView) => Promise<void>;
}) {
    const author = comment.author ?? { username: "usuario" };
    const date = formatCommentDate(comment.created);

    return (
        <li data-testid="comment-item" className="flex gap-3 rounded-lg border bg-background p-4">
            <UserAvatar user={author} size="md" className="shrink-0" />
            <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <div className="flex flex-wrap items-baseline gap-x-2">
                        {comment.author ? (
                            <Link
                                href={`/users/${comment.author.username}`}
                                data-testid="comment-author"
                                className="font-semibold underline-offset-4 hover:underline"
                            >
                                {userLabel(comment.author)}
                            </Link>
                        ) : (
                            <span data-testid="comment-author" className="font-semibold text-ink-soft">Usuario desconocido</span>
                        )}
                        {date && (
                            <time dateTime={comment.created} className="text-xs text-ink-soft">{date}</time>
                        )}
                    </div>
                    {canDelete && (
                        <ConfirmDialog
                            trigger={
                                <Button type="button" variant="ghost" size="sm" data-testid="delete-comment">
                                    <Trash2 aria-hidden="true" /> Borrar
                                </Button>
                            }
                            title="¿Borrar el comentario?"
                            description="Se eliminará para todo el mundo y no se podrá recuperar."
                            confirmLabel="Borrar comentario"
                            onConfirm={() => onDelete(comment)}
                        />
                    )}
                </div>
                <p data-testid="comment-text" className="mt-1 whitespace-pre-line break-words text-[15px] leading-relaxed">
                    {comment.text}
                </p>
            </div>
        </li>
    );
}
