import type { Metadata } from "next";
import { CategoryService } from "@/api/categoryApi";
import { GroupService } from "@/api/groupApi";
import { InterestService } from "@/api/interestApi";
import { PageContainer } from "@/components/common/PageContainer";
import { PageHeader } from "@/components/common/PageHeader";
import { MeetupForm, type MeetupCatalogOption } from "@/components/meetups/MeetupForm";
import { serverAuthProvider } from "@/lib/serverAuthProvider";
import { requireUser } from "@/lib/session";
import { CATEGORY_IDS, categoryLabel } from "@/types/category";
import { groupId } from "@/types/group";
import { userIdOf } from "@/types/user";

export const metadata: Metadata = { title: "Crear quedada" };

function fallbackCategories(): MeetupCatalogOption[] {
    return CATEGORY_IDS.map(id => ({ id, label: categoryLabel(id) ?? id }));
}

export default async function NewMeetupPage() {
    const user = await requireUser("/meetups/new");
    const auth = serverAuthProvider;

    // The backend catalog endpoint is optional; the seeded ids keep the form usable if it fails.
    let categories: Awaited<ReturnType<CategoryService["getCategories"]>> = [];
    try {
        categories = await new CategoryService(auth).getCategories();
    } catch (error) {
        console.error("Error cargando categorías del backend:", error);
    }
    const [interests, groups] = await Promise.all([
        new InterestService(auth).getInterestOptions().catch(() => []),
        new GroupService(auth).findByOwnedBy(userIdOf(user)).catch(() => []),
    ]);

    const categoryOptions: MeetupCatalogOption[] = categories.length > 0
        ? categories.map(category => ({ id: category.id, label: categoryLabel(category.id) ?? category.id }))
        : fallbackCategories();

    const groupOptions: MeetupCatalogOption[] = groups.map(group => ({ id: String(groupId(group)), label: group.name }));

    return (
        <PageContainer width="default">
            <PageHeader
                title="Crear quedada"
                description="Organiza un plan, elige cuándo y dónde se celebra y decide quién puede apuntarse."
            />
            <MeetupForm
                categories={categoryOptions}
                interests={interests}
                groups={groupOptions}
                organizerUri={`/users/${userIdOf(user)}`}
            />
        </PageContainer>
    );
}
