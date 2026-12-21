"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Pencil, Tags, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { InterestService } from "@/api/interestApi";
import { clientAuthProvider } from "@/lib/authProvider";
import { TEXT_LIMITS } from "@/lib/textLimits";
import { getErrorMessage } from "@/lib/errors";
import type { Interest } from "@/types/interest";
import { RequireAuth } from "@/components/common/RequireAuth";
import { CharacterCount } from "@/components/common/CharacterCount";
import { PageContainer } from "@/components/common/PageContainer";
import { PageHeader } from "@/components/common/PageHeader";
import { LoadingState } from "@/components/common/LoadingState";
import { ErrorState } from "@/components/common/ErrorState";
import { EmptyState } from "@/components/common/EmptyState";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { FieldMessage } from "@/components/common/FieldMessage";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function AdminInterestsPage() {
    return (
        <RequireAuth roles={["ROLE_ADMIN"]}>
            <InterestsAdmin />
        </RequireAuth>
    );
}

/** Backend id of an interest, from its `uri` (`/interests/3`). */
function interestId(interest: Interest): string {
    return interest.uri?.split("/").filter(Boolean).pop() ?? "";
}

type LoadState =
    | { kind: "loading" }
    | { kind: "error"; message: string }
    | { kind: "data"; interests: Interest[] };

