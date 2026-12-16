"use client";

import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { groupId, type GroupEntity } from "@/types/group";
import { userInitials } from "@/types/user";

type VisibilityLabelProps = { visibility: string | undefined };

function visibilityLabel(visibility: string | undefined): string {
    switch (visibility) {
        case "PUBLIC":
            return "Pública";
        case "PRIVATE":
            return "Privada";
        case "GROUP":
            return "Solo grupo";
        default:
            return "Pública";
    }
}

function visibilityVariant(visibility: string | undefined): "default" | "outline" | "secondary" | "ghost" {
    switch (visibility) {
        case "PUBLIC":
            return "default";
        case "PRIVATE":
            return "outline";
        case "GROUP":
            return "secondary";
        default:
            return "default";
    }
}

export interface GroupCardProps {
    group: GroupEntity;
}

export function GroupCard({ group }: GroupCardProps) {
    return (
        <article className="card border p-5 hover:shadow-md transition-shadow cursor-pointer group">
            <div className="flex items-start justify-between gap-3 mb-3">
                <h3 className="text-xl font-bold text-foreground">
                    <Link
                        href={`/groups/${groupId(group)}`}
                        className="text-xl font-bold text-foreground hover:text-primary transition-colors"
                    >
                        {group.name}
                    </Link>
                </h3>
                <Badge variant={visibilityVariant(group.visibility)} data-testid="group-visibility">
                    {visibilityLabel(group.visibility)}
                </Badge>
            </div>

            <div className="flex items-center gap-3 mb-4">
                <Avatar className="size-10">
    {group.avatarUrl ? (
        <img src={group.avatarUrl} alt={`${group.name} avatar`} />
    ) : (
        <AvatarFallback className="size-10">
            {userInitials({
                username: group.name,
                displayName: group.name,
            })}
        </AvatarFallback>
    )}
</Avatar>
                {group.description && (
                    <p className="text-sm text-ink-soft line-clamp-2 flex-1">{group.description}</p>
                )}
            </div>

            <Link
                href={`/groups/${groupId(group)}`}
                className="mt-auto inline-flex items-center gap-1 text-primary text-sm font-medium hover:underline transition-colors"
                data-testid="group-card-link"
            >
                Ver grupo →
            </Link>
        </article>
    );
}
