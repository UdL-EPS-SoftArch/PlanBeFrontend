import { When } from '@cucumber/cucumber';
import { type Route } from 'playwright';

/** Forces the polling fallback by preventing the SockJS/STOMP handshake. */
When('the real-time endpoint is blocked', async function () {
  await this.page.route('**/ws/**', (route: Route) => route.abort());
});
