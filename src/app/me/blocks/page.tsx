import type { Metadata } from "next";
import Link from "next/link";
import { ShieldOff } from "lucide-react";
import { BlockService } from "@/api/blockApi";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { PageContainer } from "@/components/common/PageContainer";
import { PageHeader } from "@/components/common/PageHeader";
import { UserAvatar } from "@/components/common/UserAvatar";
import { UnblockButton } from "@/components/users/UnblockButton";
import { Button } from "@/components/ui/button";
import { serverAuthProvider } from "@/lib/serverAuthProvider";
import { getErrorMessage } from "@/lib/errors";
import { requireUser } from "@/lib/session";
import type { BlockView } from "@/types/block";
import { userIdOf } from "@/types/user";

export const metadata: Metadata = { title: "Usuarios bloqueados" };

function formatDate(iso: string | undefined): string | undefined {
    if (!iso) return undefined;
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return undefined;
    return date.toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Madrid" });
}

/** `/me/blocks`: the users the signed-in user has blocked, with «Desbloquear» (RF-11). */
export default async function MyBlocksPage() {
    const user = await requireUser("/me/blocks");

    let blocks: BlockView[] = [];
    let error: string | undefined;
    try {
        blocks = await new BlockService(serverAuthProvider).getMyBlocks(userIdOf(user));
    } catch (caught) {
        error = getErrorMessage(caught);
    }

    return (
        <PageContainer width="narrow">
            <PageHeader
                title="Usuarios bloqueados"
                description="No pueden apuntarse a tus quedadas ni invitarte a las suyas. Bloquea a alguien desde su perfil."
            />

            {error ? (
                <ErrorState
                    title="No hemos podido cargar tus bloqueos"
                    message={error}
                    action={<Button asChild variant="outline"><Link href="/me/blocks">Reintentar</Link></Button>}
                />
            ) : blocks.length === 0 ? (
                <EmptyState
                    icon={<ShieldOff />}
                    title="No has bloqueado a nadie"
                    description="Si alguien te molesta, entra en su perfil y pulsa «Bloquear»."
                />
            ) : (
                <ul data-testid="block-list" className="flex flex-col gap-3">
                    {blocks.map(block => {
                        const date = formatDate(block.created);
                        const blocked = {
                            username: block.blockedUsername,
                            displayName: block.blockedDisplayName,
                            avatarUrl: block.blockedAvatarUrl,
                        };
                        return (
                            <li key={block.id} data-testid="block-item" className="flex items-center gap-3 rounded-lg border bg-card p-4">
                                <UserAvatar user={blocked} size="md" className="shrink-0" />
                                <div className="min-w-0 flex-1">
                                    <Link
                                        href={`/users/${block.blockedUsername}`}
                                        data-testid="block-username"
                                        className="font-semibold underline-offset-4 hover:underline"
                                    >
                                        {block.blockedUsername}
                                    </Link>
                                    {date && <p className="text-xs text-ink-soft">Bloqueado el {date}</p>}
                                </div>
                                <UnblockButton blockId={block.id} username={block.blockedUsername} />
                            </li>
                        );
                    })}
                </ul>
            )}
        </PageContainer>
    );
}
