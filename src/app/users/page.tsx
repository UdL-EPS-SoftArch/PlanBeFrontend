import type { Metadata } from "next";
import Link from "next/link";
import { Users } from "lucide-react";
import { UsersService } from "@/api/userApi";
import { serverAuthProvider } from "@/lib/serverAuthProvider";
import { getErrorMessage } from "@/lib/errors";
import { requireUser } from "@/lib/session";
import type { User } from "@/types/user";
import { PageContainer } from "@/components/common/PageContainer";
import { PageHeader } from "@/components/common/PageHeader";
import { ErrorState } from "@/components/common/ErrorState";
import { EmptyState } from "@/components/common/EmptyState";
import { UserAvatar } from "@/components/common/UserAvatar";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Personas" };

async function loadUsers(): Promise<{ users: User[] } | { error: string }> {
    try {
        return { users: await new UsersService(serverAuthProvider).getUsers() };
    } catch (error) {
        return { error: getErrorMessage(error) };
    }
}

export default async function UsersPage() {
    await requireUser("/users");
    const result = await loadUsers();

    return (
        <PageContainer width="default">
            <PageHeader title="Personas" description="Gente de PlanBe. Abre un perfil para ver sus datos públicos y sus valoraciones." />
            {"error" in result ? (
                <ErrorState
                    message={result.error}
                    action={<Button asChild variant="outline"><Link href="/users">Reintentar</Link></Button>}
                />
            ) : result.users.length === 0 ? (
                <EmptyState
                    icon={<Users />}
                    title="Todavía no hay nadie por aquí"
                    description="Cuando más gente se registre, aparecerá en esta lista."
                    action={<Button asChild><Link href="/meetups">Ver quedadas</Link></Button>}
                />
            ) : (
                <ul className="grid gap-3 sm:grid-cols-2">
                    {result.users.map(user => (
                        <li key={user.username}>
                            <Link
                                href={`/users/${user.username}`}
                                className="flex items-center gap-3 rounded-xl border p-4 transition-colors hover:bg-muted"
                            >
                                <UserAvatar user={user} />
                                <span className="flex min-w-0 flex-col">
                                    <span className="truncate font-semibold">{user.displayName || user.username}</span>
                                    <span className="truncate text-sm text-ink-soft">@{user.username}</span>
                                </span>
                            </Link>
                        </li>
                    ))}
                </ul>
            )}
        </PageContainer>
    );
}
