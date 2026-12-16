import type { Metadata } from "next";
import Link from "next/link";
import { StatusPage } from "@/components/common/StatusPage";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Página no encontrada" };

/** 404 for unknown routes and for any `notFound()` without a closer `not-found.tsx`. */
export default function NotFound() {
    return (
        <StatusPage
            code="404"
            title="No hemos encontrado esta página"
            description="Puede que el enlace no sea correcto o que la página ya no exista. Prueba a buscar una quedada o vuelve al inicio."
            actions={
                <>
                    <Button asChild><Link href="/meetups">Ver quedadas</Link></Button>
                    <Button asChild variant="outline"><Link href="/">Volver al inicio</Link></Button>
                </>
            }
        />
    );
}
