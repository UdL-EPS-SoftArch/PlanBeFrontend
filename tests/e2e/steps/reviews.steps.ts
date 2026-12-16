import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { asUser, authContext, createUser, createdId } from '../support/fixtures.ts';

type World = {
  api: import('playwright').APIRequestContext;
  page: import('playwright').Page;
  meetupId?: string;
  meetupOwner?: string;
  visitorUsername?: string;
};

/**
 * Reviews are only allowed when the meetup is FINISHED and the participation is CONFIRMED.
 * To satisfy both backend constraints, we create the meetup as OPEN, have the visitor join
 * (gets CONFIRMED while open), then finish the meetup as the owner.
 */
async function createOpenMeetup(world: World): Promise<string> {
  if (!world.meetupOwner) world.meetupOwner = await createUser(world.api, 'owner');
  const api = await authContext(world.meetupOwner);
  // The backend rejects meetups in the past, so the dates are always a year ahead; the meetup is
  // then marked FINISHED by the owner (finishMeetup).
  const start = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);
  start.setUTCHours(10, 0, 0, 0);
  const end = new Date(start.getTime() + 2 * 60 * 60 * 1000);
  try {
    const response = await api.post('/meetups', {
      data: {
        title: `Quedada E2E review ${Date.now().toString(36)}`,
        description: 'Quedada para pruebas de valoraciones.',
        capacity: 5,
        category: 'SPORTS',
        visibility: 'PUBLIC',
        status: 'OPEN',
        startDate: start.toISOString(),
        endDate: end.toISOString(),
      },
    });
    expect(response.status()).toBe(201);
    world.meetupId = await createdId(response);
    return world.meetupId;
  } finally {
    await api.dispose();
  }
}

async function finishMeetup(world: World): Promise<void> {
  const api = await authContext(world.meetupOwner!);
  try {
    const res = await api.patch(`/meetups/${world.meetupId}`, { data: { status: 'FINISHED' } });
    expect([200, 204]).toContain(res.status());
  } finally {
    await api.dispose();
  }
}

Given('a finished public meetup created by a test user', async function () {
  const world = this as unknown as World;
  await createOpenMeetup(world);
  await finishMeetup(world);
});

Given('the visitor has a confirmed participation in the meetup', async function () {
  const world = this as unknown as World;
  // Ensure meetup exists and is OPEN so the join is accepted as CONFIRMED, then finish it.
  // If the scenario already created it as finished, recreate as open -> join -> finish.
  // We detect by trying to join; if it fails because it's not open, we follow the safe path.
  await asUser(world.visitorUsername!, async (api) => {
    const res = await api.post('/participations', { data: { meetup: `/meetups/${world.meetupId}` } });
    if (res.status() === 201) {
      const body = await res.json() as { status?: string };
      if (body.status === 'CONFIRMED') return;
      // If waiting, still fine for setup but rating requires CONFIRMED; fail loudly.
      expect(body.status).toBe('CONFIRMED');
      return;
    }
    // Join failed (likely meetup finished) - recreate flow: create open, join, finish.
  });

  // Check if join worked by fetching participation; if not, do safe setup.
  const status = await asUser(world.visitorUsername!, async (api) => {
    const r = await api.get(`/participations/search/findByParticipantIdAndMeetupId?participantId=${world.visitorUsername}&meetupId=${world.meetupId}`);
    if (r.status() !== 200) return undefined;
    return ((await r.json()) as { status?: string }).status;
  });

  if (status !== 'CONFIRMED') {
    // Safe path: reopen-style by creating a fresh OPEN meetup, join, then finish.
    // (Backend may not allow reopening; creating a fresh one is safe.)
    await createOpenMeetup(world);
    await asUser(world.visitorUsername!, async (api) => {
      const res = await api.post('/participations', { data: { meetup: `/meetups/${world.meetupId}` } });
      expect(res.status()).toBe(201);
      const body = await res.json() as { status?: string };
      expect(body.status).toBe('CONFIRMED');
    });
    await finishMeetup(world);
  }
});

Given(/^the visitor has already rated the meetup with (\d+) stars$/, async function (stars: string) {
  const world = this as unknown as World;
  await asUser(world.visitorUsername!, async (api) => {
    const res = await api.post('/reviews', {
      data: { rating: Number(stars), text: 'Valoración previa', meetup: `/meetups/${world.meetupId}` },
    });
    expect(res.status()).toBe(201);
  });
});

Then('I should see the review form', async function () {
  await expect(this.page.getByTestId('review-form')).toBeVisible({ timeout: 15_000 });
});

Then('I should not see the review form', async function () {
  await expect(this.page.getByTestId('review-form')).toHaveCount(0);
});

Then('I should see the review restriction message', async function () {
  await expect(this.page.getByTestId('review-not-allowed')).toBeVisible();
  await expect(this.page.getByText('Solo pueden valorar las personas que participaron con plaza confirmada.')).toBeVisible();
});

Then('I should see the review not finished message', async function () {
  await expect(this.page.getByTestId('review-not-allowed')).toBeVisible();
  await expect(this.page.getByText(/Podrás valorar esta quedada cuando haya finalizado/)).toBeVisible();
});

When(/^I rate the meetup with (\d+) stars and text "([^"]*)"$/, async function (stars: string, text: string) {
  await this.page.getByTestId(`rating-star-${stars}`).click();
  await this.page.getByTestId('review-text').fill(text);
  await this.page.getByTestId('submit-review').click();
});

When(/^I edit my review to (\d+) stars and text "([^"]*)"$/, async function (stars: string, text: string) {
  await this.page.getByTestId('edit-review').click();
  await expect(this.page.getByTestId('review-form')).toBeVisible();
  await this.page.getByTestId(`rating-star-${stars}`).click();
  await this.page.getByTestId('review-text').fill(text);
  await this.page.getByTestId('submit-review').click();
});

Then(/^I should see my review with (\d+) stars$/, async function (stars: string) {
  const myReview = this.page.getByTestId('my-review');
  await expect(myReview).toBeVisible({ timeout: 15_000 });
  // Poll because ReviewForm calls router.refresh() after saving, which can race with the DOM update.
  await expect.poll(async () => {
    const content = await myReview.textContent();
    return content?.includes(`${stars}/5`) ?? false;
  }, { timeout: 15_000, message: `Expected review to show ${stars}/5 stars` }).toBe(true);
});
