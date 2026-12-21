"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, type SubmitHandler } from "react-hook-form";
import { MeetupService } from "@/api/meetupApi";
import { GroupService } from "@/api/groupApi";
import { FieldCharacterCount } from "@/components/common/FieldCharacterCount";
import { ErrorState } from "@/components/common/ErrorState";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { clientAuthProvider } from "@/lib/authProvider";
import { getErrorMessage } from "@/lib/errors";
import { maxLengthRule, TEXT_LIMITS } from "@/lib/textLimits";
import {
    backendFieldMessages,
    optionalNumber,
    toIsoInstant,
    validateAgeRange,
    validateCapacity,
    validateEndDate,
    validateMinAge,
    validatePrice,
    validateRecurrenceEnd,
    validateStartDate,
} from "@/lib/validation";
import type { InterestOption } from "@/types/interest";
import {
    meetupId,
    type LocationEntity,
    type MeetupEntity,
    type Recurrence,
    type TargetGender,
    type Visibility,
} from "@/types/meetup";
import { LocationFields } from "@/components/locations/LocationFields";

export type MeetupCatalogOption = { id: string; label: string };
export type MeetupFormMode = "create" | "edit";

export type MeetupFormValues = {
    title: string;
    description: string;
    category: string;
    startDate: string;
    endDate: string;
    capacity: number;
    visibility: Visibility;
    status: string;
    group: string;
    locationName: string;
    locationAddress: string;
    locationCity: string;
    latitude: string;
    longitude: string;
    minAge: string;
    maxAge: string;
    targetGender: string;
    price: string;
    recurrence: Recurrence;
    recurrenceEnd: string;
    tags: string[];
};

const VISIBILITIES: { id: Visibility; label: string }[] = [
    { id: "PUBLIC", label: "Pública" },
    { id: "PRIVATE", label: "Privada" },
    { id: "GROUP", label: "Del grupo" },
];

const STATUSES = [
    { id: "DRAFT", label: "Borrador" },
    { id: "OPEN", label: "Abierta" },
    { id: "FULL", label: "Completa" },
    { id: "CANCELLED", label: "Cancelada" },
    { id: "FINISHED", label: "Finalizada" },
];

const RECURRENCES: { id: Recurrence; label: string }[] = [
    { id: "NONE", label: "No se repite" },
    { id: "WEEKLY", label: "Cada semana" },
    { id: "BIWEEKLY", label: "Cada dos semanas" },
    { id: "MONTHLY", label: "Cada mes" },
];

const GENDERS: { id: TargetGender; label: string }[] = [
    { id: "MALE", label: "Hombres" },
    { id: "FEMALE", label: "Mujeres" },
    { id: "NON_BINARY", label: "No binario" },
    { id: "UNDISCLOSED", label: "Prefiero no decirlo" },
];

const SELECT_CLASS =
    "border-input h-9 w-full min-w-0 rounded-md border bg-transparent px-3 py-1 text-base shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 md:text-sm";

function FieldMessage({ message }: { message?: string }) {
    if (!message) return null;
    return <p role="alert" className="mt-1 text-sm text-destructive">{message}</p>;
}

function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
    return (
        <Card>
            <CardHeader>
                <CardTitle className="font-display text-xl">{title}</CardTitle>
                {description && <p className="text-sm text-ink-soft">{description}</p>}
            </CardHeader>
            <CardContent className="grid gap-5 sm:grid-cols-2">{children}</CardContent>
        </Card>
    );
}

/**
 * Client Component: keeps every entered value on failure (react-hook-form state) and shows both
 * client-side and backend field errors next to their input.
 */
