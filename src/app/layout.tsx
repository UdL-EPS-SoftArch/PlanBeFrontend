import type { Metadata } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import "./globals.css";
import Navbar from "@/app/components/navbar";
import Footer from "@/app/components/footer";
import { AuthProvider } from "@/app/components/authentication";
import { Toaster } from "@/components/ui/sonner";
import { WebMcpTools } from "@/components/common/WebMcpTools";

const inter = Inter({
    variable: "--font-inter",
    subsets: ["latin"],
});

const spaceGrotesk = Space_Grotesk({
    variable: "--font-space-grotesk",
    subsets: ["latin"],
    weight: ["500", "600", "700"],
});

export const metadata: Metadata = {
    title: {
        default: "PlanBe — Quedadas con gente cerca de ti",
        template: "%s · PlanBe",
    },
    description: "Encuentra quedadas que encajan con tus intereses, apúntate en un clic y conoce a gente que quiere hacer lo mismo que tú.",
    applicationName: "PlanBe",
};

export default function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <html lang="es">
            <body suppressHydrationWarning className={`${inter.variable} ${spaceGrotesk.variable} flex min-h-screen flex-col`}>
                <a
                    href="#contenido"
                    className="sr-only rounded-lg bg-primary px-4 py-2.5 font-semibold text-primary-foreground focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                >
                    Saltar al contenido
                </a>
                <AuthProvider>
                    <Navbar />
                    {/* Target of the skip link: focusable so keyboard users land inside the page, not on the navbar. */}
                    <main id="contenido" tabIndex={-1} className="flex flex-1 flex-col focus:outline-none">
                        {children}
                    </main>
                    <Footer />
                    <WebMcpTools />
                </AuthProvider>
                <Toaster richColors position="top-center" />
            </body>
        </html>
    );
}
