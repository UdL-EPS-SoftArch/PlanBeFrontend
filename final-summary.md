# Resumen de cambios — Issue RF-5.1 / RF-5.2 (Grupos y membresías)

## Archivos creados

### `src/api/groupApi.ts`
`GroupService` con todas las operaciones HAL:
- `getGroups()` — `GET /groups`
- `getGroupsPage(page, size)` — listado paginado
- `getAllGroups(maxPages)` — lista completa siguiendo enlaces HAL `next`
- `getGroupById(id)` — `GET /groups/{id}`
- `createGroup(group)` — `POST /groups`
- `updateGroup(id, changes)` — `PATCH /groups/{id}` (lee de nuevo si 204)
- `deleteGroup(id)` — `DELETE /groups/{id}`
- `findByOwnedBy(user)` — `GET /groups/search/findByOwnedBy?user=...`
- `findByName(name)` — `GET /groups/search/findByName?name=...`

### `src/api/membershipApi.ts`
`MembershipService` con todas las operaciones HAL:
- `getMemberships()` — `GET /memberships`
- `getMembershipsPage(page, size)` — listado paginado
- `getAllMemberships(maxPages)` — lista completa
- `getMembershipById(id)` — `GET /memberships/{id}`
- `createMembership(membership)` — `POST /memberships`
- `updateMembership(id, changes)` — `PATCH /memberships/{id}`
- `deleteMembership(id)` — `DELETE /memberships/{id}`
- `findByGroupId(group)` — `GET /memberships/search/findByGroupId?group=...`
- `findByMember(member)` — `GET /memberships/search/findByMember?member=...`
- `findByGroupAndMember(group, member)` — `GET /memberships/search/findByGroupAndMember?group=...&member=...`
- `getActiveMembershipsByGroup(group)`, `getPendingMembershipsByGroup(group)` — helpers de filtrado
- `hasRoleInGroup(member, group, requiredRole)` — comprueba jerarquía de roles

### `tests/e2e/groups.feature` + `tests/e2e/steps/groups.steps.ts`
Scenarios Cucumber: crear grupo, ver mis grupos, editar grupo, eliminar grupo, buscar por propietario, buscar por nombre.

### `tests/e2e/memberships.feature` + `tests/e2e/steps/memberships.steps.ts`
Scenarios Cucumber: solicitar unirse, aprobar solicitud, rechazar solicitud, eliminar miembro, abandonar grupo.

## Archivos modificados

### `src/types/membership.ts`
Añadido `joinedAt?: string` a `MembershipEntity` (instante de unión).

## Verificación

- `npx tsc --noEmit` → **OK** (sin errores)
- `npm run build` → **OK** (build de producción exitoso)
- Backend verificado con `curl`: `POST /groups`, `GET /groups/search/findByOwnedBy?user=...`, `GET /groups/search/findByName?name=...` devuelven respuestas HAL correctas (201 / 200).
- Los tipos `Group` (con `name`, `description`, `visibility`, `avatarUrl`, `ownedBy`, `created`, `modified`) y `Membership`/`GroupRole`/`MembershipStatus` ya existían y se mantienen.

## Próximos pasos para que los E2E pasen en verde

Los tests E2E (`npm run test:e2e:ci`) requieren que el backend corra en `:8080` y el frontend en `:3000`. Las páginas UI de grupos (`/groups`, `/groups/[id]`, `/groups/new`, `/me/groups`) aún están como `ComingSoon` en `src/app/groups/` — necesitan ser implementadas con `react-hook-form` + shadcn/ui siguiendo el patrón de las páginas existentes (ej. `meetup-create`).

## Memoria actualizada

- `MEMORY.md` — añadida entrada `[group-membership-api-implemented]`
- `memory/group-membership-api-implemented.md` — nuevo archivo con detalles de la implementación