"use client";

import { useForm } from "react-hook-form";
import { useState } from "react";
import { GroupService } from "@/api/groupApi";
import { MembershipService } from "@/api/membershipApi";
import { UsersService } from "@/api/userApi";
import { FieldCharacterCount } from "@/components/common/FieldCharacterCount";
import { PageContainer } from "@/components/common/PageContainer";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { clientAuthProvider } from "@/lib/authProvider";
import { getErrorMessage } from "@/lib/errors";
import { maxLengthRule, TEXT_LIMITS } from "@/lib/textLimits";
import type { GroupEntity } from "@/types/group";
import { groupId as getGroupId } from "@/types/group";
import type { Visibility } from "@/types/meetup";

type Mode = "create" | "edit";

type GroupFormValues = {
    name: string;
    description: string;
    visibility: Visibility;
    avatarUrl: string;
};

interface GroupFormProps {
    mode: Mode;
    groupId?: string | number;
    initial?: { name: string; description: string; visibility: Visibility; avatarUrl?: string };
    submitLabel?: string;
    onCreated?: (groupId: string | number) => void;
    onUpdated?: () => void;
}

export function GroupForm({
    mode,
    groupId,
    initial = { name: "", description: "", visibility: "PUBLIC", avatarUrl: "" },
    submitLabel,
    onCreated,
    onUpdated,
}: GroupFormProps) {
    const form = useForm<GroupFormValues>({
        defaultValues: {
            name: initial.name,
            description: initial.description,
            visibility: initial.visibility,
            avatarUrl: initial.avatarUrl ?? "",
        },
    });

    const isEdit = mode === "edit";
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const { formState: { errors } } = form;

    async function onSubmit(values: GroupFormValues) {
        setError(null);
        setBusy(true);
        const groupService = new GroupService(clientAuthProvider());
        try {
            if (isEdit) {
                if (groupId == null) throw new Error("No hay id del grupo para editar");
                await groupService.updateGroup(groupId, values);
                setBusy(false);
                onUpdated?.();
            } else {
                // Resolve the current user to set ownedBy on the new group.
                const usersService = new UsersService(clientAuthProvider());
                const currentUser = await usersService.getCurrentUser();
                const ownedBy = currentUser ? `/users/${currentUser.username}` : undefined;

                const created = await groupService.createGroup({
                    ...values,
                    ownedBy,
                });
                setBusy(false);

                const createdId = getGroupId(created);
                if (createdId != null) {
                    // Ensure the creator is an OWNER with ACTIVE membership,
                    // in case the backend does not create it automatically.
                    // Do not let a membership failure block the redirect to the detail page.
                    try {
                        const membershipService = new MembershipService(clientAuthProvider());
                        await membershipService.createMembership({
                            group: createdId,
                            member: currentUser?.username,
                            status: "ACTIVE",
                            role: "OWNER",
                        });
                    } catch {
                        // Membership is best-effort; the group was already created.
                    }
                    onCreated?.(createdId);
                }
            }
        } catch (err) {
            setBusy(false);
            setError(getErrorMessage(err));
        }
    }

    return (
        <PageContainer width="default">
            {error && (
                <div className="mb-6 rounded-lg border border-destructive bg-destructive-soft p-4 text-destructive-soft-foreground">
                    {error}
                </div>
            )}
            <form data-testid="group-form" onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <div className="grid grid-cols-1 gap-4">
                    <div className="space-y-2">
                        <Label htmlFor="name">Nombre del grupo</Label>
                        <Input
                            id="name"
                            maxLength={TEXT_LIMITS.group.name}
                            aria-describedby={errors.name ? "name-error" : "name-count"}
                            {...form.register("name", {
                                required: "El nombre es obligatorio",
                                maxLength: maxLengthRule(TEXT_LIMITS.group.name),
                            })}
                            placeholder="Ej. Grupo de senderismo"
                        />
                        <FieldCharacterCount control={form.control} name="name" id="name-count" limit={TEXT_LIMITS.group.name} />
                        {errors.name && (
                            <p className="text-sm text-destructive" id="name-error" role="alert">
                                {errors.name.message}
                            </p>
                        )}
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="description">Descripción</Label>
                        <Textarea
                            id="description"
                            rows={3}
                            maxLength={TEXT_LIMITS.group.description}
                            aria-describedby="description-count"
                            {...form.register("description", { maxLength: maxLengthRule(TEXT_LIMITS.group.description) })}
                            placeholder="¿De qué trata este grupo?"
                        />
                        <FieldCharacterCount control={form.control} name="description" id="description-count" limit={TEXT_LIMITS.group.description} />
                        {errors.description && (
                            <p className="text-sm text-destructive" role="alert">{errors.description.message}</p>
                        )}
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="avatarUrl">URL del avatar</Label>
                        <Input
                            id="avatarUrl"
                            maxLength={TEXT_LIMITS.group.avatarUrl}
                            aria-describedby="avatarUrl-count"
                            {...form.register("avatarUrl", { maxLength: maxLengthRule(TEXT_LIMITS.group.avatarUrl) })}
                            type="url"
                            placeholder="https://ejemplo.com/avatar.png"
                        />
                        <FieldCharacterCount control={form.control} name="avatarUrl" id="avatarUrl-count" limit={TEXT_LIMITS.group.avatarUrl} />
                        {errors.avatarUrl && (
                            <p className="text-sm text-destructive" role="alert">{errors.avatarUrl.message}</p>
                        )}
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="visibility">Visibilidad</Label>
                        <Select {...form.register("visibility")} defaultValue="PUBLIC">
                            <SelectTrigger id="visibility">
                                <SelectValue placeholder="Selecciona una visibilidad" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="PUBLIC">Pública</SelectItem>
                                <SelectItem value="PRIVATE">Privada</SelectItem>
                                <SelectItem value="GROUP">Solo grupo</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                </div>
                <Button type="submit" data-testid="submit-group" disabled={busy}>
                    {busy ? "Guardando…" : submitLabel ?? (isEdit ? "Guardar cambios" : "Crear grupo")}
                </Button>
            </form>
        </PageContainer>
    );
}
