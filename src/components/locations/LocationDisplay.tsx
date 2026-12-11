import { MapPin } from "lucide-react";
import { hasLocationCoordinates, locationLabel, locationMapsUrl, type LocationEntity } from "@/types/location";

export function LocationDisplay({ location }: { location: LocationEntity | undefined }) {
    const label = locationLabel(location);
    const mapsUrl = locationMapsUrl(location);
    const coordinates = hasLocationCoordinates(location)
        ? `${location.latitude}, ${location.longitude}`
        : undefined;

    if (!label && !coordinates) return <span>—</span>;

    return (
        <span className="flex flex-col gap-1">
            {label && <span>{label}</span>}
            {coordinates && mapsUrl && (
                <a
                    href={mapsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-sm font-normal text-primary underline-offset-4 hover:underline"
                >
                    <MapPin className="size-3.5" aria-hidden="true" />
                    Ver en mapa ({coordinates})
                </a>
            )}
        </span>
    );
}
