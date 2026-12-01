/**
 * Currency formatting shared by meetup cards and the detail page.
 * `null`/`undefined` is the backend's way of saying "free", so only that case shows "Gratis";
 * an explicit `0` is a real price and is rendered as `0,00 €`.
 */
export function formatPrice(price: number | string | null | undefined): string {
    if (price === null || price === undefined || price === "") return "Gratis";
    const value = typeof price === "number" ? price : Number(price);
    if (!Number.isFinite(value)) return "—";
    const amount = new Intl.NumberFormat("es-ES", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    }).format(value);
    return `${amount} €`;
}
