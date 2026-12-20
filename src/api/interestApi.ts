import { getEmbedded, getHal, withQuery, postHal, patchHal, deleteHal } from "./halClient";
import type { AuthProvider } from "@/lib/authProvider";
import type { Interest, InterestEntity, InterestOption } from "@/types/interest";
import { HalError } from "@/lib/errors";

export interface InterestValidationErrors {
    name?: string;
    category?: string;
}

/** HAL service for the `/interests` catalog (used to populate the meetup interest filter). */
export class InterestService {
    constructor(private authProvider: AuthProvider) {
    }

    async getInterests(): Promise<Interest[]> {
        const resource = await getHal(withQuery("/interests", { size: 100 }), this.authProvider);
        return getEmbedded<InterestEntity>(resource, "interests");
    }

    async searchInterests(text: string): Promise<Interest[]> {
        const resource = await getHal(
            withQuery("/interests/search/findByNameContainingIgnoreCase", { text, size: 100 }),
            this.authProvider
        );
        return getEmbedded<InterestEntity>(resource, "interests");
    }

    async getInterestById(id: string): Promise<Interest> {
        const resource = await getHal(`/interests/${id}`, this.authProvider);
        return resource as Interest;
    }

    async createInterest(interest: { name: string; category?: string }): Promise<{ interest: Interest; errors?: InterestValidationErrors }> {
        try {
            const resource = await postHal('/interests', interest, this.authProvider);
            return { interest: resource as Interest };
        } catch (error: unknown) {
            if (error instanceof HalError) {
                const errors: InterestValidationErrors = {};
                for (const fe of error.fieldErrors) {
                    if (fe.property === 'name') errors.name = fe.message;
                    if (fe.property === 'category') errors.category = fe.message;
                }
                // Without a field to blame (e.g. 409 duplicate) the caller must see the error, not a success.
                if (Object.keys(errors).length > 0) return { interest: {} as Interest, errors };
            }
            throw error;
        }
    }

    async updateInterest(id: string, interest: { name?: string; category?: string }): Promise<{ interest: Interest; errors?: InterestValidationErrors }> {
        try {
            const resource = await patchHal(`/interests/${id}`, interest, this.authProvider);
            return { interest: resource as Interest };
        } catch (error: unknown) {
            if (error instanceof HalError) {
                const errors: InterestValidationErrors = {};
                for (const fe of error.fieldErrors) {
                    if (fe.property === 'name') errors.name = fe.message;
                    if (fe.property === 'category') errors.category = fe.message;
                }
                // Without a field to blame (e.g. 409 duplicate) the caller must see the error, not a success.
                if (Object.keys(errors).length > 0) return { interest: {} as Interest, errors };
            }
            throw error;
        }
    }

    async deleteInterest(id: string): Promise<void> {
        await deleteHal(`/interests/${id}`, this.authProvider);
    }

    /** Options with a stable reference that can be compared with `Meetup.tags`. */
    async getInterestOptions(): Promise<InterestOption[]> {
        return (await this.getInterests())
            .map(interest => ({
                ref: interestRef(interest),
                name: interest.name,
            }))
            .filter(option => option.ref !== "" && option.name !== "");
    }
}

/** `/interests/7` from either a HAL self link or the entity `uri` property. */
function interestRef(interest: Interest): string {
    const href = interest.link("self")?.href ?? interest.uri;
    if (!href) return "";
    const clean = href.replace(/\{[^}]*}/g, "");
    return new URL(clean, "http://localhost").pathname;
}
