import { Resource } from "halfred";

/**
 * Backend `Block` entity (RF-11, #48). `blocker` is always the authenticated user (set by the backend)
 * and a block is never modified: to unblock, `DELETE /blocks/{id}`.
 */
export interface BlockEntity {
    uri?: string;
    id?: number;
    /** `/users/{username}` when writing; read back through the `blocked` HAL link. */
    blocked?: string;
    /** ISO-8601 instant set by the backend. */
    created?: string;
}

export type Block = BlockEntity & Resource;

/** Plain view model rendered by `/me/blocks` and `BlockButton` (no HAL resources cross into the UI). */
export type BlockView = {
    id: number;
    blockerUsername?: string;
    blockedUsername: string;
    blockedDisplayName?: string;
    blockedAvatarUrl?: string;
    created?: string;
};

/** What a block does, as enforced by the backend (BlockEventHandler, Participation/Invitation handlers). */
export const BLOCK_CONSEQUENCES = [
    "No podrá apuntarse a tus quedadas.",
    "No podrá invitarte a sus quedadas.",
    "Saldrá de tus quedadas que aún no han terminado y se anularán tus invitaciones pendientes.",
    "No se le avisa del bloqueo y puedes deshacerlo cuando quieras desde «Usuarios bloqueados».",
] as const;
