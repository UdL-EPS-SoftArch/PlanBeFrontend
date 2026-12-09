import { randomBytes } from 'node:crypto';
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
  return `${prefix}_${Date.now().toString(36)}${randomBytes(4).toString('hex')}`;
}

export function basicHeader(username: string): string {
  return `Basic ${Buffer.from(`${username}:${PASSWORD}`).toString('base64')}`;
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
export async function signInAs(page: Page, username: string): Promise<void> {
  await page.context().addCookies([{
    name: 'MYAPP_AUTH',
    value: encodeURIComponent(basicHeader(username)),
    url: WEB_BASE_URL,
    sameSite: 'Strict',
  }]);
}

export async function createUser(api: APIRequestContext, prefix: string): Promise<string> {
  const username = unique(prefix);
  const response = await api.post('/users', {
    data: { username, email: `${username}@sample.app`, password: PASSWORD, displayName: username },
  });
  expect(response.status()).toBe(201);
  return username;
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
