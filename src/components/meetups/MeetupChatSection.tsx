"use client";

import { ChatPanel } from "@/components/chat/ChatPanel";
import { clientAuthProvider } from "@/lib/authProvider";
import { ChatMessageService } from "@/api/chatApi";
import type { MeetupPermissions } from "@/types/meetupDetail";

interface MeetupChatSectionProps {
    meetupId: string;
    permissions: MeetupPermissions;
    currentUserUsername?: string;
}

export function MeetupChatSection({ meetupId, permissions, currentUserUsername }: MeetupChatSectionProps) {
    const chatService = new ChatMessageService(clientAuthProvider());

    return (
        <section id="chat" aria-label="Chat" className="scroll-mt-8">
            <ChatPanel
                meetupId={meetupId}
                chatService={chatService}
                canChat={permissions.canChat}
                currentUserUsername={currentUserUsername}
            />
        </section>
    );
}