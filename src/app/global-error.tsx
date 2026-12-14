"use client";

import "./globals.css";

/**
 * Last-resort boundary for errors in the root layout itself (navbar, auth provider). It replaces
 * the whole document, so it brings its own `<html>`/`<body>` and keeps the markup self-contained.
 */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
    return (
        <html lang="es">
            <body className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-5 text-center text-foreground">
                <title>Algo ha ido mal · PlanBe</title>
                <p aria-hidden="true" className="text-7xl font-bold text-destructive">Ups</p>
                <h1 className="text-3xl font-bold">PlanBe no ha podido cargarse</h1>
                <p role="alert" className="max-w-md text-[15px] text-ink-soft">
                    Ha ocurrido un error inesperado. Comprueba tu conexión e inténtalo de nuevo.
                </p>
                <div className="flex gap-3">
                    <button
                        type="button"
                        onClick={() => retry()}
                        className="h-10 rounded-lg bg-primary px-4 font-semibold text-primary-foreground"
                    >
                        Reintentar
                    </button>
                    {/* A plain anchor on purpose: the router may be what failed. */}
                    {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
                    <a href="/" className="inline-flex h-10 items-center rounded-lg border px-4 font-semibold">
                        Volver al inicio
                    </a>
                </div>
            </body>
        </html>
    );
}
