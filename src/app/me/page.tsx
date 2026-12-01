"use client";

import React, { useState } from "react";
import { useForm, SubmitHandler } from "react-hook-form";
import { useParams } from "next/navigation";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { UsersService } from "@/api/userApi";
import { clientAuthProvider } from "@/lib/authProvider";
import { User } from "@/types/user";
import { RequireAuth } from "@/components/common/RequireAuth";
import { useAuth } from "@/app/components/authentication";

export default function MePage() {
    return (
        <RequireAuth>
            <Me />
        </RequireAuth>
    );
}

function Me() {
    const { user } = useAuth();
    const [passwordError, setPasswordError] = useState<string | null>(null);
    const { toast } = useToast();

    const {
        register,
        handleSubmit,
        formState: { errors, isSubmitting },
        setError,
        reset,
    } = useForm<{
        newPassword: string;
        confirmPassword: string;
    }>({
        mode: "onBlur",
        reValidateMode: "onBlur",
    });

    const onSubmit: SubmitHandler<{
        newPassword: string;
        confirmPassword: string;
    }> = async (data) => {
        setPasswordError(null);
        if (!user) return;

        if (data.newPassword !== data.confirmPassword) {
            setError("confirmPassword", { message: "Las contraseñas no coinciden" });
            return;
        }

        const service = new UsersService(clientAuthProvider());
        const result = await service.changePassword(user.username, data.newPassword);

        if (result.success) {
            toast({
                title: "Contraseña cambiada",
                description: "Tu contraseña se ha actualizado correctamente.",
            });
            reset({ newPassword: "", confirmPassword: "" });
        } else {
            setPasswordError(result.error ?? "No se pudo cambiar la contraseña.");
            toast({
                title: "Error al cambiar la contraseña",
                description: result.error ?? "Inténtalo de nuevo.",
                variant: "destructive",
            });
        }
    };

    if (!user) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-zinc-50 font-sans dark:bg-black">
                <p className="text-zinc-500">Cargando tu perfil…</p>
            </div>
        );
    }

    return (
        <div className="flex min-h-screen flex-col bg-zinc-50 font-sans dark:bg-black">
            <main className="flex-1 w-full max-w-3xl mx-auto py-16 px-16 sm:items-start">
                <div className="flex flex-col items-center w-full gap-6 text-center sm:items-start sm:text-left">
                    <Card className="w-full">
                        <CardHeader>
                            <CardTitle>Mi perfil</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <div>
                                    <p className="text-xs font-semibold text-muted-foreground">Nombre de usuario</p>
                                    <p className="text-sm">{user.username}</p>
                                </div>
                                <div>
                                    <p className="text-xs font-semibold text-muted-foreground">Email</p>
                                    <p className="text-sm">{user.email ?? "—"}</p>
                                </div>
                                <div>
                                    <p className="text-xs font-semibold text-muted-foreground">Nombre para mostrar</p>
                                    <p className="text-sm">{user.displayName ?? "—"}</p>
                                </div>
                                <div>
                                    <p className="text-xs font-semibold text-muted-foreground">Ciudad</p>
                                    <p className="text-sm">{user.city ?? "—"}</p>
                                </div>
                            </div>

                            {user.bio && (
                                <div>
                                    <p className="text-xs font-semibold text-muted-foreground">Biografía</p>
                                    <p className="text-sm">{user.bio}</p>
                                </div>
                            )}

                            <hr className="border-t" />

                            <h2 className="text-lg font-semibold">Seguridad</h2>
                            <p className="text-sm text-muted-foreground">
                                Cambia tu contraseña. Mínimo 8 caracteres.
                            </p>

                            {passwordError && (
                                <div className="rounded-md border border-red-500 bg-red-50 p-3 text-sm text-red-700">
                                    {passwordError}
                                </div>
                            )}

                            <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4 mt-4">
                                <div>
                                    <Label htmlFor="newPassword">Nueva contraseña</Label>
                                    <Input
                                        id="newPassword"
                                        type="password"
                                        {...register("newPassword", {
                                            required: "La contraseña es obligatoria",
                                            minLength: { value: 8, message: "Mínimo 8 caracteres" },
                                        })}
                                    />
                                    {errors.newPassword && (
                                        <p className="text-sm text-red-600 mt-1">
                                            {errors.newPassword.message}
                                        </p>
                                    )}
                                </div>
                                <div>
                                    <Label htmlFor="confirmPassword">Confirmar contraseña</Label>
                                    <Input
                                        id="confirmPassword"
                                        type="password"
                                        {...register("confirmPassword", {
                                            required: "Confirma la contraseña",
                                        })}
                                    />
                                    {errors.confirmPassword && (
                                        <p className="text-sm text-red-600 mt-1">
                                            {errors.confirmPassword.message}
                                        </p>
                                    )}
                                </div>
                                <Button type="submit" className="w-full" disabled={isSubmitting}>
                                    {isSubmitting ? "Guardando…" : "Cambiar contraseña"}
                                </Button>
                            </form>
                        </CardContent>
                    </Card>
                </div>
            </main>
        </div>
    );
}
