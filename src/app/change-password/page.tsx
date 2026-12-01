"use client";

import React from "react";
import { useForm, SubmitHandler } from "react-hook-form";
import { useRouter } from "next/navigation";
import { useAuth } from "@/app/components/authentication";
import { useToast } from "@/components/ui/use-toast";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { UsersService } from "@/api/userApi";
import { clientAuthProvider } from "@/lib/authProvider";

type FormValues = {
    newPassword: string;
    confirmPassword: string;
};

export default function ChangePasswordPage() {
    const router = useRouter();
    const { user } = useAuth();
    const { toast } = useToast();
    const {
        register,
        handleSubmit,
        formState: { errors, isSubmitting },
        reset,
        setError,
    } = useForm<FormValues>({
        mode: "onBlur",
        reValidateMode: "onBlur",
    });

    const onSubmit: SubmitHandler<FormValues> = async (data) => {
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
            router.push("/");
        } else {
            toast({
                title: "Error",
                description: result.error || "No se pudo cambiar la contraseña",
                variant: "destructive",
            });
        }
    };

    return (
        <div className="flex min-h-screen items-center justify-center bg-zinc-50 font-sans dark:bg-black">
            <main className="flex min-h-screen w-full max-w-md flex-col items-center justify-between py-16 px-16 bg-white dark:bg-black sm:items-start sm:text-left">
                <div className="flex flex-col items-center w-full gap-6 text-center sm:items-start sm:text-left">
                    <Card className="w-full max-w-md">
                        <CardHeader>
                            <CardTitle>Cambiar contraseña</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4">
                                <div>
                                    <Label htmlFor="newPassword">Nueva contraseña</Label>
                                    <Input
                                        id="newPassword"
                                        type="password"
                                        {...register("newPassword", {
                                            required: "La contraseña es obligatoria",
                                            minLength: { value: 8, message: "Mínimo 8 caracteres" },
                                            maxLength: { value: 256, message: "Máximo 256 caracteres" },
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
                                <Button type="submit" className="mt-2 w-full" disabled={isSubmitting}>
                                    {isSubmitting ? "Actualizando…" : "Cambiar contraseña"}
                                </Button>
                            </form>
                        </CardContent>
                    </Card>
                </div>
            </main>
        </div>
    );
}
