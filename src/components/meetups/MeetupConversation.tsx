"use client";

import { useRef, useState } from "react";
import { MessageCircle, MessageSquare, Star } from "lucide-react";
import { CommentSection, type CommentViewer } from "@/components/comments/CommentSection";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { MeetupPermissions } from "@/types/meetupDetail";
import { MeetupChatSection } from "./MeetupChatSection";

type ConversationTab = "comments" | "chat";

/**
 * One conversation block with two clearly separated purposes: public comments for people who have
 * not joined yet, and a participants-only chat. Valoraciones stay in their own section at the end.
 */
export function MeetupConversation({
    meetupId,
    permissions,
    commentViewer,
}: {
    meetupId: string;
    permissions: MeetupPermissions;
    commentViewer: CommentViewer | null;
}) {
    const sectionRef = useRef<HTMLElement>(null);
    // Participants usually want the chat; everyone else starts with the public questions.
    const [tab, setTab] = useState<ConversationTab>(permissions.canChat ? "chat" : "comments");

    const action = permissions.canRate
        ? { label: "Valorar quedada", target: "reviews" as const }
        : permissions.canChat
            ? { label: "Ir al chat", target: "chat" as const }
            : permissions.canComment
                ? { label: "Hacer una pregunta", target: "comments" as const }
                : null;

    const runAction = () => {
        if (!action) return;
        if (action.target === "reviews") {
            document.getElementById("valoraciones")?.scrollIntoView({ behavior: "smooth", block: "start" });
            return;
        }
        setTab(action.target);
        sectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    };

    return (
        <section
            ref={sectionRef}
            id="conversacion"
            aria-label="Conversación"
            data-testid="conversation-section"
            className="scroll-mt-8"
        >
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                    <h2 className="flex items-center gap-2 font-display text-xl font-semibold">
                        <MessageSquare className="size-5 text-ink-soft" aria-hidden="true" /> Conversación
                    </h2>
                    <p className="mt-2 text-sm text-ink-soft">
                        Preguntas públicas para quien aún no se ha apuntado y chat privado para participantes con plaza confirmada.
                    </p>
                </div>
                {action && (
                    <Button type="button" size="sm" data-testid="conversation-action" onClick={runAction}>
                        {action.target === "reviews"
                            ? <Star className="size-4" aria-hidden="true" />
                            : <MessageCircle className="size-4" aria-hidden="true" />}
                        {action.label}
                    </Button>
                )}
            </div>

            <Tabs value={tab} onValueChange={value => setTab(value as ConversationTab)} className="mt-4">
                <TabsList data-testid="conversation-tabs">
                    <TabsTrigger value="comments" data-testid="comments-tab">Comentarios</TabsTrigger>
                    <TabsTrigger value="chat" data-testid="chat-tab" disabled={!permissions.canChat}>Chat</TabsTrigger>
                </TabsList>
                <TabsContent value="comments" className="mt-4">
                    <CommentSection
                        meetupId={meetupId}
                        canComment={permissions.canComment}
                        viewer={commentViewer}
                    />
                </TabsContent>
                <TabsContent value="chat" className="mt-4">
                    <MeetupChatSection
                        meetupId={meetupId}
                        permissions={permissions}
                        currentUserUsername={commentViewer?.username}
                    />
                </TabsContent>
            </Tabs>
        </section>
    );
}
