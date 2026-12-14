import { getHal } from "./halClient";
import { MeetupService } from "./meetupApi";
import type { AuthProvider } from "@/lib/authProvider";
import { getErrorMessage } from "@/lib/errors";
import type { MissingProfileField, RecommendationsResult } from "@/types/recommendation";
import { userIdOf, type User } from "@/types/user";

/**
 * Recommendations for the signed-in user (RF-9). Before asking the backend, it checks the two
 * things the recommendation query needs (city and at least one interest), so the UI can explain
 * why the list is empty instead of showing a bare "no results". Errors are returned, not thrown:
 * the home must keep working when this call fails.
 */
export class RecommendationService {
    constructor(private authProvider: AuthProvider) {
    }

    async load(user: User, limit?: number): Promise<RecommendationsResult> {
        const missing: MissingProfileField[] = [];
        const city = user.city?.trim() ?? "";
        if (!city) missing.push("city");
        if (await this.countInterests(user) === 0) missing.push("interests");
        if (missing.length > 0) return { kind: "incomplete-profile", missing };

        try {
            const meetups = await new MeetupService(this.authProvider).getRecommendedMeetups();
            return {
                kind: "ready",
                meetups: limit ? meetups.slice(0, limit) : meetups,
                total: meetups.length,
                city,
            };
        } catch (error) {
            return { kind: "error", message: getErrorMessage(error) };
        }
    }

    /** `null` when the interests cannot be read: then the backend is asked anyway. */
    private async countInterests(user: User): Promise<number | null> {
        try {
            const resource = await getHal(`/users/${userIdOf(user)}/interests`, this.authProvider);
            return (resource.embeddedArray("interests") ?? []).length;
        } catch {
            return null;
        }
    }
}
