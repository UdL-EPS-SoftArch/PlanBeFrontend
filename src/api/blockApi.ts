import type { Resource } from "halfred";
import { deleteHal, followLink, getNextPage, getPage, postHal } from "./halClient";
import type { AuthProvider } from "@/lib/authProvider";
import type { BlockEntity, BlockView } from "@/types/block";
import type { UserEntity } from "@/types/user";
import type { HalPage } from "@/types/hal";

/** Safety net when walking the pages of `/blocks`. */
const MAX_PAGES = 10;

function lastSegment(value: string | number | undefined | null): string | undefined {
    if (value === undefined || value === null) return undefined;
    return String(value).replace(/[?#{].*$/, "").replace(/\/+$/, "").split("/").filter(Boolean).pop() || undefined;
}

type UserRef = { username: string; displayName?: string; avatarUrl?: string };

/**
 * HAL service for user blocks (RF-11).
 *
 * `GET /blocks` returns the caller's own blocks (an ADMIN gets every block, so the list is filtered
 * by blocker here), `POST /blocks` blocks a user and `DELETE /blocks/{id}` unblocks them.
 */
export class BlockService {
    constructor(private authProvider: AuthProvider) {
    }

    /** Every block created by `username`, newest first. */
    async getMyBlocks(username: string): Promise<BlockView[]> {
        const views: BlockView[] = [];
        let page: HalPage<BlockEntity> | null = await getPage<BlockEntity>("/blocks", "blocks", this.authProvider, { size: 100, sort: "created,desc" });
        for (let round = 0; page && round < MAX_PAGES; round++) {
            views.push(...await Promise.all(page.items.map(block => this.toView(block))));
            page = await getNextPage(page, this.authProvider);
        }
        return views.filter(view => !view.blockerUsername || view.blockerUsername === username);
    }

    /** The block of `blocker` on `blocked`, or `null` when there is none. */
    async findBlock(blocker: string, blocked: string): Promise<BlockView | null> {
        const blocks = await this.getMyBlocks(blocker);
        return blocks.find(block => block.blockedUsername === blocked) ?? null;
    }

    /** `POST /blocks`: the backend sets the blocker from the authenticated user. */
    async block(blockedUsername: string): Promise<BlockView> {
        const created = await postHal("/blocks", { blocked: `/users/${blockedUsername}` }, this.authProvider);
        const view = await this.toView(created as BlockEntity & Resource);
        return { ...view, blockedUsername: view.blockedUsername || blockedUsername };
    }

    async unblock(id: number | string): Promise<void> {
        await deleteHal(`/blocks/${id}`, this.authProvider);
    }

    private async toView(block: BlockEntity & Resource): Promise<BlockView> {
        const [blocker, blocked] = await Promise.all([
            this.userOf(block, "blocker"),
            this.userOf(block, "blocked"),
        ]);
        return {
            id: Number(block.id ?? lastSegment(block.uri ?? block.link?.("self")?.href) ?? 0),
            blockerUsername: blocker?.username,
            blockedUsername: blocked?.username ?? "",
            blockedDisplayName: blocked?.displayName,
            blockedAvatarUrl: blocked?.avatarUrl,
            created: block.created,
        };
    }

    /** The backend may serialise the user inline as its id or expose it only as a HAL link. */
    private async userOf(block: BlockEntity & Resource, rel: "blocker" | "blocked"): Promise<UserRef | undefined> {
        const inline = (block as unknown as Record<string, unknown>)[rel];
        if (typeof inline === "string" && inline) return { username: lastSegment(inline) ?? inline };
        if (!block.link?.(rel)?.href) return undefined;
        try {
            const user = await followLink<UserEntity>(block, rel, this.authProvider);
            return { username: user.username ?? lastSegment(user.uri) ?? "", displayName: user.displayName, avatarUrl: user.avatarUrl };
        } catch {
            return undefined;
        }
    }
}
