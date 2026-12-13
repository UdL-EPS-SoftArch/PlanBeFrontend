"use client";

import React, { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm, SubmitHandler } from "react-hook-form";
import { useAuth } from "@/app/components/authentication";
import { deleteCookie, setCookie } from "cookies-next";
import Link from "next/link";
import { Card, CardHeader, CardContent } from "@/components/ui/card";
import { FieldMessage } from "@/components/common/FieldMessage";
import { LoadingState } from "@/components/common/LoadingState";
import { PageContainer } from "@/components/common/PageContainer";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { UsersService } from "@/api/userApi";
import { clientAuthProvider } from "@/lib/authProvider";
import { safeNextPath } from "@/lib/navigation";
import { getErrorMessage } from "@/lib/errors";

type FormValues = {
    username: string;
    password: string;
};

export default function LoginPage() {
    // useSearchParams needs a Suspense boundary so the page can still be prerendered.
    return (
        <Suspense fallback={<PageContainer width="narrow"><LoadingState /></PageContainer>}>
            <LoginForm />
        </Suspense>
    );
}

function LoginForm() {
    const router = useRouter();
    const next = safeNextPath(useSearchParams().get("next"));
    const { setUser, user, loading: authLoading, refresh } = useAuth();
    const { toast } = useToast();
    const {
        register,
        handleSubmit,
        formState: { errors, isSubmitting },
    } = useForm<FormValues>();

    const onSubmit: SubmitHandler<FormValues> = async (data) => {
        try {
            // Set Basic Auth cookie
            const authorization = `Basic ${btoa(`${data.username}:${data.password}`)}`;
            setCookie("MYAPP_AUTH", authorization, {
                path: "/",
                secure: process.env.NODE_ENV === 'production',
                sameSite: "lax",
                httpOnly: false,
                maxAge: 60 * 60 * 24 * 7, // 7 days
            });

            // Use the UsersService to authenticate - it checks /identity
            const service = new UsersService(clientAuthProvider());
            const currentUser = await service.getCurrentUser();

            if (!currentUser) {
                // Invalid credentials - clear any stale cookie
                deleteCookie("MYAPP_AUTH", { path: "/" });
                setUser(null);
                toast({
                    title: "No se ha podido entrar",
                    description: "El usuario o la contraseña no son correctos.",
                    variant: "destructive",
                });
                return;
            }

            // Successful login - user is set from /identity
            setUser(currentUser);
            toast({
                title: "¡Hola de nuevo!",
                description: `Has entrado como ${currentUser.displayName || currentUser.username || ""}.`,
            });
            router.push(next ?? `/users/${currentUser.username ?? ""}`);
        } catch (error: unknown) {
            // Handle authentication errors
            deleteCookie("MYAPP_AUTH", { path: "/" });
            setUser(null);
            toast({
                title: "No se ha podido entrar",
                description: getErrorMessage(error, "El usuario o la contraseña no son correctos."),
                variant: "destructive",
            });
        }
    };

    return (
        <PageContainer width="narrow" className="flex flex-1 flex-col items-center justify-center">
            <Card className="w-full max-w-md">
                <CardHeader>
                    <h1 className="font-display text-2xl font-bold">Entrar en PlanBe</h1>
                    <p className="text-sm text-ink-soft">Accede para apuntarte a quedadas y organizar las tuyas.</p>
                </CardHeader>
                <CardContent>
                    {authLoading ? (
                        <LoadingState label="Comprobando tu sesión…" />
                    ) : (
                        <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4" noValidate>
                            <div>
                                <Label htmlFor="username">Nombre de usuario</Label>
                                <Input
                                    id="username"
                                    autoComplete="username"
                                    aria-invalid={errors.username ? true : undefined}
                                    aria-describedby={errors.username ? "username-error" : undefined}
                                    {...register("username", { required: "Escribe tu nombre de usuario." })}
                                />
                                <FieldMessage id="username-error" message={errors.username?.message} />
                            </div>

                            <div>
                                <Label htmlFor="password">Contraseña</Label>
                                <Input
                                    id="password"
                                    type="password"
                                    autoComplete="current-password"
                                    aria-invalid={errors.password ? true : undefined}
                                    aria-describedby={errors.password ? "password-error" : undefined}
                                    {...register("password", { required: "Escribe tu contraseña." })}
                                />
                                <FieldMessage id="password-error" message={errors.password?.message} />
                            </div>

                            <Button type="submit" className="mt-2 w-full" disabled={isSubmitting}>
                                {isSubmitting ? "Entrando…" : "Entrar"}
                            </Button>
                            <p className="text-center text-sm text-ink-soft">
                                ¿Todavía no tienes cuenta?{" "}
                                <Link href="/users/register" className="font-semibold text-primary underline-offset-4 hover:underline">
                                    Regístrate
                                </Link>
                            </p>
                        </form>
                    )}
                </CardContent>
            </Card>
        </PageContainer>
    );
}
