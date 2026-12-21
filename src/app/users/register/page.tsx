"use client";

import { useForm, SubmitHandler } from "react-hook-form";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Card, CardHeader, CardContent } from "@/components/ui/card";
import { FieldMessage } from "@/components/common/FieldMessage";
import { FieldCharacterCount } from "@/components/common/FieldCharacterCount";
import { PageContainer } from "@/components/common/PageContainer";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { UsersService } from "@/api/userApi";
import { clientAuthProvider } from "@/lib/authProvider";
import { UserFormData } from "@/types/user";
import { maxLengthRule, TEXT_LIMITS } from "@/lib/textLimits";
import { getErrorMessage, HalError } from "@/lib/errors";

type FormValues = {
    username: string;
    email: string;
    password: string;
    displayName?: string;
};

const FIELDS: (keyof FormValues)[] = ["username", "email", "password", "displayName"];

export default function RegistrationPage() {
    const service = new UsersService(clientAuthProvider());
    const {
        register,
        control,
        handleSubmit,
        formState: { errors, isSubmitting },
        setError,
    } = useForm<FormValues>({
        mode: "onBlur",
        reValidateMode: "onBlur",
    });

    const router = useRouter();
    const { toast } = useToast();

    const onSubmit: SubmitHandler<FormValues> = async (data) => {
        const userData: UserFormData = {
            username: data.username,
            email: data.email,
            password: data.password,
            displayName: data.displayName,
        };

        try {
            await service.createUser(userData);
            toast({
                title: "Cuenta creada",
                description: "Ya puedes entrar con tu usuario y contraseña.",
            });
            router.push("/login");
        } catch (error: unknown) {
            // 400: show each backend message next to its field; anything else (409 duplicate, 5xx) as a toast.
            const fieldErrors = error instanceof HalError ? error.fieldErrors : [];
            let mapped = false;
            for (const fe of fieldErrors) {
                if (fe.property && FIELDS.includes(fe.property as keyof FormValues)) {
                    setError(fe.property as keyof FormValues, { message: fe.message });
                    mapped = true;
                }
            }
            if (!mapped && error instanceof HalError && error.status === 409) {
                // Spring Data REST answers a duplicate id/email with a generic 409 ("Could not commit changes!").
                setError("username", { message: "Ese nombre de usuario o correo ya está registrado." });
                mapped = true;
            }
            if (!mapped) {
                toast({
                    title: "No se ha podido crear la cuenta",
                    description: getErrorMessage(error),
                    variant: "destructive",
                });
            }
        }
    };

    const fieldProps = (name: keyof FormValues) => ({
        "aria-invalid": errors[name] ? true : undefined,
        // The error replaces the counter as description, so screen readers announce it on its own.
        "aria-describedby": errors[name] ? `${name}-error` : name in TEXT_LIMITS.user ? `${name}-count` : undefined,
    });

    return (
        <PageContainer width="narrow" className="flex flex-1 flex-col items-center justify-center">
            <Card className="w-full max-w-md">
                <CardHeader>
                    <h1 className="font-display text-2xl font-bold">Crear una cuenta</h1>
                    <p className="text-sm text-ink-soft">Regístrate para apuntarte a quedadas y organizar las tuyas.</p>
                </CardHeader>
                <CardContent>
                    <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4" noValidate>
                        <div>
                            <Label htmlFor="username">Nombre de usuario</Label>
                            <Input
                                id="username"
                                autoComplete="username"
                                placeholder="p. ej., ana_garcia"
                                maxLength={TEXT_LIMITS.user.username}
                                {...fieldProps("username")}
                                {...register("username", {
                                    required: "El nombre de usuario es obligatorio.",
                                    pattern: { value: /^\S+$/, message: "El nombre de usuario no puede tener espacios." },
                                    maxLength: maxLengthRule(TEXT_LIMITS.user.username),
                                })}
                            />
                            <FieldCharacterCount control={control} name="username" id="username-count" limit={TEXT_LIMITS.user.username} className="mt-1" />
                            <FieldMessage id="username-error" message={errors.username?.message} />
                        </div>

                        <div>
                            <Label htmlFor="displayName">Nombre visible <span className="font-normal text-ink-soft">(opcional)</span></Label>
                            <Input
                                id="displayName"
                                autoComplete="name"
                                maxLength={TEXT_LIMITS.user.displayName}
                                {...fieldProps("displayName")}
                                {...register("displayName", { maxLength: maxLengthRule(TEXT_LIMITS.user.displayName) })}
                            />
                            <FieldCharacterCount control={control} name="displayName" id="displayName-count" limit={TEXT_LIMITS.user.displayName} className="mt-1" />
                            <FieldMessage id="displayName-error" message={errors.displayName?.message} />
                        </div>

                        <div>
                            <Label htmlFor="email">Correo electrónico</Label>
                            <Input
                                id="email"
                                type="email"
                                autoComplete="email"
                                maxLength={TEXT_LIMITS.user.email}
                                {...fieldProps("email")}
                                {...register("email", {
                                    required: "El correo electrónico es obligatorio.",
                                    pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: "Escribe un correo electrónico válido." },
                                    maxLength: maxLengthRule(TEXT_LIMITS.user.email),
                                })}
                            />
                            <FieldCharacterCount control={control} name="email" id="email-count" limit={TEXT_LIMITS.user.email} className="mt-1" />
                            <FieldMessage id="email-error" message={errors.email?.message} />
                        </div>

                        <div>
                            <Label htmlFor="password">Contraseña</Label>
                            <Input
                                id="password"
                                type="password"
                                autoComplete="new-password"
                                {...fieldProps("password")}
                                {...register("password", {
                                    required: "La contraseña es obligatoria.",
                                    minLength: { value: 8, message: "La contraseña debe tener al menos 8 caracteres." },
                                    maxLength: { value: 256, message: "La contraseña no puede superar los 256 caracteres." },
                                })}
                            />
                            <FieldMessage id="password-error" message={errors.password?.message} />
                        </div>

                        <Button type="submit" className="mt-2 w-full" disabled={isSubmitting}>
                            {isSubmitting ? "Creando la cuenta…" : "Crear cuenta"}
                        </Button>
                        <p className="text-center text-sm text-ink-soft">
                            ¿Ya tienes cuenta?{" "}
                            <Link href="/login" className="font-semibold text-primary underline-offset-4 hover:underline">
                                Entra
                            </Link>
                        </p>
                    </form>
                </CardContent>
            </Card>
        </PageContainer>
    );
}
