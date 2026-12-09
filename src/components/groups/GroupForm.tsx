"use client";

import { useForm } from "react-hook-form";
import { useState } from "react";
import { GroupService } from "@/api/groupApi";
import { PageContainer } from "@/components/common/PageContainer";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { clientAuthProvider } from "@/lib/authProvider";
import { getErrorMessage } from "@/lib/errors";
import type { GroupEntity } from "@/types/group";
import type { Visibility } from "@/types/meetup";

type Mode = "create" | "edit";

type GroupFormValues = {
    name: string;
    description: string;
    visibility: Visibility;
};

interface GroupFormProps {
    mode: Mode;
    groupId?: string | number;
    initial?: { name: string; description: string; visibility: Visibility };
    submitLabel?: string;
    onCreated?: (groupId: string | number) => void;
    onUpdated?: () => void;
}

export function GroupForm({
    mode,
    groupId,
    initial = { name: "", description: "", visibility: "PUBLIC" },
    submitLabel,
    onCreated,
    onUpdated,
}: GroupFormProps) {
    const form = useForm<GroupFormValues>({
        defaultValues: {
            name: initial.name,
            description: initial.description,
            visibility: initial.visibility,
        },
    });

    const isEdit = mode === "edit";
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    async function onSubmit(values: GroupFormValues) {
        setError(null);
        setBusy(true);
        const service = new GroupService(clientAuthProvider());
        try {
            if (isEdit) {
                if (groupId == null) throw new Error("No hay id del grupo para editar");
                await service.updateGroup(groupId, values);
                setBusy(false);
                onUpdated?.();
            } else {
                const created = await service.createGroup(values);
                setBusy(false);
                if (created.id != null) onCreated?.(created.id);
            }
        } catch (err) {
            setBusy(false);
            setError(getErrorMessage(err));
        }
    }

    return (
        <PageContainer width="default">
            <PageHeader
                title={isEdit ? "Editar grupo" : "Crear grupo"}
                description={
                    isEdit
                        ? "Modifica los datos del grupo."
                        : "Rellena los datos para crear un nuevo grupo."
                }
            />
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
                            {...form.register("name", { required: "El nombre es obligatorio" })}
                            placeholder="Ej. Grupo de senderismo"
                        />
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="description">Descripción</Label>
                        <Input
                            id="description"
                            {...form.register("description")}
                            placeholder="¿De qué trata este grupo?"
                        />
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="visibility">Visibilidad</Label>
                        <Select {...form.register("visibility")} defaultValue="PUBLIC">
                            <SelectTrigger>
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
