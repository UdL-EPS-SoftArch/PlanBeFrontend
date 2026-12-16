import { Resource } from "halfred";
import type { Audited } from "@/types/hal";

/** Chat message entity as returned by the backend (RF-12). */
export interface ChatMessageEntity extends Audited {
    id?: number;
    uri?: string;
    text: string;
    /** Sender username (or `/users/{username}` URI). */
    sender?: string;
    /** Meetup id (or `/meetups/{id}` URI). */
    meetup?: string | number;
    /** ISO-8601 instant when the message was sent. */
    sentAt: string;
}

export type ChatMessage = ChatMessageEntity & Resource;

/** Page of chat messages with HAL pagination links. */
export interface ChatMessagePage {
    items: ChatMessage[];
    page: {
        size: number;
        totalElements: number;
        totalPages: number;
        number: number;
    } | null;
    links: {
        self?: string;
        next?: string;
        prev?: string;
        first?: string;
        last?: string;
    };
    rel: string;
}

/** Payload for sending a new chat message. */
export interface SendChatMessageRequest {
    text: string;
    /** Meetup id (numeric). */
    meetup: number;
}

/** Extract numeric id from a URI or plain value. */
export function chatMessageId(message: Pick<ChatMessageEntity, "id" | "uri">): string | undefined {
    if (message.id !== undefined) return String(message.id);
    return message.uri?.split("/").filter(Boolean).pop();
}