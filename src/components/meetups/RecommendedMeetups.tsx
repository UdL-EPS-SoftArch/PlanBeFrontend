import Link from "next/link";
import { CalendarSearch, Sparkles, UserRoundPen } from "lucide-react";
import { RecommendationService } from "@/api/recommendationApi";
import { UsersService } from "@/api/userApi";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { CardGridSkeleton } from "@/components/common/LoadingState";
import { Button } from "@/components/ui/button";
import { serverAuthProvider } from "@/lib/serverAuthProvider";
import { meetupId } from "@/types/meetup";
import type { MissingProfileField, RecommendationsResult } from "@/types/recommendation";
import type { User } from "@/types/user";
import { MeetupCard } from "./MeetupCard";

/** How many recommendations the home shows before "Ver todas". */
export const HOME_RECOMMENDATIONS = 6;

function missingText(missing: MissingProfileField[]): string {
    if (missing.length === 2) return "Añade tu ciudad y al menos un interés a tu perfil";
    return missing[0] === "city" ? "Añade tu ciudad a tu perfil" : "Añade al menos un interés a tu perfil";
}

/** Body of the recommendations: cards, or the reason there are none (RF-9). */
export function RecommendedMeetupsList({ result, user }: { result: RecommendationsResult; user: User }) {
    if (result.kind === "error") {
        return (
            <ErrorState
                title="No hemos podido cargar tus recomendaciones"
                message={result.message}
            />
        );
    }

    if (result.kind === "incomplete-profile") {
        return (
            <div data-testid="recommended-incomplete-profile">
                <EmptyState
                    icon={<UserRoundPen />}
                    title="Completa tu perfil para recibir recomendaciones"
                    description={`${missingText(result.missing)}: te recomendaremos planes de tu ciudad que encajen con lo que te gusta.`}
                    action={
                        <Button asChild>
                            <Link href={`/users/${user.username}`} data-testid="complete-profile-link">Completar mi perfil</Link>
                        </Button>
                    }
                />
            </div>
        );
    }

    if (result.meetups.length === 0) {
        return (
            <div data-testid="recommended-empty">
                <EmptyState
                    icon={<CalendarSearch />}
                    title="Ahora mismo no hay planes que encajen contigo"
                    description={`Buscamos quedadas públicas y abiertas en ${result.city} que coincidan con tus intereses. Añade más intereses o echa un vistazo a todas las quedadas.`}
                    action={
                        <div className="flex flex-wrap justify-center gap-2">
                            <Button asChild variant="outline"><Link href="/meetups">Explorar quedadas</Link></Button>
                            <Button asChild variant="ghost"><Link href={`/users/${user.username}`}>Revisar mis intereses</Link></Button>
                        </div>
                    }
                />
            </div>
        );
    }

    return (
        <ul data-testid="recommended-list" className="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-5">
            {result.meetups.map((meetup, i) => (
                <li key={meetupId(meetup) ?? i}>
                    <MeetupCard meetup={meetup} />
                </li>
            ))}
        </ul>
    );
}

function SectionHeading({ subtitle, viewAll }: { subtitle?: string; viewAll: boolean }) {
    return (
        <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-col gap-1">
                <h2 id="recomendadas" className="flex items-center gap-2 text-[32px] font-bold tracking-[-0.02em]">
                    <Sparkles className="size-7 text-brand" aria-hidden="true" /> Recomendadas para ti
                </h2>
                {subtitle && <p className="text-[15px] text-ink-soft">{subtitle}</p>}
            </div>
            {viewAll && (
                <Link
                    href="/meetups/recommended"
                    data-testid="recommended-view-all"
                    className="py-2.5 text-[15px] font-semibold text-primary hover:underline"
                >
                    Ver todas →
                </Link>
            )}
        </div>
    );
}

/** Placeholder while the section loads; only rendered when a session cookie exists. */
export function RecommendedMeetupsSkeleton() {
    return (
        <section aria-labelledby="recomendadas" className="mx-auto flex w-full max-w-[1240px] flex-col gap-6 px-5 pb-6 pt-6">
            <SectionHeading viewAll={false} />
            <CardGridSkeleton count={3} />
        </section>
    );
}

/**
 * "Recomendadas para ti" block of the home (RF-9). Anonymous visitors, or a stale cookie the
 * backend rejects, get nothing at all; any backend error stays inside the block.
 */
export async function RecommendedMeetupsSection() {
    let user: User | null = null;
    try {
        user = await new UsersService(serverAuthProvider).getCurrentUser();
    } catch {
        user = null;
    }
    if (!user) return null;

    const result = await new RecommendationService(serverAuthProvider).load(user, HOME_RECOMMENDATIONS);
    const viewAll = result.kind === "ready" && result.total > 0;
    const subtitle = result.kind === "ready" ? `Planes en ${result.city} que encajan con tus intereses.` : undefined;

    return (
        <section
            aria-labelledby="recomendadas"
            data-testid="recommended-section"
            className="mx-auto flex w-full max-w-[1240px] flex-col gap-6 px-5 pb-6 pt-6"
        >
            <SectionHeading subtitle={subtitle} viewAll={viewAll} />
            <RecommendedMeetupsList result={result} user={user} />
        </section>
    );
}
