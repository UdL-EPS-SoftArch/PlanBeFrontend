export type ReverseGeocodeResult = {
    name?: string;
    address?: string;
    city?: string;
};

type NominatimAddress = {
    road?: string;
    pedestrian?: string;
    footway?: string;
    house_number?: string;
    city?: string;
    town?: string;
    village?: string;
    municipality?: string;
    hamlet?: string;
};

type NominatimResponse = {
    name?: string;
    display_name?: string;
    address?: NominatimAddress;
};

let lastRequestAt = 0;

function buildAddress(address: NominatimAddress | undefined): string | undefined {
    if (!address) return undefined;
    const road = address.road || address.pedestrian || address.footway;
    const houseNumber = address.house_number?.trim();
    if (!road && !houseNumber) return undefined;
    if (road && houseNumber) return `${road} ${houseNumber}`;
    return road || houseNumber;
}

export async function reverseGeocode(latitude: number, longitude: number): Promise<ReverseGeocodeResult> {
    const now = Date.now();
    const waitMs = Math.max(0, 1000 - (now - lastRequestAt));
    if (waitMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, waitMs));
    }
    lastRequestAt = Date.now();

    const url = new URL("https://nominatim.openstreetmap.org/reverse");
    url.searchParams.set("format", "jsonv2");
    url.searchParams.set("lat", String(latitude));
    url.searchParams.set("lon", String(longitude));
    url.searchParams.set("accept-language", "es");
    url.searchParams.set("addressdetails", "1");
    url.searchParams.set("zoom", "18");

    const response = await fetch(url.toString(), {
        headers: { Accept: "application/json" },
    });
    if (!response.ok) {
        throw new Error("Reverse geocoding failed");
    }

    const data = (await response.json()) as NominatimResponse;
    const address = data.address;
    const city = address?.city || address?.town || address?.village || address?.municipality || address?.hamlet;
    const name = data.name?.trim() || undefined;

    return {
        name,
        address: buildAddress(address),
        city: city?.trim() || undefined,
    };
}