export function MeetupForm({
    categories,
    interests,
    organizerUri,
    groups = [],
    mode = "create",
    editingId,
    initial,
    submitLabel,
}: {
    categories: MeetupCatalogOption[];
    interests: InterestOption[];
    organizerUri: string;
    /** Groups the viewer owns or administers, for GROUP-visibility meetups. */
    groups?: MeetupCatalogOption[];
    mode?: MeetupFormMode;
    editingId?: string;
    /** Plain values of the persisted meetup when editing. */
    initial?: Partial<MeetupFormValues>;
    submitLabel?: string;
}) {
    const router = useRouter();
    const isEdit = mode === "edit";
    const [formError, setFormError] = useState<string | null>(null);
    const baseDefaults: MeetupFormValues = {
        title: "",
        description: "",
        category: categories[0]?.id ?? "SPORTS",
        startDate: "",
        endDate: "",
        capacity: 1,
        visibility: "PUBLIC",
        status: "OPEN",
        group: "",
        locationName: "",
        locationAddress: "",
        locationCity: "",
        latitude: "",
        longitude: "",
        minAge: "",
        maxAge: "",
        targetGender: "",
        price: "",
        recurrence: "NONE",
        recurrenceEnd: "",
        tags: [],
    };
    const {
        register,
        handleSubmit,
        setError,
        setValue,
        getValues,
        watch,
        control,
        formState: { errors, isSubmitting },
    } = useForm<MeetupFormValues>({ defaultValues: { ...baseDefaults, ...initial } });

    // eslint-disable-next-line react-hooks/incompatible-library
    const visibility = watch("visibility");
    const recurrence = watch("recurrence");
    const group = watch("group");

    const onSubmit: SubmitHandler<MeetupFormValues> = async (values) => {
        setFormError(null);

        const location: LocationEntity = {
            name: values.locationName.trim() || undefined,
            address: values.locationAddress.trim() || undefined,
            city: values.locationCity.trim() || undefined,
            latitude: optionalNumber(values.latitude),
            longitude: optionalNumber(values.longitude),
        };

        const payload: MeetupEntity = {
            title: values.title.trim(),
            description: values.description.trim() || undefined,
            capacity: Number(values.capacity),
            startDate: toIsoInstant(values.startDate)!,
            endDate: toIsoInstant(values.endDate)!,
            organizer: organizerUri,
            category: values.category || undefined,
            visibility: values.visibility,
            status: values.status || undefined,
            location: Object.values(location).some(value => value !== undefined && value !== "") ? location : undefined,
            tags: values.tags.length > 0 ? values.tags : undefined,
            minAge: optionalNumber(values.minAge),
            maxAge: optionalNumber(values.maxAge),
            targetGender: values.targetGender ? values.targetGender as TargetGender : undefined,
            price: optionalNumber(values.price),
            recurrence: values.recurrence,
            recurrenceEnd: values.recurrence !== "NONE" && values.recurrenceEnd ? values.recurrenceEnd : undefined,
            group: values.visibility === "GROUP" && values.group.trim() ? values.group.trim() : undefined,
        };

        try {
            const service = new MeetupService(clientAuthProvider());
            if (isEdit) {
                if (!editingId) throw new Error("No se ha podido identificar la quedada que se está editando.");
                await service.updateMeetup(editingId, payload);
                router.push(`/meetups/${editingId}?updated=1`);
            } else {
                const created = await service.createMeetup(payload);
                const id = meetupId(created);
                if (!id) throw new Error("El servidor no ha devuelto el identificador de la quedada.");
                router.push(`/meetups/${id}`);
            }
            router.refresh();
        } catch (error) {
            for (const [field, message] of Object.entries(backendFieldMessages(error))) {
                setError(field as keyof MeetupFormValues, { type: "server", message });
            }
            setFormError(getErrorMessage(error));
        }
    };

    return (
        <form onSubmit={handleSubmit(onSubmit)} data-testid="meetup-form" className="flex flex-col gap-6" noValidate>
            {formError && (
                <ErrorState
                    title={isEdit ? "No hemos podido guardar los cambios" : "No hemos podido crear la quedada"}
                    message={formError}
                />
            )}

            <Section title="Datos básicos" description="El título y las fechas son obligatorios.">
                <div>
                    <Label htmlFor="title">Título</Label>
                    <Input
                        id="title"
                        maxLength={TEXT_LIMITS.meetup.title}
                        aria-describedby="title-count"
                        aria-invalid={!!errors.title}
                        {...register("title", {
                            required: "El título es obligatorio.",
                            maxLength: maxLengthRule(TEXT_LIMITS.meetup.title),
                        })}
                    />
                    <FieldCharacterCount control={control} name="title" id="title-count" limit={TEXT_LIMITS.meetup.title} className="mt-1" />
                    <FieldMessage message={errors.title?.message} />
                </div>
                <div>
                    <Label htmlFor="category">Categoría</Label>
                    <select id="category" className={SELECT_CLASS} {...register("category")}>
                        {categories.map(option => (
                            <option key={option.id} value={option.id}>{option.label}</option>
                        ))}
                    </select>
                </div>
                <div className="sm:col-span-2">
                    <Label htmlFor="description">Descripción</Label>
                    <Textarea
                        id="description"
                        rows={4}
                        maxLength={TEXT_LIMITS.meetup.description}
                        aria-invalid={!!errors.description}
                        aria-describedby="description-count"
                        {...register("description", { maxLength: maxLengthRule(TEXT_LIMITS.meetup.description) })}
                    />
                    <FieldCharacterCount control={control} name="description" id="description-count" limit={TEXT_LIMITS.meetup.description} className="mt-1" />
                    <FieldMessage message={errors.description?.message} />
                </div>
                <div>
                    <Label htmlFor="startDate">Fecha y hora de inicio</Label>
                    <Input id="startDate" type="datetime-local" aria-invalid={!!errors.startDate} {...register("startDate", { validate: validateStartDate })} />
                    <FieldMessage message={errors.startDate?.message} />
                </div>
                <div>
                    <Label htmlFor="endDate">Fecha y hora de fin</Label>
                    <Input id="endDate" type="datetime-local" aria-invalid={!!errors.endDate} {...register("endDate", { validate: validateEndDate })} />
                    <FieldMessage message={errors.endDate?.message} />
                </div>
                <div>
                    <Label htmlFor="capacity">Aforo</Label>
                    <Input id="capacity" type="number" min={1} aria-invalid={!!errors.capacity} {...register("capacity", { valueAsNumber: true, validate: validateCapacity })} />
                    <FieldMessage message={errors.capacity?.message} />
                </div>
                <div>
                    <Label htmlFor="price">Precio por persona (€)</Label>
                    <Input
                        id="price"
                        type="number"
                        step="0.01"
                        min={0}
                        inputMode="decimal"
                        aria-invalid={!!errors.price}
                        {...register("price", { validate: validatePrice })}
                    />
                    <FieldMessage message={errors.price?.message} />
                </div>
            </Section>

            <Section title="Visibilidad y estado">
                <div>
                    <Label htmlFor="visibility">Visibilidad</Label>
                    <select id="visibility" className={SELECT_CLASS} {...register("visibility")}>
                        {VISIBILITIES.map(option => (
                            <option key={option.id} value={option.id}>{option.label}</option>
                        ))}
                    </select>
                </div>
                <div>
                    <Label htmlFor="status">Estado</Label>
                    <select id="status" className={SELECT_CLASS} {...register("status")}>
                        {STATUSES.map(option => (
                            <option key={option.id} value={option.id}>{option.label}</option>
                        ))}
                    </select>
                </div>
                {visibility === "GROUP" && (
                    <div className="sm:col-span-2">
                        <Label htmlFor="group">Grupo</Label>
                        <Select onValueChange={(v) => setValue("group", v)} defaultValue={group ?? ""} aria-invalid={!!errors.group}>
                            <SelectTrigger className={SELECT_CLASS} aria-invalid={!!errors.group}>
                                <SelectValue placeholder="Selecciona un grupo" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectLabel>Tus grupos</SelectLabel>
                                {groups.length === 0 ? (
                                    <SelectItem disabled value="">
                                    No eres propietario ni admin de ningún grupo
                                </SelectItem>
                                ) : (
                                    groups.map((option) => (
                                        <SelectItem key={option.id} value={option.id}>
                                            {option.label}
                                        </SelectItem>
                                    ))
                                )}
                            </SelectContent>
                        </Select>
                        <FieldMessage message={errors.group?.message} />
                    </div>
                )}
            </Section>

            <Section title="Ubicación">
                <LocationFields register={register} control={control} errors={errors} setValue={setValue} getValues={getValues} />
            </Section>

            <Section title="Público y etiquetas">
                <div>
                    <Label htmlFor="minAge">Edad mínima</Label>
                    <Input id="minAge" type="number" min={0} aria-invalid={!!errors.minAge} {...register("minAge", { validate: validateMinAge })} />
                    <FieldMessage message={errors.minAge?.message} />
                </div>
                <div>
                    <Label htmlFor="maxAge">Edad máxima</Label>
                    <Input id="maxAge" type="number" aria-invalid={!!errors.maxAge} {...register("maxAge", { validate: validateAgeRange })} />
                    <FieldMessage message={errors.maxAge?.message} />
                </div>
                <div>
                    <Label htmlFor="targetGender">Género</Label>
                    <select id="targetGender" className={SELECT_CLASS} {...register("targetGender")}>
                        <option value="">Cualquiera</option>
                        {GENDERS.map(option => (
                            <option key={option.id} value={option.id}>{option.label}</option>
                        ))}
                    </select>
                </div>
                <fieldset>
                    <legend className="mb-2 text-sm font-medium">Intereses</legend>
                    {interests.length === 0 ? (
                        <p className="text-sm text-ink-soft">No hay intereses disponibles.</p>
                    ) : (
                        <div className="flex max-h-40 flex-wrap gap-x-5 gap-y-2 overflow-y-auto">
                            {interests.map((interest, index) => (
                                <Label key={interest.ref} htmlFor={`tag-${index}`} className="font-normal">
                                    <input id={`tag-${index}`} type="checkbox" value={interest.ref} className="size-4 accent-primary" {...register("tags")} />
                                    {interest.name}
                                </Label>
                            ))}
                        </div>
                    )}
                </fieldset>
            </Section>

            <Section title="Recurrencia" description="Solo si la quedada se repite.">
                <div>
                    <Label htmlFor="recurrence">Frecuencia</Label>
                    <select id="recurrence" className={SELECT_CLASS} {...register("recurrence")}>
                        {RECURRENCES.map(option => (
                            <option key={option.id} value={option.id}>{option.label}</option>
                        ))}
                    </select>
                </div>
                {recurrence !== "NONE" && (
                    <div>
                        <Label htmlFor="recurrenceEnd">Última fecha</Label>
                        <Input id="recurrenceEnd" type="date" aria-invalid={!!errors.recurrenceEnd} {...register("recurrenceEnd", {
                            validate: (value, values) => values.recurrence !== "NONE" && !value
                                ? "Indica la última fecha de repetición."
                                : validateRecurrenceEnd(value, values),
                        })} />
                        <FieldMessage message={errors.recurrenceEnd?.message} />
                    </div>
                )}
            </Section>

            <div className="flex flex-wrap items-center gap-3">
                <Button type="submit" disabled={isSubmitting} data-testid="submit-meetup">
                    {isSubmitting
                        ? (isEdit ? "Guardando…" : "Creando…")
                        : (submitLabel ?? (isEdit ? "Guardar cambios" : "Crear quedada"))}
                </Button>
                <Button type="button" variant="outline" onClick={() => router.back()}>Cancelar</Button>
            </div>
        </form>
    );
}
