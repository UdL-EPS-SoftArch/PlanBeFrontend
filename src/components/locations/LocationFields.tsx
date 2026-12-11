"use client";

import type { FieldErrors, Path, UseFormRegister } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { LocationFormValues } from "@/types/location";

type Props<T extends LocationFormValues> = {
    register: UseFormRegister<T>;
    errors?: FieldErrors<T>;
};

function FieldMessage({ message }: { message?: string }) {
    if (!message) return null;
    return <p role="alert" className="mt-1 text-sm text-destructive">{message}</p>;
}

export function LocationFields<T extends LocationFormValues>({ register, errors }: Props<T>) {
    const field = (name: keyof LocationFormValues) => name as Path<T>;
    const message = (name: keyof LocationFormValues) => (errors?.[name]?.message as string | undefined);
    return (
        <>
            <div>
                <Label htmlFor="locationName">Nombre del lugar</Label>
                <Input id="locationName" aria-invalid={!!errors?.locationName} {...register(field("locationName"))} />
                <FieldMessage message={message("locationName")} />
            </div>
            <div>
                <Label htmlFor="locationCity">Ciudad</Label>
                <Input id="locationCity" aria-invalid={!!errors?.locationCity} {...register(field("locationCity"))} />
                <FieldMessage message={message("locationCity")} />
            </div>
            <div className="sm:col-span-2">
                <Label htmlFor="locationAddress">Dirección</Label>
                <Input id="locationAddress" aria-invalid={!!errors?.locationAddress} {...register(field("locationAddress"))} />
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
