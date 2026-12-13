import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { NotificationService } from "@/api/notificationApi";
import { ErrorState } from "@/components/common/ErrorState";
import { PageContainer } from "@/components/common/PageContainer";
import { Button } from "@/components/ui/button";
import { serverAuthProvider } from "@/lib/serverAuthProvider";
import { getErrorMessage, HalError } from "@/lib/errors";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Abrir notificación" };

type OpenResult = { kind: "target"; href: string } | { kind: "missing" } | { kind: "error"; message: string };

/** Marks the notification as read and resolves its `targetUri` (a backend HAL URI) to a frontend route. */
async function open(id: string): Promise<OpenResult> {
    const service = new NotificationService(serverAuthProvider);
    try {
        const notification = await service.getNotification(id);
        if (!notification.read) await service.markAsRead(id);
        return { kind: "target", href: await service.resolveTarget(notification.targetUri) };
    } catch (error) {
        // `redirect()` and `notFound()` throw, so they are called outside this catch.
        if (error instanceof HalError && (error.status === 404 || error.status === 403)) return { kind: "missing" };
        return { kind: "error", message: getErrorMessage(error) };
    }
}

/**
 * `/me/notifications/{id}`: the link behind every notification. Opening it marks the notification as read
 * and sends the user to the meetup, group or profile it is about.
 */
export default async function OpenNotificationPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    if (!/^\d+$/.test(id)) notFound();
    await requireUser(`/me/notifications/${id}`);

    const result = await open(id);
    if (result.kind === "target") redirect(result.href);
    if (result.kind === "missing") notFound();

    return (
        <PageContainer width="narrow">
            <ErrorState
                title="No hemos podido abrir la notificación"
                message={result.message}
                action={<Button asChild variant="outline"><Link href="/me/notifications">Volver a notificaciones</Link></Button>}
            />
        </PageContainer>
    );
}
