import Link from "next/link";
import { GroupService } from "@/api/groupApi";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { PageContainer } from "@/components/common/PageContainer";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { serverAuthProvider } from "@/lib/serverAuthProvider";
import { requireUser } from "@/lib/session";
import { getErrorMessage } from "@/lib/errors";
import type { Group } from "@/types/group";
import { groupId } from "@/types/group";

export const metadata = { title: "Mis grupos" };

export default async function MyGroupsPage() {
    const user = await requireUser("/me/groups");
    const auth = serverAuthProvider;

    let groups: Group[] = [];
    let error: string | null = null;

    try {
        groups = await new GroupService(auth).findByOwnedBy(user.username);
    } catch (err) {
        error = getErrorMessage(err);
        groups = [];
    }

    return (
        <PageContainer>
            <PageHeader
                title="Mis grupos"
                description="Grupos que has creado y gestionas."
                actions={
                    <Button asChild>
                        <Link href="/groups/new">Crear grupo</Link>
                    </Button>
                }
            />

            {error ? (
                <ErrorState title="No se han podido cargar tus grupos" message={error} />
            ) : groups.length === 0 ? (
                <EmptyState
                    title="Todavía no tienes grupos"
                    description="Crea tu primer grupo y empieza a organizar quedadas."
                    action={<Button asChild><Link href="/groups/new">Crear grupo</Link></Button>}
                />
            ) : (
                <ul className="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-5">
                    {groups.map((group) => (
                        <li key={groupId(group) ?? group.name}>
                            <article className="card border p-5 hover:shadow-md transition-shadow cursor-pointer group">
                                <h3 className="text-xl font-bold">{group.name}</h3>
                                {group.description && (
                                    <p className="text-sm text-ink-soft mt-2 line-clamp-2">{group.description}</p>
                                )}
                                <Link href={`/groups/${groupId(group)}`} className="mt-4 inline-block text-primary hover:underline">
                                    Ver grupo →
                                </Link>
                            </article>
                        </li>
                    ))}
                </ul>
            )}
        </PageContainer>
    );
}
