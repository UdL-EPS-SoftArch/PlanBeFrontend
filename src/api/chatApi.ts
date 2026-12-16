import type { Resource } from "halfred";
import { getEmbedded, getHal, getPage, getNextPage, mergeHal, postHal, withQuery } from "./halClient";
import type { AuthProvider } from "@/lib/authProvider";
import type { HalPage } from "@/types/hal";
import type { ChatMessage, ChatMessageEntity, ChatMessagePage, SendChatMessageRequest } from "@/types/chatMessage";

/**
 * HAL service for chat messages.
 * Backend endpoints (RF-12):
 * - GET /chatMessages/search/findByMeetupId?meetupId=...
 * - POST /chatMessages
 * Messages are ordered by sentAt ASC, id ASC.
 */
export class ChatMessageService {
    constructor(private authProvider: AuthProvider) {
    }

    /**
     * Get all chat messages for a meetup (non-paged, for polling fallback).
     * Ordered by sentAt ASC, id ASC.
     */
    async getMessages(meetupId: string | number): Promise<ChatMessage[]> {
        const path = withQuery("/chatMessages/search/findByMeetupId", { meetupId });
        const resource = await getHal(path, this.authProvider);
        return getEmbedded<ChatMessageEntity>(resource, "chatMessages");
    }

    /**
     * Get paginated chat messages for a meetup.
     * Ordered by sentAt ASC, id ASC.
     */
    async getMessagesPage(meetupId: string | number, page = 0, size = 50): Promise<ChatMessagePage> {
        const path = withQuery("/chatMessages/search/findByMeetupId", { meetupId, page, size });
        const pageResult: HalPage<ChatMessageEntity> = await getPage(path, "chatMessages", this.authProvider);
        return {
            items: pageResult.items,
            page: pageResult.page,
            links: pageResult.links,
            rel: pageResult.rel,
        };
    }

    /**
     * Send a new chat message to a meetup.
     * Only works for participants (backend enforces this).
     */
    async sendMessage(meetupId: string | number, text: string): Promise<ChatMessage> {
        const meetupUri = `/meetups/${typeof meetupId === "string" ? meetupId : String(meetupId)}`;
        const payload = { text, meetup: meetupUri };
        const resource = await postHal("/chatMessages", payload, this.authProvider);
        return mergeHal<ChatMessageEntity>(resource);
    }

    /**
     * Get messages using cursor-based pagination (for real-time).
     * Returns the latest page starting from a given message id.
     */
    async getMessagesAfter(meetupId: string | number, afterId: number, size = 50): Promise<ChatMessage[]> {
        const path = withQuery("/chatMessages/search/findByMeetupIdAndIdGreaterThan", { meetupId, id: afterId, size });
        const resource = await getHal(path, this.authProvider);
        return getEmbedded<ChatMessageEntity>(resource, "chatMessages");
    }
}