import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { request, type APIRequestContext } from 'playwright';

const API_BASE_URL = process.env.E2E_API_BASE_URL ?? 'http://127.0.0.1:8080';
const PASSWORD = process.env.E2E_PASSWORD ?? 'Azqw4321';

const RESTRICTIONS = { minAge: 25, maxAge: 35, targetGender: 'FEMALE' as const };
const UPDATED = { minAge: 30, maxAge: 40, targetGender: 'MALE' as const };
const TOO_YOUNG_AGE = 20;
const DIFFERENT_GENDER_AGE = 31;

function unique(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

function basicHeader(username: string): string {
  return `Basic ${Buffer.from(`${username}:${PASSWORD}`).toString('base64')}`;
}

async function authContext(username: string): Promise<APIRequestContext> {
  return request.newContext({
    baseURL: API_BASE_URL,
    extraHTTPHeaders: {
      Authorization: basicHeader(username),
      Accept: 'application/hal+json',
      'Content-Type': 'application/json',
    },
  });
}

async function createdId(response: Awaited<ReturnType<APIRequestContext['post']>>): Promise<string> {
  const text = await response.text();
  if (text) {
    try {
      const body = JSON.parse(text) as { id?: number; uri?: string };
      const fromBody = String(body.id ?? body.uri?.split('/').filter(Boolean).pop() ?? '');
      if (fromBody && fromBody !== 'undefined') return fromBody;
    } catch {
      // Fall back to the Location header.
    }
  }
  const location = response.headers()['location'];
  const fromHeader = location?.split('/').filter(Boolean).pop();
  if (!fromHeader) throw new Error('The backend did not return the created meetup id');
  return fromHeader;
}

/** January 1st keeps the backend's `Period.between` age equal to the requested number. */
function birthDateForAge(years: number): string {
  return `${new Date().getFullYear() - years}-01-01`;
}

async function createUserWithProfile(
  api: APIRequestContext,
  prefix: string,
  gender: 'MALE' | 'FEMALE',
  age: number,
): Promise<string> {
  const username = unique(prefix);
  const response = await api.post('/users', {
    data: {
      username,
      email: `${username}@sample.app`,
      password: PASSWORD,
      displayName: username,
      birthDate: birthDateForAge(age),
      gender,
    },
  });
  expect(response.status()).toBe(201);
  return username;
}

Given('a restricted meetup created by the organiser', async function () {
  const api = await authContext(this.meetupOwner!);
  try {
    this.meetupTitle = `Quedada restringida E2E ${unique('restr')}`;
    this.meetupDescription = 'Quedada con requisitos de edad y género.';
    const response = await api.post('/meetups', {
      data: {
        title: this.meetupTitle,
        description: this.meetupDescription,
        capacity: 3,
        category: 'SPORTS',
        visibility: 'PUBLIC',
        status: 'OPEN',
        startDate: '2027-01-15T10:00:00Z',
        endDate: '2027-01-15T12:00:00Z',
        minAge: RESTRICTIONS.minAge,
        maxAge: RESTRICTIONS.maxAge,
        targetGender: RESTRICTIONS.targetGender,
      },
    });
    expect(response.status()).toBe(201);
    this.meetupId = await createdId(response);
  } finally {
    await api.dispose();
  }
});

Given('a visitor who is too young', async function () {
  this.visitorUsername = await createUserWithProfile(this.api, 'young', 'FEMALE', TOO_YOUNG_AGE);
});

Given('a visitor of a different gender', async function () {
  this.visitorUsername = await createUserWithProfile(this.api, 'othergender', 'MALE', DIFFERENT_GENDER_AGE);
});

When('I fill the meetup restrictions', async function () {
  await this.page.fill('#minAge', String(RESTRICTIONS.minAge));
  await this.page.fill('#maxAge', String(RESTRICTIONS.maxAge));
  await this.page.selectOption('#targetGender', RESTRICTIONS.targetGender);
});

When('I fill an invalid age range', async function () {
  await this.page.fill('#minAge', '40');
  await this.page.fill('#maxAge', '30');
});

When('I change the meetup restrictions', async function () {
  await this.page.fill('#minAge', String(UPDATED.minAge));
  await this.page.fill('#maxAge', String(UPDATED.maxAge));
  await this.page.selectOption('#targetGender', UPDATED.targetGender);
});

Then('I should see the configured restrictions in the detail', async function () {
  const restrictions = this.page.getByTestId('meetup-restrictions');
  await expect(restrictions).toContainText(`Edad: entre ${RESTRICTIONS.minAge} y ${RESTRICTIONS.maxAge} años.`);
  await expect(restrictions).toContainText('Género: solo mujeres.');
});

Then('I should see the updated restrictions in the detail', async function () {
  const restrictions = this.page.getByTestId('meetup-restrictions');
  await expect(restrictions).toContainText(`Edad: entre ${UPDATED.minAge} y ${UPDATED.maxAge} años.`);
  await expect(restrictions).toContainText('Género: solo hombres.');
});

Then('I should see the age range validation error', async function () {
  await expect(this.page.getByText('La edad mínima no puede ser mayor que la máxima.')).toBeVisible();
  await expect(this.page).toHaveURL(/\/meetups\/new$/);
});

Then('I should see the age eligibility warning', async function () {
  const warning = this.page.getByTestId('join-eligibility');
  await expect(warning).toBeVisible();
  await expect(warning).toContainText(`Tienes ${TOO_YOUNG_AGE} años`);
  await expect(warning).toContainText(`al menos ${RESTRICTIONS.minAge} años`);
});

Then('I should see the gender eligibility warning', async function () {
  const warning = this.page.getByTestId('join-eligibility');
  await expect(warning).toBeVisible();
  await expect(warning).toContainText('Tu género no coincide');
  await expect(warning).toContainText('solo para mujeres');
});

Then('I should see the backend age restriction error', async function () {
  await expect(this.page.getByTestId('meetup-action-error')).toHaveText('No cumples los requisitos de edad de la quedada.', { timeout: 15_000 });
});

Then('I should see the backend gender restriction error', async function () {
  await expect(this.page.getByTestId('meetup-action-error')).toHaveText('No cumples los requisitos de género de la quedada.', { timeout: 15_000 });
});

Then('the visitor should not have joined', async function () {
  await expect(this.page.getByTestId('leave-meetup')).toHaveCount(0);
  await expect(this.page.getByTestId('meetup-occupancy')).toContainText('0 / 3');
});
