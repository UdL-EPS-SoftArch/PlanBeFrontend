import { Badge } from "@/components/ui/badge";
import { catalogLabel } from "@/types/meetup";
import type { ParticipationStatus } from "@/types/participation";

const PARTICIPATION_STATUS: Record<string, { label: string; variant: "success" | "warning" | "muted" }> = {
    CONFIRMED: { label: "Confirmada", variant: "success" },
    WAITING: { label: "En lista de espera", variant: "warning" },
    CANCELLED: { label: "Cancelada", variant: "muted" },
};

/** Status of the current user's participation, kept separate from the meetup's own status. */
export function ParticipationStatusBadge({ status }: { status?: ParticipationStatus }) {
    if (!status) return null;
    const s = PARTICIPATION_STATUS[status] ?? { label: catalogLabel(status) ?? status, variant: "muted" as const };
    return <Badge variant={s.variant} data-testid="participation-status">{s.label}</Badge>;
}
