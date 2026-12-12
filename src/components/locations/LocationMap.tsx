"use client";

import { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";
import type { LocationEntity } from "@/types/location";
import { hasLocationCoordinates } from "@/types/location";

type Props = {
    location: LocationEntity | undefined;
    className?: string;
};

export function LocationMap({ location, className }: Props) {
    const containerRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        if (!hasLocationCoordinates(location) || !containerRef.current) return;

        let map: { remove: () => void } | undefined;
        let cancelled = false;

        (async () => {
            const L = await import("leaflet");
            if (cancelled || !containerRef.current) return;

            // Fix default marker icons when bundled by Next.js
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            delete (L.Icon.Default.prototype as any)._getIconUrl;
            L.Icon.Default.mergeOptions({
                iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
                iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
                shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
            });

            const container = containerRef.current as HTMLDivElement & { _leaflet_id?: number | null };
            if (container._leaflet_id) container._leaflet_id = null;

            const lat = location.latitude;
            const lon = location.longitude;
            map = L.map(container).setView([lat, lon], 15);
            L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
                attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
            }).addTo(map as never);
            L.marker([lat, lon]).addTo(map as never);
        })();

        return () => {
            cancelled = true;
            if (map) map.remove();
        };
    }, [location?.latitude, location?.longitude, location]);

    if (!hasLocationCoordinates(location)) return null;

    return (
        <div
            ref={containerRef}
            className={className ?? "h-56 w-full overflow-hidden rounded-lg border"}
            aria-label="Mapa de la ubicación"
        />
    );
}
