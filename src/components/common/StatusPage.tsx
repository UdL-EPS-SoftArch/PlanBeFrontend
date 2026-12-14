import { cn } from "@/lib/utils";

/**
 * Full-page status message (404, unexpected error, access denied) with the PlanBe identity.
 * Unlike `ErrorState`, it renders the page `<h1>` so the screen still has a heading.
 */
export function StatusPage({
    code,
    title,
    description,
    actions,
    tone = "neutral",
}: {
    code?: string;
    title: string;
    description: React.ReactNode;
    actions?: React.ReactNode;
    tone?: "neutral" | "danger";
}) {
    return (
        <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center gap-4 px-5 py-20 text-center">
            {code && (
                <p
                    aria-hidden="true"
                    className={cn(
                        "font-display text-7xl font-bold tracking-tight",
                        tone === "danger" ? "text-destructive" : "text-primary",
                    )}
                >
                    {code}
                </p>
            )}
            <h1 className="text-3xl font-bold tracking-[-0.025em] sm:text-4xl">{title}</h1>
            <div className="max-w-md text-[15px] leading-relaxed text-ink-soft">{description}</div>
            {actions && <div className="mt-2 flex flex-wrap justify-center gap-3">{actions}</div>}
        </div>
    );
}
