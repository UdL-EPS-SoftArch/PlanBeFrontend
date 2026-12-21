"use client";

import { useState } from "react";
import type { Control, FieldErrors, Path, PathValue, UseFormGetValues, UseFormRegister, UseFormSetValue } from "react-hook-form";
import { LocateFixed } from "lucide-react";
import { reverseGeocode } from "@/api/geocodingApi";
import { FieldCharacterCount } from "@/components/common/FieldCharacterCount";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { maxLengthRule, TEXT_LIMITS } from "@/lib/textLimits";
import type { LocationFormValues } from "@/types/location";

type Props<T extends LocationFormValues> = {
    register: UseFormRegister<T>;
    control: Control<T>;
    errors?: FieldErrors<T>;
    setValue?: UseFormSetValue<T>;
    getValues?: UseFormGetValues<T>;
};

function FieldMessage({ message }: { message?: string }) {
    if (!message) return null;
    return <p role="alert" className="mt-1 text-sm text-destructive">{message}</p>;
}

export function LocationFields<T extends LocationFormValues>({ register, control, errors, setValue, getValues }: Props<T>) {
    const field = (name: keyof LocationFormValues) => name as Path<T>;
    const message = (name: keyof LocationFormValues) => (errors?.[name]?.message as string | undefined);
    const [geoMessage, setGeoMessage] = useState<string | null>(null);
    const [geoLoading, setGeoLoading] = useState(false);

    function setIfEmpty(name: keyof LocationFormValues, value: string | undefined) {
        if (!setValue || !value) return;
        const current = getValues ? String(getValues(field(name)) ?? "").trim() : "";
        if (current) return;
        setValue(field(name), value as PathValue<T, Path<T>>, { shouldDirty: true, shouldValidate: true });
    }

    function useMyLocation() {
        if (!setValue) return;
        if (!("geolocation" in navigator)) {
            setGeoMessage("Tu navegador no soporta geolocalización.");
            return;
        }
        setGeoLoading(true);
        setGeoMessage(null);
        navigator.geolocation.getCurrentPosition(
            async (position) => {
                const latitude = position.coords.latitude;
                const longitude = position.coords.longitude;
                setValue(field("latitude"), String(latitude) as PathValue<T, Path<T>>, { shouldDirty: true, shouldValidate: true });
                setValue(field("longitude"), String(longitude) as PathValue<T, Path<T>>, { shouldDirty: true, shouldValidate: true });
                try {
                    const result = await reverseGeocode(latitude, longitude);
                    setIfEmpty("locationCity", result.city);
                    setIfEmpty("locationAddress", result.address);
                    setIfEmpty("locationName", result.name);
                } catch {
                    setGeoMessage("Coordenadas obtenidas. No se ha podido completar la dirección automáticamente; revísala manualmente.");
                } finally {
                    setGeoLoading(false);
                }
            },
            (error) => {
                if (error.code === error.PERMISSION_DENIED) {
                    setGeoMessage("No se ha podido obtener la ubicación: permiso denegado.");
                } else {
                    setGeoMessage("No se ha podido obtener tu ubicación.");
                }
                setGeoLoading(false);
            },
            { enableHighAccuracy: true, timeout: 10000 },
        );
    }
    return (
        <>
            <div className="sm:col-span-2 flex flex-wrap items-center gap-3">
                <Button type="button" variant="outline" onClick={useMyLocation} disabled={!setValue || geoLoading}>
                    <LocateFixed className="size-4" aria-hidden="true" />
                    {geoLoading ? "Obteniendo ubicación…" : "Usar mi ubicación"}
                </Button>
                <p className="text-xs text-ink-soft">
                    Geocodificación por{" "}
                    <a className="underline" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
                        OpenStreetMap
                    </a>
                </p>
                {geoMessage && <p role="status" className="w-full text-sm text-ink-soft">{geoMessage}</p>}
            </div>
            <div>
                <Label htmlFor="locationName">Nombre del lugar</Label>
                <Input
                    id="locationName"
                    maxLength={TEXT_LIMITS.location.name}
                    aria-describedby="locationName-count"
                    aria-invalid={!!errors?.locationName}
                    {...register(field("locationName"), { maxLength: maxLengthRule(TEXT_LIMITS.location.name) })}
                />
                <FieldCharacterCount control={control} name={field("locationName")} id="locationName-count" limit={TEXT_LIMITS.location.name} className="mt-1" />
                <FieldMessage message={message("locationName")} />
            </div>
            <div>
                <Label htmlFor="locationCity">Ciudad</Label>
                <Input
                    id="locationCity"
                    maxLength={TEXT_LIMITS.location.city}
                    aria-describedby="locationCity-count"
                    aria-invalid={!!errors?.locationCity}
                    {...register(field("locationCity"), { maxLength: maxLengthRule(TEXT_LIMITS.location.city) })}
                />
                <FieldCharacterCount control={control} name={field("locationCity")} id="locationCity-count" limit={TEXT_LIMITS.location.city} className="mt-1" />
                <FieldMessage message={message("locationCity")} />
            </div>
            <div className="sm:col-span-2">
                <Label htmlFor="locationAddress">Dirección</Label>
                <Input
                    id="locationAddress"
                    maxLength={TEXT_LIMITS.location.address}
                    aria-describedby="locationAddress-count"
                    aria-invalid={!!errors?.locationAddress}
                    {...register(field("locationAddress"), { maxLength: maxLengthRule(TEXT_LIMITS.location.address) })}
                />
                <FieldCharacterCount control={control} name={field("locationAddress")} id="locationAddress-count" limit={TEXT_LIMITS.location.address} className="mt-1" />
                <FieldMessage message={message("locationAddress")} />
            </div>
            <div>
                <Label htmlFor="latitude">Latitud</Label>
                <Input
                    id="latitude"
                    type="number"
                    step="any"
                    min={-90}
                    max={90}
                    aria-invalid={!!errors?.latitude}
                    {...register(field("latitude"), {
                        validate: (value) => {
                            const text = String(value ?? "");
                            if (text === "") return true;
                            const n = Number(text);
                            if (!Number.isFinite(n)) return "Introduce una latitud válida.";
                            if (n < -90 || n > 90) return "La latitud debe estar entre -90 y 90.";
                            return true;
                        },
                    })}
                />
                <FieldMessage message={message("latitude")} />
            </div>
            <div>
                <Label htmlFor="longitude">Longitud</Label>
                <Input
                    id="longitude"
                    type="number"
                    step="any"
                    min={-180}
                    max={180}
                    aria-invalid={!!errors?.longitude}
                    {...register(field("longitude"), {
                        validate: (value) => {
                            const text = String(value ?? "");
                            if (text === "") return true;
                            const n = Number(text);
                            if (!Number.isFinite(n)) return "Introduce una longitud válida.";
                            if (n < -180 || n > 180) return "La longitud debe estar entre -180 y 180.";
                            return true;
                        },
                    })}
                />
                <FieldMessage message={message("longitude")} />
            </div>
        </>
    );
}
