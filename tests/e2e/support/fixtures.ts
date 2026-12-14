import { expect } from '@playwright/test';
import { request, type APIRequestContext, type APIResponse, type Page } from 'playwright';

/**
 * Shared helpers for step definitions: backend fixtures created through the API and the
 * Basic Auth cookie the app reads. They contain no steps, so any step file can import them.
 */

export const API_BASE_URL = process.env.E2E_API_BASE_URL ?? 'http://127.0.0.1:8080';
export const WEB_BASE_URL = process.env.E2E_BASE_URL ?? 'http://localhost:3000';
export const PASSWORD = process.env.E2E_PASSWORD ?? 'Azqw4321';

export function unique(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

/** Seeded by PlanBeBackend in every profile (DBInitialization). */
export const SEEDED_USERNAME = process.env.E2E_USERNAME ?? 'demo';
/**
 * Seeded by PlanBeBackend only with the `dev`/`test` profiles. Scenarios that need it are tagged
 * `@admin`; run `npm run test:e2e:no-admin` against a backend without it. The client never grants
 * itself ROLE_ADMIN.
 */
export const ADMIN_USERNAME = process.env.E2E_ADMIN_USERNAME ?? 'admin';
export const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD ?? 'password';

export function basicHeader(username: string, password = PASSWORD): string {
  return `Basic ${Buffer.from(`${username}:${password}`).toString('base64')}`;
}

/** API client authenticated as `username`; dispose it when done. */
export async function authContext(username: string): Promise<APIRequestContext> {
  return request.newContext({
    baseURL: API_BASE_URL,
    extraHTTPHeaders: {
      Authorization: basicHeader(username),
      Accept: 'application/hal+json',
      'Content-Type': 'application/json',
    },
  });
}

export async function asUser<T>(username: string, fn: (api: APIRequestContext) => Promise<T>): Promise<T> {
  const api = await authContext(username);
  try {
    return await fn(api);
  } finally {
    await api.dispose();
  }
}

/** Signs the browser in by setting the same cookie the login page writes. */
export async function signInAs(page: Page, username: string, password = PASSWORD): Promise<void> {
  await page.context().addCookies([{
    name: 'MYAPP_AUTH',
    value: encodeURIComponent(basicHeader(username, password)),
    url: WEB_BASE_URL,
    sameSite: 'Strict',
  }]);
}

/**
 * Registers a fresh user through `POST /users` (anonymous, as the sign-up form does). The username
 * gets a unique suffix so scenarios never depend on the order they run in or on leftover data.
 * Passwords must have 8–256 characters (backend `@Length`).
 */
/** Signs the browser in as the seeded ADMIN (only in `@admin` scenarios). */
export async function signInAsAdmin(page: Page): Promise<void> {
  await signInAs(page, ADMIN_USERNAME, ADMIN_PASSWORD);
}

/** API client authenticated as the seeded ADMIN. */
export async function asAdmin<T>(fn: (api: APIRequestContext) => Promise<T>): Promise<T> {
  const api = await request.newContext({
    baseURL: API_BASE_URL,
    extraHTTPHeaders: {
      Authorization: basicHeader(ADMIN_USERNAME, ADMIN_PASSWORD),
      Accept: 'application/hal+json',
      'Content-Type': 'application/json',
    },
  });
  try {
    return await fn(api);
  } finally {
    await api.dispose();
  }
}

export async function createUser(api: APIRequestContext, prefix: string, password = PASSWORD): Promise<string> {
  if (password.length < 8) throw new Error(`Test passwords need at least 8 characters, got "${password}"`);
  const username = unique(prefix);
  const response = await api.post('/users', {
    data: { username, email: `${username}@sample.app`, password, displayName: username },
  });
  expect(response.status()).toBe(201);
  return username;
}

/** Whether `GET /identity` accepts these credentials. */
export async function canLogin(username: string, password = PASSWORD): Promise<boolean> {
  const api = await request.newContext({
    baseURL: API_BASE_URL,
    extraHTTPHeaders: { Authorization: basicHeader(username, password), Accept: 'application/hal+json' },
  });
  try {
    return (await api.get('/identity')).ok();
  } finally {
    await api.dispose();
  }
}

export async function createdId(response: APIResponse): Promise<string> {
  const text = await response.text();
  if (text) {
    try {
      const body = JSON.parse(text) as { id?: number; uri?: string };
      const fromBody = String(body.id ?? body.uri?.split('/').filter(Boolean).pop() ?? '');
      if (fromBody && fromBody !== 'undefined') return fromBody;
    } catch {
      // Spring Data REST may answer with an empty body and only a Location header.
    }
  }
  const fromHeader = response.headers()['location']?.split('/').filter(Boolean).pop();
  if (!fromHeader) throw new Error('The backend did not return the created resource id');
  return fromHeader;
}

/** Creates an OPEN meetup owned by `owner` and returns its id and title. */
export async function createMeetupAs(
  owner: string,
  options: { capacity?: number; visibility?: 'PUBLIC' | 'PRIVATE' } = {},
): Promise<{ id: string; title: string }> {
  const title = `Quedada E2E ${unique('plan')}`;
  return asUser(owner, async api => {
    const response = await api.post('/meetups', {
      data: {
        title,
        description: 'Quedada creada por las pruebas de participación.',
        capacity: options.capacity ?? 3,
        category: 'SPORTS',
        visibility: options.visibility ?? 'PUBLIC',
        status: 'OPEN',
        startDate: '2027-03-15T10:00:00Z',
        endDate: '2027-03-15T12:00:00Z',
      },
    });
    expect(response.status()).toBe(201);
    return { id: await createdId(response), title };
  });
}

/** `POST /participations` as `username`; returns the status the backend assigned. */
export async function joinAs(username: string, meetupId: string): Promise<string> {
  return asUser(username, async api => {
    const response = await api.post('/participations', { data: { meetup: `/meetups/${meetupId}` } });
    expect(response.status()).toBe(201);
    return ((await response.json()) as { status: string }).status;
  });
}

/** Status of the latest participation of `username` in a meetup, read as that user. */
export async function participationStatusOf(username: string, meetupId: string): Promise<string | undefined> {
  return asUser(username, async api => {
    const response = await api.get(
      `/participations/search/findByParticipantIdAndMeetupId?participantId=${username}&meetupId=${meetupId}`,
    );
    if (response.status() === 404) return undefined;
    expect(response.status()).toBe(200);
    return ((await response.json()) as { status?: string }).status;
  });
}

/** A meetup card of a list, found by its title. */
export function meetupCard(page: Page, title: string) {
  return page.getByTestId('meetup-card').filter({ has: page.getByRole('heading', { level: 3, name: title }) });
}
