# PlanBe — Frontend

Template for a Next.js (App Router) client consuming the [`spring-template`](https://github.com/UdL-EPS-SoftArch/spring-template) Spring Data REST (HAL+JSON) backend, with shadcn/ui, `react-hook-form`, and Cucumber + Playwright E2E BDD testing.

## Vision

**For** students learning full-stack web engineering with Next.js and Spring Data REST
**who** want to practice modern React Server/Client Components and hypermedia-driven API consumption
**the project** is a frontend template project
**that** provides user registration, Basic authentication, and secured record management integrated with a HAL+JSON backend
**Unlike** other templates, this one is designed for iterative feature building with E2E BDD (Cucumber + Playwright) tests driving the development

## Arrancar PlanBe en local

1. **Backend** ([PlanBeBackend](https://github.com/UdL-EPS-SoftArch/PlanBeBackend)) en `http://127.0.0.1:8080`, con el perfil `dev`:

   ```bash
   # Sin Maven local: con Docker (en macOS, `colima start` antes)
   cd ../PlanBeBackend
   docker build -t planbe-backend .
   docker run -d --name planbe-backend -p 8080:8080 -e SPRING_PROFILES_ACTIVE=dev planbe-backend
   ```

   O todo con Docker Compose desde este repositorio: `docker compose --profile backend up frontend-with-backend`.

2. **Frontend**: crea `.env.local` (no se versiona) y arranca Next.js:

   ```bash
   echo "NEXT_PUBLIC_API_BASE_URL=http://127.0.0.1:8080" > .env.local
   npm ci
   npm run dev        # o, como en CI: npm run build && npm run start
   ```

   Abre [http://localhost:3000](http://localhost:3000).

### Usuarios sembrados por el backend

| Usuario | Contraseña | Perfil del backend | Uso |
|---|---|---|---|
| `demo` | `Azqw4321` | todos | login de ejemplo |
| `admin` | `password` | `dev` y `test` | escenarios `@admin` (moderación, intereses) |

El frontend nunca se asigna `ROLE_ADMIN`: los escenarios de ADMIN dependen de que el backend lo haya sembrado.

### Reiniciar la base de datos

PlanBeBackend usa H2 en memoria: cada arranque empieza de cero con los datos sembrados.

```bash
docker restart planbe-backend          # contenedor suelto
docker compose --profile backend restart backend   # con Compose
```

No hace falta reiniciar entre ejecuciones: cada escenario crea sus propios usuarios y datos con sufijos únicos (`tests/e2e/support/fixtures.ts`), así que no dependen del orden ni de ejecuciones anteriores.

## Pruebas E2E (Cucumber + Playwright)

Con backend (`:8080`) y frontend (`:3000`) en marcha:

```bash
npm run test:e2e            # salida detallada
npm run test:e2e:ci         # salida compacta (la que usa CI)
npm run test:e2e:no-admin   # sin los escenarios @admin, contra un backend sin el ADMIN de desarrollo
```

Variables de entorno (todas opcionales):

| Variable | Por defecto | Para qué |
|---|---|---|
| `E2E_BASE_URL` | `http://localhost:3000` | URL del frontend |
| `E2E_API_BASE_URL` | `http://127.0.0.1:8080` | URL del backend para preparar datos |
| `E2E_USERNAME` / `E2E_PASSWORD` | `demo` / `Azqw4321` | usuario sembrado y contraseña de los usuarios de prueba |
| `E2E_ADMIN_USERNAME` / `E2E_ADMIN_PASSWORD` | `admin` / `password` | ADMIN de los escenarios `@admin` |

Los informes quedan en `playwright-report/results.html` y `playwright-report/results.json`.

### Escribir escenarios

- Usa el `World` de `tests/e2e/support/playwright_world.ts` (`this.page`, `this.api`); no declares `Before`/`After` en los ficheros de pasos.
- Prepara datos con los helpers de `tests/e2e/support/fixtures.ts`: `createUser` (contraseña ≥ 8 caracteres), `signInAs`, `asUser`, `asAdmin`, `createMeetupAs`, `joinAs`…
- En una feature, `When I register the user "organizer" with password "password"` crea un usuario con alias; `the user "organizer" …` lo reutiliza.
- Antes de añadir un paso, busca uno existente (`npx cucumber-js --dry-run` avisa de pasos ambiguos o indefinidos).

### Flujos Must cubiertos

| Flujo | Features |
|---|---|
| Registro y login | `register.feature`, `login.feature`, `fixtures.feature`, `navigation.feature` |
| Perfil (campos, privacidad, intereses) | `profile-basic.feature`, `manage-profile.feature` |
| Quedadas (crear, editar, cancelar) | `meetup-create.feature`, `meetup-edit.feature`, `meetup-detail.feature` |
| Participación (unirse, lista de espera, abandonar) | `participation.feature`, `my-meetups.feature` |
| Invitaciones (invitar, aceptar, rechazar) | `invitations.feature` |
| Accesibilidad y responsive | `accessibility.feature` |
| Errores y estados vacíos | `errors.feature` |

## Accesibilidad

- «Saltar al contenido» es el primer elemento con foco y lleva a `<main id="contenido">`.
- Todos los elementos interactivos tienen foco visible (`:focus-visible` en `globals.css`).
- Diálogos y menú móvil (Radix) atrapan el foco, se cierran con Escape y devuelven el foco al botón que los abrió.
- Los botones de solo icono llevan `aria-label`; los errores de formulario se enlazan al campo con `aria-describedby` y `aria-invalid`.
- Comprobado sin scroll horizontal a 375, 768 y 1280 px en las páginas públicas.
- Limitación conocida: el selector de fecha (`input type="date"`) depende del navegador.

## AI-Assisted Spec-Driven Development (SDD)

This repository serves as a starter template for **AI-Assisted Spec-Driven Development (SDD)** with **Next.js (App Router)**, **Spring Data REST (HAL)**, and **Cucumber + Playwright BDD**.

It is pre-configured with agent skills (`skills/`), repository instructions (`AGENTS.md`, `CONVENTIONS.md`), and Aider configuration (`.aider.conf.yml`) to support both:
1. **Full-Capability AI Agents** (OpenCode, Claude Code, Cursor, GitHub Copilot, Windsurf).
2. **Token-Constrained APIs** (Aider paired with Groq free tier - 8K token limits).

For complete stage-by-stage instructions and command workflows, see **[AI_DEVELOPMENT_GUIDE.md](AI_DEVELOPMENT_GUIDE.md)**.

### SDD Agent Skills (`skills/`)
- **`skills/sdd-feature-designer/SKILL.md`**: Draft concise Cucumber E2E `.feature` specs in `tests/e2e/`.
- **`skills/sdd-cucumber-steps/SKILL.md`**: Implement Cucumber + Playwright step definitions in `tests/e2e/steps/*.steps.ts`.
- **`skills/nextjs-hal-api/SKILL.md`**: Create TypeScript HAL entity types (`src/types/`) and Spring Data REST API service classes (`src/api/`).
- **`skills/nextjs-ui-pages/SKILL.md`**: Create Next.js App Router Server/Client pages and `react-hook-form` + shadcn/ui forms (`src/app/`).
- **`skills/sdd-bdd-verifier/SKILL.md`**: Run `npm run test:e2e:ci` and `npm run build` and diagnose test failures.


