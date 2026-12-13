import { deleteHal, getHal, mergeHal, mergeHalArray, postHal, patchHal, putUriList, withQuery } from "./halClient";
import type { AuthProvider } from "@/lib/authProvider";
import { getErrorMessage, HalError } from "@/lib/errors";
import { User, UserValidationErrors, FieldError, UserFormData } from "@/types/user";
import halfred, { Resource } from "halfred";

/** Properties of `PATCH /users/{id}` whose validation errors the profile form shows. */
const USER_FIELD_ERRORS = {
    email: true, displayName: true, bio: true, city: true, birthDate: true, age: true, gender: true, interests: true,
} as const;

export class UsersService {
    constructor(private authProvider: AuthProvider) {
    }

    async getUsers(): Promise<User[]> {
        const resource = await getHal('/users', this.authProvider);
        const embedded = resource.embeddedArray('users') || [];
        return mergeHalArray<User>(embedded);
    }

    /** `GET /users/search/findByIdContaining?text=…`: usernames containing `text` (used to pick an invitee). */
    async searchUsers(text: string): Promise<User[]> {
        const query = text.trim();
        if (!query) return [];
        const resource = await getHal(withQuery('/users/search/findByIdContaining', { text: query }), this.authProvider);
        return mergeHalArray<User>(resource.embeddedArray('users') || []);
    }

    async getUserById(id: string): Promise<User> {
        const resource = await getHal(`/users/${id}`, this.authProvider);
        return mergeHal<User>(resource);
    }

    async getCurrentUser(): Promise<User | null> {
        if (!await this.authProvider.getAuth()) {
            return null;
        }
        try {
            const resource = await getHal('/identity', this.authProvider);
            if (!resource) return null;
            return mergeHal<User>(resource);
        } catch (error) {
            // If 401 or similar, user is not authenticated
            return null;
        }
    }

    /**
     * `POST /users`. Backend errors are thrown as `HalError` (400 with `fieldErrors`, 409 for a
     * taken username, …) so the registration form can map them onto its fields or show the message.
     */
    async createUser(user: UserFormData): Promise<{ user: User; errors?: UserValidationErrors }> {
        const resource = await postHal('/users', user, this.authProvider);
        return { user: mergeHal<User>(resource ?? halfred.parse({})) as User };
    }

    /**
     * `PATCH /users/{id}`. A 400 with field errors comes back as `errors` (keyed by property) so the
     * form can show them; any other failure (400 without fields, 403, 5xx) is thrown as `HalError`.
     */
    async updateUser(id: string, user: UserFormData): Promise<{ user: User; errors?: UserValidationErrors }> {
        try {
            const resource = await patchHal(`/users/${id}`, user, this.authProvider);
            if (!resource) throw new Error("No response from server");
            return { user: mergeHal<User>(resource) };
        } catch (error: unknown) {
            if (error instanceof HalError && error.fieldErrors.length > 0) {
                const errors: UserValidationErrors = {};
                for (const fe of error.fieldErrors) {
                    if (fe.property && fe.property in USER_FIELD_ERRORS) {
                        errors[fe.property as keyof UserValidationErrors] = fe.message;
                    }
                }
                if (Object.keys(errors).length > 0) return { user: halfred.parse({}) as User, errors };
            }
            throw error;
        }
    }

    async changePassword(userId: string, newPassword: string): Promise<{ success: boolean; error?: string }> {
        if (!await this.authProvider.getAuth()) {
            return { success: false, error: "No autenticado" };
        }
        try {
            await patchHal(`/users/${userId}`, { password: newPassword }, this.authProvider);
            return { success: true };
        } catch (error: unknown) {
            if (error instanceof HalError) {
                return { success: false, error: error.message || "Error en la contraseña" };
            }
            return { success: false, error: getErrorMessage(error, "Error desconocido") };
        }
    }

    async getUserInterests(userId: string): Promise<string[]> {
        try {
            const resource = await getHal(`/users/${userId}/interests`, this.authProvider);
            const interests = resource.embeddedArray('interests') || [];
            return interests
                .map((interest: Resource) => (interest.original() as { uri?: string }).uri || interest.link('self')?.href || '')
                .filter(Boolean);
        } catch (error) {
            console.error('Error loading user interests:', error);
            return [];
        }
    }

    async setUserInterests(userId: string, interestUris: string[]): Promise<void> {
        await putUriList(`/users/${userId}/interests`, interestUris, this.authProvider);
    }

    async removeUserInterest(userId: string, interestId: string): Promise<void> {
        await deleteHal(`/users/${userId}/interests/${interestId}`, this.authProvider);
    }
}