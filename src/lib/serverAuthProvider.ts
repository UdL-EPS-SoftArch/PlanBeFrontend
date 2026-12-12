import { cookies } from "next/headers";
import type { AuthProvider } from "@/lib/authProvider";

/** Server Component auth provider: reads MYAPP_AUTH from request cookies via next/headers. */
export const serverAuthProvider: AuthProvider = {
    async getAuth() {
        const cookieStore = await cookies();
        const value = cookieStore.get("MYAPP_AUTH")?.value;
        return value ? decodeURIComponent(value) : null;
    },
};
