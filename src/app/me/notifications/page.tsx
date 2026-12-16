import type { Metadata } from "next";
import Link from "next/link";
import { NotificationService, type NotificationPage } from "@/api/notificationApi";
import { ErrorState } from "@/components/common/ErrorState";
import { PageContainer } from "@/components/common/PageContainer";
import { PageHeader } from "@/components/common/PageHeader";
import { NotificationList } from "@/components/notifications/NotificationList";
import { Button } from "@/components/ui/button";
import {
    Pagination,
    PaginationContent,
    PaginationItem,
    PaginationLink,
} from "@/components/ui/pagination";
import { serverAuthProvider } from "@/lib/serverAuthProvider";
import { getErrorMessage } from "@/lib/errors";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Notificaciones" };

const PAGE_SIZE = 20;

type SearchParams = Record<string, string | string[] | undefined>;

type Loaded =
    | { kind: "data"; list: NotificationPage; unread: number }
    | { kind: "error"; message: string };

function pageOf(query: SearchParams): number {
    const raw = Array.isArray(query.page) ? query.page[0] : query.page;
    return Math.max(0, Number.parseInt(raw ?? "", 10) || 0);
}

function pageHref(page: number): string {
    return page > 0 ? `/me/notifications?page=${page}` : "/me/notifications";
}

async function load(page: number): Promise<Loaded> {
    const service = new NotificationService(serverAuthProvider);
    try {
        const [list, unread] = await Promise.all([service.getNotifications(page, PAGE_SIZE), service.getUnread(1)]);
        return { kind: "data", list, unread: unread.total };
    } catch (error) {
        return { kind: "error", message: getErrorMessage(error) };
    }
}

/** `/me/notifications`: the signed-in user's inbox (RF-10). The backend only returns their own notifications. */
export default async function NotificationsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
    await requireUser("/me/notifications");
    const page = pageOf(await searchParams);
    const result = await load(page);

    return (
        <PageContainer width="narrow">
            <PageHeader
                title="Notificaciones"
                description="Invitaciones, cambios en tus quedadas, plazas liberadas y solicitudes de tus grupos."
            />

            {result.kind === "error" ? (
                <ErrorState
                    title="No hemos podido cargar tus notificaciones"
                    message={result.message}
                    action={<Button asChild variant="outline"><Link href={pageHref(page)}>Reintentar</Link></Button>}
                />
            ) : (
                <div className="flex flex-col gap-6">
                    {/* The key remounts the list when the page or the data changes (router.refresh). */}
                    <NotificationList
                        key={`${page}-${result.unread}-${result.list.items.map(item => `${item.id}:${item.read}`).join(",")}`}
                        initialItems={result.list.items}
                        initialUnread={result.unread}
                    />
                    <NotificationPagination page={result.list.page?.number ?? page} totalPages={result.list.page?.totalPages ?? 1} />
                </div>
            )}
        </PageContainer>
    );
}

function NotificationPagination({ page, totalPages }: { page: number; totalPages: number }) {
    if (totalPages <= 1) return null;
    return (
        <Pagination>
            <PaginationContent>
                {page > 0 && (
                    <PaginationItem>
                        <PaginationLink href={pageHref(page - 1)} aria-label="Página anterior">Anterior</PaginationLink>
                    </PaginationItem>
                )}
                <PaginationItem>
                    <PaginationLink href={pageHref(page)} isActive aria-label={`Página ${page + 1} de ${totalPages}`}>
                        {page + 1}
                    </PaginationLink>
                </PaginationItem>
                {page < totalPages - 1 && (
                    <PaginationItem>
                        <PaginationLink href={pageHref(page + 1)} aria-label="Página siguiente">Siguiente</PaginationLink>
                    </PaginationItem>
                )}
            </PaginationContent>
        </Pagination>
    );
}
