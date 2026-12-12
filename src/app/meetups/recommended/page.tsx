import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { RecommendationService } from "@/api/recommendationApi";
import { PageContainer } from "@/components/common/PageContainer";
import { PageHeader } from "@/components/common/PageHeader";
import { RecommendedMeetupsList } from "@/components/meetups/RecommendedMeetups";
import { serverAuthProvider } from "@/lib/serverAuthProvider";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Recomendadas para ti" };

/** Every recommendation of the signed-in user ("Ver todas" from the home, RF-9). */
export default async function RecommendedMeetupsPage() {
    const user = await requireUser("/meetups/recommended");
    const result = await new RecommendationService(serverAuthProvider).load(user);

    const description = result.kind === "ready"
        ? `${result.total} ${result.total === 1 ? "quedada pública y abierta" : "quedadas públicas y abiertas"} en ${result.city} que coinciden con tus intereses, de la más próxima a la más lejana.`
        : "Quedadas públicas y abiertas de tu ciudad que coinciden con tus intereses.";

    return (
        <PageContainer>
            <Link href="/meetups" className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-ink-soft hover:text-foreground">
                <ArrowLeft className="size-4" aria-hidden="true" /> Todas las quedadas
            </Link>
            <PageHeader title="Recomendadas para ti" description={description} />
            <RecommendedMeetupsList result={result} user={user} />
        </PageContainer>
    );
}
