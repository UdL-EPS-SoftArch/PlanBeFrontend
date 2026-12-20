import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CategoryService } from "@/api/categoryApi";
import { GroupService } from "@/api/groupApi";
import { InterestService } from "@/api/interestApi";
import { MeetupDetailService } from "@/api/meetupDetailApi";
import { ErrorState } from "@/components/common/ErrorState";
import { PageContainer } from "@/components/common/PageContainer";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { MeetupForm, type MeetupCatalogOption, type MeetupFormValues } from "@/components/meetups/MeetupForm";
import { serverAuthProvider } from "@/lib/serverAuthProvider";
import { getErrorMessage, HalError } from "@/lib/errors";
import { requireUser } from "@/lib/session";
import { toDateTimeLocal } from "@/lib/validation";
import { CATEGORY_IDS, categoryLabel } from "@/types/category";
import { groupId } from "@/types/group";
import { catalogId } from "@/types/meetup";
import type { MeetupDetailData } from "@/types/meetupDetail";
import { userIdOf, type UserEntity } from "@/types/user";

export const metadata: Metadata = { title: "Editar quedada" };

type EditState =
    | { kind: "data"; data: MeetupDetailData }
    | { kind: "forbidden" }
    | { kind: "missing" }
    | { kind: "error"; message: string };

async function loadDetail(id: string, user: UserEntity): Promise<EditState> {
    try {
        const data = await new MeetupDetailService(serverAuthProvider).load(id, user);
        return { kind: "data", data };
    } catch (error) {
        // `notFound()` must be called outside this catch, so only map statuses here.
        if (error instanceof HalError) {
            if (error.status === 403) return { kind: "forbidden" };
            if (error.status === 404) return { kind: "missing" };
        }
        return { kind: "error", message: getErrorMessage(error) };
    }
}

function fallbackCategories(): MeetupCatalogOption[] {
    return CATEGORY_IDS.map(id => ({ id, label: categoryLabel(id) ?? id }));
}

function formValues(data: MeetupDetailData): Partial<MeetupFormValues> {
    const meetup = data.meetup;
    return {
        title: meetup.title ?? "",
        description: meetup.description ?? "",
        category: catalogId(meetup.category) ?? "",
        startDate: toDateTimeLocal(meetup.startDate),
        endDate: toDateTimeLocal(meetup.endDate),
        capacity: meetup.capacity ?? 1,
        visibility: meetup.visibility ?? "PUBLIC",
        status: catalogId(meetup.status) ?? "OPEN",
        group: meetup.group !== undefined ? String(meetup.group) : "",
        locationName: meetup.location?.name ?? "",
        locationAddress: meetup.location?.address ?? "",
        locationCity: meetup.location?.city ?? "",
        latitude: meetup.location?.latitude?.toString() ?? "",
        longitude: meetup.location?.longitude?.toString() ?? "",
        minAge: meetup.minAge?.toString() ?? "",
        maxAge: meetup.maxAge?.toString() ?? "",
        targetGender: meetup.targetGender ?? "",
        price: meetup.price?.toString() ?? "",
        recurrence: meetup.recurrence ?? "NONE",
        recurrenceEnd: meetup.recurrenceEnd ?? "",
        tags: data.tags.map(tag => tag.ref),
    };
}

/** Organizer as stored in the backend: PATCH rejects a body that tries to change it. */
function organizerUri(data: MeetupDetailData, currentUsername: string): string {
    const username = data.organizer?.username
        ?? String(data.meetup.organizer ?? "").split("/").filter(Boolean).pop();
    return `/users/${username || currentUsername}`;
}

function Denied({ message }: { message: string }) {
    return (
        <PageContainer width="narrow" className="py-20">
            <ErrorState
                title="No puedes editar esta quedada"
                message={message}
                action={<Button asChild variant="outline"><Link href="/meetups">Volver a quedadas</Link></Button>}
            />
        </PageContainer>
    );
}

export default async function EditMeetupPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    if (!/^\d+$/.test(id)) notFound();

    const user = await requireUser(`/meetups/${id}/edit`);
    const state = await loadDetail(id, user);

    if (state.kind === "missing") notFound();

    if (state.kind === "forbidden") {
        return <Denied message="No tienes acceso a esta quedada. Si crees que es un error, pide una invitación a la persona organizadora." />;
    }

    if (state.kind === "error") {
        return (
            <PageContainer width="narrow" className="py-20">
                <ErrorState
                    title="No hemos podido cargar la quedada"
                    message={state.message}
                    action={<Button asChild variant="outline"><Link href="/meetups">Volver a quedadas</Link></Button>}
                />
            </PageContainer>
        );
    }

    if (!state.data.permissions.canEdit) {
        return <Denied message="Solo la persona organizadora, un administrador del grupo o un ADMIN pueden editarla." />;
    }

    const auth = serverAuthProvider;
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

    // Ensure the current group (if any) is selectable even if it is not owned/administered by the viewer.
    const currentGroupId = String(state.data.meetup.group ?? "");
    if (state.data.meetup.group && !groupOptions.some(g => g.id === currentGroupId)) {
        const currentGroup = state.data.group ?? undefined;
        if (currentGroup?.name) {
            groupOptions.push({ id: currentGroupId, label: currentGroup.name });
        }
    }

    return (
        <PageContainer width="default">
            <PageHeader
                title="Editar quedada"
                description={`Actualiza los datos de «${state.data.meetup.title}». Los cambios se guardan en la quedada original.`}
            />
            <MeetupForm
                mode="edit"
                editingId={id}
                initial={formValues(state.data)}
                organizerUri={organizerUri(state.data, user.username)}
                categories={categoryOptions}
                interests={interests}
                groups={groupOptions}
                submitLabel="Guardar cambios"
            />
        </PageContainer>
    );
}
