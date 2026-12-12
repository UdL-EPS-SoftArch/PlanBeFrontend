import type { Metadata } from "next";
import Link from "next/link";
import { Inbox, Send } from "lucide-react";
import { InvitationService } from "@/api/invitationApi";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { PageContainer } from "@/components/common/PageContainer";
import { PageHeader } from "@/components/common/PageHeader";
import { InvitationCard } from "@/components/invitations/InvitationCard";
import { Button } from "@/components/ui/button";
import { serverAuthProvider } from "@/lib/serverAuthProvider";
import { getErrorMessage } from "@/lib/errors";
import { requireUser } from "@/lib/session";
import { cn } from "@/lib/utils";
import { isPendingInvitation, type InvitationDirection, type InvitationItem } from "@/types/invitation";
import { userIdOf } from "@/types/user";

export const metadata: Metadata = { title: "Invitaciones" };

type SearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string {
    return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

const TABS: { id: InvitationDirection; label: string; icon: typeof Inbox }[] = [
    { id: "received", label: "Recibidas", icon: Inbox },
    { id: "sent", label: "Enviadas", icon: Send },
];

/** Pending invitations first (they need an answer), then the newest. */
function byPendingThenNewest(a: InvitationItem, b: InvitationItem): number {
    const pending = Number(isPendingInvitation(b.status)) - Number(isPendingInvitation(a.status));
    if (pending !== 0) return pending;
    return (b.created ?? "").localeCompare(a.created ?? "");
}

export default async function MyInvitationsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
    const user = await requireUser("/me/invitations");
    const query = await searchParams;
    const tab: InvitationDirection = first(query.tab) === "sent" ? "sent" : "received";

    let items: InvitationItem[] = [];
    let error: string | undefined;
    try {
        items = await new InvitationService(serverAuthProvider).findMine(userIdOf(user));
    } catch (caught) {
        error = getErrorMessage(caught);
    }

    const byTab: Record<InvitationDirection, InvitationItem[]> = {
        received: items.filter(item => item.direction === "received").sort(byPendingThenNewest),
        sent: items.filter(item => item.direction === "sent").sort(byPendingThenNewest),
    };
    const pendingReceived = byTab.received.filter(item => isPendingInvitation(item.status)).length;
    const visible = byTab[tab];

    return (
        <PageContainer>
            <PageHeader
                title="Invitaciones"
                description={pendingReceived > 0
                    ? `Tienes ${pendingReceived} ${pendingReceived === 1 ? "invitación pendiente" : "invitaciones pendientes"} de responder.`
                    : "Las invitaciones que te han enviado y las que has enviado a otras personas."}
            />

            <nav role="tablist" aria-label="Invitaciones" className="mb-6 flex w-fit gap-1 rounded-lg bg-muted p-1">
                {TABS.map(({ id, label, icon: Icon }) => (
                    <Link
                        key={id}
                        role="tab"
                        aria-selected={tab === id}
                        aria-controls={`panel-${id}`}
                        href={`/me/invitations?tab=${id}`}
                        data-testid={`tab-${id}`}
                        className={cn(
                            "inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition-colors",
                            tab === id ? "bg-background text-foreground shadow-sm" : "text-ink-soft hover:text-foreground",
                        )}
                    >
                        <Icon className="size-4" aria-hidden="true" />
                        {label}
                        <span className="rounded-full bg-muted px-2 py-0.5 text-xs tabular-nums">{byTab[id].length}</span>
                    </Link>
                ))}
            </nav>

            <section
                id={`panel-${tab}`}
                role="tabpanel"
                aria-label={tab === "received" ? "Invitaciones recibidas" : "Invitaciones enviadas"}
            >
                {error ? (
                    <ErrorState title="No hemos podido cargar tus invitaciones" message={error} />
                ) : visible.length === 0 ? (
                    tab === "received" ? (
                        <EmptyState
                            icon={<Inbox />}
                            title="No tienes invitaciones"
                            description="Cuando alguien te invite a una quedada, aparecerá aquí para que la aceptes o la rechaces."
                            action={<Button asChild variant="outline"><Link href="/meetups">Explorar quedadas</Link></Button>}
                        />
                    ) : (
                        <EmptyState
                            icon={<Send />}
                            title="No has enviado invitaciones"
                            description="Desde el detalle de una quedada que organizas puedes invitar a otras personas con «Invitar»."
                            action={<Button asChild variant="outline"><Link href="/me/meetups">Ver mis quedadas</Link></Button>}
                        />
                    )
                ) : (
                    <ul className="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-5">
                        {visible.map(item => (
                            <li key={item.id}>
                                <InvitationCard item={item} />
                            </li>
                        ))}
                    </ul>
                )}
            </section>
        </PageContainer>
    );
}
