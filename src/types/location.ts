/**
 * RF-6: `Location` is an `@Embeddable` value object in the backend. It is embedded in
 * `Meetup` (not exposed as its own HAL resource), so it stays a plain typed object.
 */
export interface LocationEntity {
    name?: string;
    address?: string;
    city?: string;
    /** Latitude in [-90, 90]. */
    latitude?: number;
    /** Longitude in [-180, 180]. */
    longitude?: number;
}

export type Location = LocationEntity;

export type LocationFormValues = {
    locationName: string;
    locationAddress: string;
    locationCity: string;
    latitude: string;
    longitude: string;
};

export function hasLocationCoordinates(
    location: LocationEntity | undefined,
): location is LocationEntity & { latitude: number; longitude: number } {
    return typeof location?.latitude === "number" && typeof location?.longitude === "number";
}

export function locationMapsUrl(location: LocationEntity | undefined): string | undefined {
    if (!hasLocationCoordinates(location)) return undefined;
    return `https://www.openstreetmap.org/?mlat=${location.latitude}&mlon=${location.longitude}#map=16/${location.latitude}/${location.longitude}`;
}

export function formatLocationCity(city: string | undefined | null): string | undefined {
    const value = city?.trim();
    if (!value) return undefined;
    return value
        .toLocaleLowerCase("es-ES")
        .replace(/\s+/g, " ")
        .replace(/\p{L}[\p{L}\p{M}'’-]*/gu, (word) => word.charAt(0).toLocaleUpperCase("es-ES") + word.slice(1));
}

export function locationLabel(location: LocationEntity | undefined): string {
    if (!location) return "";
    return [location.name, location.address, location.city].filter(Boolean).join(" · ");
}
