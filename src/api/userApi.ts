import { getHal, mergeHal, mergeHalArray, postHal, patchHal, withQuery } from "./halClient";
import type { AuthProvider } from "@/lib/authProvider";
import { HalError } from "@/lib/errors";
import { User, UserValidationErrors, FieldError, UserFormData } from "@/types/user";
import halfred, { Resource } from "halfred";

async function putHal(url: string, body: string, authProvider: AuthProvider, contentType: string = 'application/json'): Promise<Resource | null> {
    const auth = await authProvider.getAuth();
    if (!auth) throw new Error('Not authenticated');

    const response = await fetch(url, {
        method: 'PUT',
        headers: {
            'Authorization': auth,
            'Content-Type': contentType,
            'Accept': 'application/hal+json',
        },
        body,
    });

    if (!response.ok) {
        const text = await response.text();
        throw new Error(`HTTP ${response.status}: ${text}`);
    }

    const text = await response.text();
    return text ? halfred.parse(JSON.parse(text)) : null;
}

async function deleteHal(url: string, authProvider: AuthProvider): Promise<void> {
    const auth = await authProvider.getAuth();
    if (!auth) throw new Error('Not authenticated');

    const response = await fetch(url, {
        method: 'DELETE',
        headers: {
            'Authorization': auth,
            'Accept': 'application/hal+json',
        },
    });

    if (!response.ok) {
        const text = await response.text();
        throw new Error(`HTTP ${response.status}: ${text}`);
    }
    // 204 is success for DELETE, no body expected
}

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

    async createUser(user: UserFormData): Promise<{ user: User; errors?: UserValidationErrors }> {
        try {
            const resource = await postHal('/users', user, this.authProvider);
            const merged = mergeHal<User>(resource ?? halfred.parse({})) as User;

            // Extract validation errors from response body if any
            const errors: UserValidationErrors = {};
            if ('fieldErrors' in resource && resource.fieldErrors) {
                const fieldErrors: FieldError[] = (resource as any).fieldErrors || [];
                for (const fe of fieldErrors) {
                    if (fe.property === 'email') errors.email = fe.message;
                    if (fe.property === 'displayName') errors.displayName = fe.message;
                    if (fe.property === 'bio') errors.bio = fe.message;
                    if (fe.property === 'city') errors.city = fe.message;
                    if (fe.property === 'birthDate') errors.birthDate = fe.message;
                    if (fe.property === 'age') errors.age = fe.message;
                    if (fe.property === 'gender') errors.gender = fe.message;
                    if (fe.property === 'interests') errors.interests = fe.message as string;
                }
            }

            return { user: merged, errors };
        } catch (error: any) {
            if (error instanceof HalError) {
                const errors: UserValidationErrors = {};
                for (const fe of error.fieldErrors) {
                    if (fe.property === 'email') errors.email = fe.message;
                    if (fe.property === 'displayName') errors.displayName = fe.message;
                    if (fe.property === 'bio') errors.bio = fe.message;
                    if (fe.property === 'city') errors.city = fe.message;
                    if (fe.property === 'birthDate') errors.birthDate = fe.message;
                    if (fe.property === 'age') errors.age = fe.message;
                    if (fe.property === 'gender') errors.gender = fe.message;
                    if (fe.property === 'interests') errors.interests = fe.message as string;
                }
                return { user: halfred.parse({}) as User, errors };
            }
            throw error;
        }
    }

    async updateUser(id: string, user: UserFormData): Promise<{ user: User; errors?: UserValidationErrors }> {
        try {
            // Strip empty-string / undefined fields so optional backend validation (@NotBlank) passes.
            const cleanUser: Record<string, unknown> = {};
            for (const [key, value] of Object.entries(user)) {
                if (value !== '' && value !== undefined && value !== null) {
                    cleanUser[key] = value;
                }
            }
            const resource = await patchHal(`/users/${id}`, cleanUser, this.authProvider);
            let merged: User;
            if (!resource) {
                // Backend returned 204 No Content: re-fetch the updated user.
                try {
                    merged = await this.getUserById(id);
                } catch {
                    // If we can't read it back, the update still succeeded (204). Build a minimal user.
                    merged = halfred.parse({}) as User;
                }
            } else {
                merged = mergeHal<User>(resource);
            }

            // Extract validation errors from response body if any
            const errors: UserValidationErrors = {};
            if (resource && 'fieldErrors' in resource && resource.fieldErrors) {
                const fieldErrors: FieldError[] = (resource as any).fieldErrors || [];
                for (const fe of fieldErrors) {
                    if (fe.property === 'email') errors.email = fe.message;
                    if (fe.property === 'displayName') errors.displayName = fe.message;
                    if (fe.property === 'bio') errors.bio = fe.message;
                    if (fe.property === 'city') errors.city = fe.message;
                    if (fe.property === 'birthDate') errors.birthDate = fe.message;
                    if (fe.property === 'age') errors.age = fe.message;
                    if (fe.property === 'gender') errors.gender = fe.message;
                    if (fe.property === 'interests') errors.interests = fe.message as string;
                }
            }

            return { user: merged, errors };
        } catch (error: any) {
            if (error instanceof HalError) {
                const errors: UserValidationErrors = {};
                for (const fe of error.fieldErrors) {
                    if (fe.property === 'email') errors.email = fe.message;
                    if (fe.property === 'displayName') errors.displayName = fe.message;
                    if (fe.property === 'bio') errors.bio = fe.message;
                    if (fe.property === 'city') errors.city = fe.message;
                    if (fe.property === 'birthDate') errors.birthDate = fe.message;
                    if (fe.property === 'age') errors.age = fe.message;
                    if (fe.property === 'gender') errors.gender = fe.message;
                    if (fe.property === 'interests') errors.interests = fe.message as string;
                }
                return { user: halfred.parse({}) as User, errors };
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
        } catch (error: any) {
            if (error instanceof HalError) {
                return { success: false, error: error.message || "Error en la contraseña" };
            }
            return { success: false, error: error.message || "Error desconocido" };
        }
    }

    async getUserInterests(userId: string): Promise<string[]> {
        try {
            const resource = await getHal(`/users/${userId}/interests`, this.authProvider);
            const interests = resource.embeddedArray('interests') || [];
            return interests.map((interest: any) => interest.uri || interest.link('self')?.href || '').filter(Boolean);
        } catch (error) {
            console.error('Error loading user interests:', error);
            return [];
        }
    }

    async setUserInterests(userId: string, interestUris: string[]): Promise<void> {
        const textUriList = interestUris.join('\n');
        await putHal(`/users/${userId}/interests`, textUriList, this.authProvider, 'text/uri-list');
    }

    async removeUserInterest(userId: string, interestId: string): Promise<void> {
        await deleteHal(`/users/${userId}/interests/${interestId}`, this.authProvider);
    }
}