function InterestsAdmin() {
    const service = useMemo(() => new InterestService(clientAuthProvider()), []);
    const [state, setState] = useState<LoadState>({ kind: "loading" });
    const [query, setQuery] = useState("");
    const [newName, setNewName] = useState("");
    const [createError, setCreateError] = useState<string>();
    const [editingId, setEditingId] = useState<string | null>(null);
    const [editingName, setEditingName] = useState("");
    const [editError, setEditError] = useState<string>();
    const [submitting, setSubmitting] = useState(false);

    const load = useCallback(async (text: string) => {
        try {
            const interests = text.trim() ? await service.searchInterests(text.trim()) : await service.getInterests();
            setState({ kind: "data", interests });
        } catch (error) {
            setState({ kind: "error", message: getErrorMessage(error) });
        }
    }, [service]);

    useEffect(() => {
        // Debounced so typing in the search box does not fire one request per key.
        const timer = setTimeout(() => { void load(query); }, query ? 250 : 0);
        return () => clearTimeout(timer);
    }, [load, query]);

    async function create(event: React.FormEvent) {
        event.preventDefault();
        if (!newName.trim()) {
            setCreateError("Escribe el nombre del interés.");
            return;
        }
        setSubmitting(true);
        setCreateError(undefined);
        try {
            const { errors } = await service.createInterest({ name: newName.trim() });
            if (errors && Object.keys(errors).length > 0) {
                setCreateError(errors.name ?? Object.values(errors).join(" "));
                return;
            }
            setNewName("");
            toast.success("Interés creado", { id: "interest-created" });
            await load(query);
        } catch (error) {
            setCreateError(getErrorMessage(error));
        } finally {
            setSubmitting(false);
        }
    }

    async function save(interest: Interest) {
        if (!editingName.trim()) {
            setEditError("El nombre no puede quedar vacío.");
            return;
        }
        setSubmitting(true);
        setEditError(undefined);
        try {
            const { errors } = await service.updateInterest(interestId(interest), { name: editingName.trim() });
            if (errors && Object.keys(errors).length > 0) {
                setEditError(errors.name ?? Object.values(errors).join(" "));
                return;
            }
            setEditingId(null);
            toast.success("Interés actualizado", { id: "interest-updated" });
            await load(query);
        } catch (error) {
            setEditError(getErrorMessage(error));
        } finally {
            setSubmitting(false);
        }
    }

    async function remove(interest: Interest) {
        try {
            await service.deleteInterest(interestId(interest));
            toast.success("Interés eliminado", { id: "interest-deleted" });
            await load(query);
        } catch (error) {
            toast.error("No se ha podido eliminar el interés", { description: getErrorMessage(error) });
        }
    }

    return (
        <PageContainer width="default">
            <PageHeader
                title="Gestión de intereses"
                description="El catálogo de intereses que la gente elige en su perfil y en las quedadas."
            />

            <form onSubmit={create} className="mb-8 flex flex-col gap-2 rounded-xl border p-5" noValidate>
                <Label htmlFor="new-interest">Nuevo interés</Label>
                <div className="flex flex-col gap-2 sm:flex-row">
                    <Input
                        id="new-interest"
                        maxLength={TEXT_LIMITS.interest.name}
                        value={newName}
                        onChange={e => setNewName(e.target.value)}
                        placeholder="p. ej., Escalada"
                        aria-invalid={createError ? true : undefined}
                        aria-describedby={createError ? "new-interest-error" : "new-interest-count"}
                    />
                    <Button type="submit" disabled={submitting}>{submitting ? "Guardando…" : "Crear interés"}</Button>
                </div>
                <CharacterCount id="new-interest-count" length={newName.length} limit={TEXT_LIMITS.interest.name} />
                <FieldMessage id="new-interest-error" message={createError} />
            </form>

            <div className="mb-5">
                <Label htmlFor="interest-search">Buscar intereses</Label>
                <Input
                    id="interest-search"
                    type="search"
                    value={query}
                    onChange={e => setQuery(e.target.value)}
                    placeholder="Buscar por nombre…"
                    className="mt-1.5"
                />
            </div>

            {state.kind === "loading" && <LoadingState label="Cargando intereses…" />}
            {state.kind === "error" && (
                <ErrorState
                    message={state.message}
                    action={<Button variant="outline" onClick={() => { setState({ kind: "loading" }); void load(query); }}>Reintentar</Button>}
                />
            )}
            {state.kind === "data" && state.interests.length === 0 && (
                <EmptyState
                    icon={<Tags />}
                    title={query ? "Ningún interés coincide con la búsqueda" : "Todavía no hay intereses"}
                    description={query ? "Prueba con otra palabra o borra la búsqueda." : "Crea el primero con el formulario de arriba."}
                />
            )}
            {state.kind === "data" && state.interests.length > 0 && (
                <ul className="divide-y rounded-xl border" aria-label="Intereses">
                    {state.interests.map(interest => {
                        const id = interestId(interest);
                        const editing = editingId === id;
                        return (
                            <li key={id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between" data-testid="interest-row">
                                {editing ? (
                                    <form
                                        className="flex flex-1 flex-col gap-2"
                                        onSubmit={e => { e.preventDefault(); void save(interest); }}
                                        noValidate
                                    >
                                        <Label htmlFor={`edit-interest-${id}`} className="sr-only">Nombre del interés</Label>
                                        <div className="flex flex-col gap-2 sm:flex-row">
                                            <Input
                                                id={`edit-interest-${id}`}
                                                maxLength={TEXT_LIMITS.interest.name}
                                                value={editingName}
                                                onChange={e => setEditingName(e.target.value)}
                                                autoFocus
                                                aria-invalid={editError ? true : undefined}
                                                aria-describedby={editError ? `edit-interest-${id}-error` : `edit-interest-${id}-count`}
                                                onKeyDown={e => { if (e.key === "Escape") setEditingId(null); }}
                                            />
                                            <Button type="submit" size="sm" disabled={submitting}>Guardar</Button>
                                            <Button type="button" size="sm" variant="ghost" onClick={() => setEditingId(null)} disabled={submitting}>
                                                Cancelar
                                            </Button>
                                        </div>
                                        <CharacterCount id={`edit-interest-${id}-count`} length={editingName.length} limit={TEXT_LIMITS.interest.name} />
                                        <FieldMessage id={`edit-interest-${id}-error`} message={editError} />
                                    </form>
                                ) : (
                                    <>
                                        <span className="font-medium">{interest.name}</span>
                                        <div className="flex gap-1">
                                            <Button
                                                size="sm"
                                                variant="ghost"
                                                aria-label={`Editar ${interest.name}`}
                                                onClick={() => { setEditingId(id); setEditingName(interest.name); setEditError(undefined); }}
                                            >
                                                <Pencil aria-hidden="true" />
                                            </Button>
                                            <ConfirmDialog
                                                trigger={
                                                    <Button size="sm" variant="ghost" className="text-destructive" aria-label={`Eliminar ${interest.name}`}>
                                                        <Trash2 aria-hidden="true" />
                                                    </Button>
                                                }
                                                title={`¿Eliminar «${interest.name}»?`}
                                                description="Dejará de aparecer en los perfiles y en los filtros de quedadas."
                                                confirmLabel="Eliminar"
                                                onConfirm={() => remove(interest)}
                                            />
                                        </div>
                                    </>
                                )}
                            </li>
                        );
                    })}
                </ul>
            )}
        </PageContainer>
    );
}
