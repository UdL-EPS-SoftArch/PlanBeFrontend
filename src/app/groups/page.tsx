import Link from "next/link";
import { Suspense } from "react";
import { UsersService } from "@/api/userApi";
import { GroupService } from "@/api/groupApi";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { CardGridSkeleton } from "@/components/common/LoadingState";
import { PageContainer } from "@/components/common/PageContainer";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import {
    Pagination,
    PaginationContent,
    PaginationItem,
    PaginationLink,
} from "@/components/ui/pagination";
import { GroupCard } from "@/components/groups/GroupCard";
import { serverAuthProvider } from "@/lib/serverAuthProvider";
import { getErrorMessage } from "@/lib/errors";
import type { Group } from "@/types/group";
import { groupId, plainGroup, type GroupEntity } from "@/types/group";

const PAGE_SIZE = 9;

type RawSearchParams = Record<string, string | string[] | undefined>;

type GroupResults = {
    items: Group[];
    page: number;
    totalPages: number;
    totalElements: number;
    hasPrev: boolean;
    hasNext: boolean;
};

function first(value: string | string[] | undefined): string {
    return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

function normalize(params: RawSearchParams) {
    const search = first(params.search);
    const page = Math.max(0, Number.parseInt(first(params.page), 10) || 0);
    return { search, page };
}

async function loadGroups(search: string, page: number): Promise<GroupResults> {
    const service = new GroupService(serverAuthProvider);

    if (search) {
        // Name search via backend; paginate client-side when needed.
        const all = await service.findByName(search);
        const totalElements = all.length;
        const totalPages = Math.max(1, Math.ceil(totalElements / PAGE_SIZE));
        const safePage = Math.min(page, totalPages - 1);
        return {
            items: all.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE),
            page: safePage,
            totalPages,
            totalElements,
            hasPrev: safePage > 0,
            hasNext: safePage < totalPages - 1,
        };
    }

    const halPage = await service.getGroupsPage(page, PAGE_SIZE);
    const info = halPage.page;
    const totalElements = info?.totalElements ?? halPage.items.length;
    const totalPages = Math.max(1, info?.totalPages ?? Math.ceil(totalElements / PAGE_SIZE));
    return {
        items: halPage.items,
        page: info?.number ?? page,
        totalPages,
        totalElements,
        hasPrev: !!halPage.links.prev,
        hasNext: !!halPage.links.next,
    };
}

function pageHref(search: string, page: number): string {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    params.set("page", String(page));
    return `/groups?${params.toString()}`;
}

async function GroupsResults({ search, page }: { search: string; page: number }) {
    let results: GroupResults;
    try {
        results = await loadGroups(search, page);
    } catch (error) {
        return (
            <ErrorState
                title="No hemos podido cargar los grupos"
                message={getErrorMessage(error)}
                action={<Button asChild variant="outline"><Link href="/groups">Reintentar</Link></Button>}
            />
        );
    }

    return (
        <div className="flex flex-col gap-5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-ink-soft">
                <p role="status">
                    {results.totalElements === 0
                        ? "Sin resultados"
                        : `${results.totalElements} ${results.totalElements === 1 ? "grupo" : "grupos"}`}
                </p>
                <p>Página {results.page + 1} de {results.totalPages}</p>
            </div>

            {results.items.length === 0 ? (
                <EmptyState
                    title="No hay grupos con ese nombre"
                    description="Prueba con otro término o limpia la búsqueda."
                    action={<Button asChild variant="outline"><Link href="/groups">Limpiar búsqueda</Link></Button>}
                />
            ) : (
                <ul className="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-5">
                    {results.items.map((group, i) => (
                        <li key={groupId(group) ?? i}>
                            <GroupCard group={plainGroup(group)} />
                        </li>
                    ))}
                </ul>
            )}

            {results.totalPages > 1 && (
                <Pagination>
                    <PaginationContent>
                        {results.hasPrev && (
                            <PaginationItem>
                                <PaginationLink
                                    href={pageHref(search, results.page - 1)}
                                    aria-label="Página anterior"
                                >
                                    Anterior
                                </PaginationLink>
                            </PaginationItem>
                        )}
                        <PaginationItem>
                            <PaginationLink
                                href={pageHref(search, results.page)}
                                isActive
                                aria-label={`Página ${results.page + 1}`}
                            >
                                {results.page + 1}
                            </PaginationLink>
                        </PaginationItem>
                        {results.hasNext && (
                            <PaginationItem>
                                <PaginationLink
                                    href={pageHref(search, results.page + 1)}
                                    aria-label="Página siguiente"
                                >
                                    Siguiente
                                </PaginationLink>
                            </PaginationItem>
                        )}
                    </PaginationContent>
                </Pagination>
            )}
        </div>
    );
}

export const metadata = { title: "Grupos" };

export default async function GroupsPage({
    searchParams,
}: {
    searchParams: Promise<RawSearchParams>;
}) {
    const { search, page } = normalize(await searchParams);
    const auth = serverAuthProvider;
    const user = await new UsersService(auth).getCurrentUser().catch(() => null);

    return (
        <PageContainer>
            <PageHeader
                title="Grupos"
                description="Descubre y únete a grupos de la comunidad."
                actions={
                    <div className="flex items-center gap-3">
                        <form action="/groups" method="get" className="flex items-center gap-2">
                            <input
                                name="search"
                                defaultValue={search}
                                className="border border-input rounded-md px-3 py-2 text-sm w-[200px] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                                placeholder="Buscar por nombre"
                            />
                            <Button type="submit" size="sm">
                                Buscar
                            </Button>
                        </form>
                        {user && (
                            <Button asChild>
                                <Link href="/groups/new">Crear grupo</Link>
                            </Button>
                        )}
                    </div>
                }
            />

            <Suspense fallback={<CardGridSkeleton />}>
                <GroupsResults search={search} page={page} />
            </Suspense>
        </PageContainer>
    );
}
