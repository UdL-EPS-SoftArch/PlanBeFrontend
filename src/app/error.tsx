"use client";

import { useEffect } from "react";
import Link from "next/link";
import { StatusPage } from "@/components/common/StatusPage";
import { Button } from "@/components/ui/button";
import { getErrorMessage, HalError } from "@/lib/errors";

/**
 * Error boundary for every route below the root layout: a failed backend call or a render
 * error shows this screen (navbar and footer stay) instead of a blank page.
 */
export default function RouteError({ error, retry }: { error: unknown; retry: () => void }) {
    useEffect(() => {
        console.error(error);
    }, [error]);

    // Server Component errors reach the client without their message in production, so only
    // show the message when it comes from our own HAL client (thrown in a Client Component).
    const message = error instanceof HalError
        ? getErrorMessage(error)
        : "Ha ocurrido un error inesperado al cargar esta página. Inténtalo de nuevo en un momento.";

    return (
        <StatusPage
            code="Ups"
            tone="danger"
            title="Algo ha ido mal"
            description={<p role="alert">{message}</p>}
            actions={
                <>
                    <Button onClick={() => retry()}>Reintentar</Button>
                    <Button asChild variant="outline"><Link href="/">Volver al inicio</Link></Button>
                </>
            }
        />
    );
}
