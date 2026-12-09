import type { Metadata } from "next";
import Link from "next/link";
import { CalendarCheck2, CalendarSearch, Plus, Users } from "lucide-react";
import { MeetupService } from "@/api/meetupApi";
import { ParticipationService } from "@/api/participationApi";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { PageContainer } from "@/components/common/PageContainer";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { MeetupCard } from "@/components/meetups/MeetupCard";
import { getErrorMessage } from "@/lib/errors";
import { serverAuthProvider } from "@/lib/serverAuthProvider";
import { requireUser } from "@/lib/session";
import { cn } from "@/lib/utils";
import { meetupId, type Meetup } from "@/types/meetup";
import { relationId, type MyParticipationItem } from "@/types/participation";
import { userIdOf } from "@/types/user";

export const metadata: Metadata = { title: "Mis quedadas" };

type SearchParams = Record<string, string | string[] | undefined>;
type Tab = "organized" | "participating";
type Loaded<T> = { items: T[]; error?: string };

function first(value: string | string[] | undefined): string {
    return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

function tabOf(query: SearchParams): Tab {
    return first(query.tab) === "participating" ? "participating" : "organized";
}

const TABS: { id: Tab; label: string; icon: typeof Users }[] = [
    { id: "organized", label: "Organizo", icon: Users },
    { id: "participating", label: "Participo", icon: CalendarCheck2 },
];

export default async function MyMeetupsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
    const user = await requireUser("/me/meetups");
    const query = await searchParams;
    const tab = tabOf(query);
    const deleted = first(query.deleted) === "1";
    const myId = userIdOf(user);
    const auth = serverAuthProvider;

    // Both lists are loaded so the tab counters stay accurate on every navigation.
    const [organizedResult, participationResult] = await Promise.all([
        new MeetupService(auth).searchByOrganizer(myId)
            .then((items): Loaded<Meetup> => ({ items }))
            .catch((error): Loaded<Meetup> => ({ items: [], error: getErrorMessage(error) })),
        new ParticipationService(auth).findMyParticipations()
            .then((items): Loaded<MyParticipationItem> => ({ items }))
            .catch((error): Loaded<MyParticipationItem> => ({ items: [], error: getErrorMessage(error) })),
    ]);

    // The backend filters by the authenticated user, but keep the check here too: admins must not
    // see somebody else's rows, and a stale HAL cache must not leak another organizer's meetups.
    const organized = organizedResult.items.filter(meetup => {
        const organizer = relationId(meetup.organizer);
        return !organizer || organizer === myId;
    });
    const participations = participationResult.items.filter(item => {
        const participant = relationId(item.participation.participant);
        return !participant || participant === myId;
    });

    const active = tab === "organized"
        ? { items: organized, error: organizedResult.error }
        : { items: participations, error: participationResult.error };
    const counts: Record<Tab, number> = { organized: organized.length, participating: participations.length };

    return (
        <PageContainer>
            <PageHeader
                title="Mis quedadas"
                description="Todo lo que organizas y todas las quedadas a las que te has apuntado."
                actions={
                    <Button asChild data-testid="create-meetup">
                        <Link href="/meetups/new"><Plus aria-hidden="true" /> Crear quedada</Link>
                    </Button>
                }
            />

            {deleted && (
                <p role="status" className="mb-6 rounded-lg border border-success-soft bg-success-soft px-4 py-3 text-sm font-medium text-success-soft-foreground">
                    Quedada eliminada correctamente.
                </p>
            )}

            <nav role="tablist" aria-label="Mis quedadas" className="mb-6 flex w-fit gap-1 rounded-lg bg-muted p-1">
                {TABS.map(({ id, label, icon: Icon }) => (
                    <Link
                        key={id}
                        role="tab"
                        aria-selected={tab === id}
                        aria-controls={`panel-${id}`}
                        href={`/me/meetups?tab=${id}`}
                        data-testid={`tab-${id}`}
                        className={cn(
                            "inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition-colors",
                            tab === id ? "bg-background text-foreground shadow-sm" : "text-ink-soft hover:text-foreground",
                        )}
                    >
                        <Icon className="size-4" aria-hidden="true" />
                        {label}
                        <span className="rounded-full bg-muted px-2 py-0.5 text-xs tabular-nums">{counts[id]}</span>
                    </Link>
                ))}
            </nav>

            <section id={`panel-${tab}`} role="tabpanel" aria-label={tab === "organized" ? "Quedadas que organizo" : "Quedadas en las que participo"}>
                {active.error ? (
                    <ErrorState title="No hemos podido cargar tus quedadas" message={active.error} />
                ) : active.items.length === 0 ? (
                    tab === "organized" ? (
                        <EmptyState
                            icon={<CalendarSearch />}
                            title="Todavía no organizas quedadas"
                            description="Crea tu primer plan y aparecerá aquí con sus participantes."
                            action={<Button asChild><Link href="/meetups/new">Crear quedada</Link></Button>}
                        />
                    ) : (
                        <EmptyState
                            icon={<CalendarCheck2 />}
                            title="Todavía no participas en ninguna quedada"
                            description="Explora los planes disponibles y apúntate al que te apetezca."
                            action={<Button asChild variant="outline"><Link href="/meetups">Explorar quedadas</Link></Button>}
                        />
                    )
                ) : (
                    <ul className="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-5">
                        {tab === "organized"
                            ? organized.map((meetup, index) => (
                                <li key={meetupId(meetup) ?? index}>
                                    <MeetupCard meetup={meetup} context="organizer" showEdit />
                                </li>
                            ))
                            : participations.map((item, index) => (
                                <li key={`${relationId(item.participation) ?? index}-${meetupId(item.meetup) ?? index}`}>
                                    <MeetupCard
                                        meetup={item.meetup}
                                        context="participant"
                                        participationStatus={item.participation.status}
                                    />
                                </li>
                            ))}
                    </ul>
                )}
            </section>
        </PageContainer>
    );
}
