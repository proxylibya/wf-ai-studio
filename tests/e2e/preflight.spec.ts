import { expect, test } from '@playwright/test';

test('playwright preflight harness configuration resolves base URL', () => {
  const baseUrl = test.info().project.use.baseURL;
  expect(baseUrl).toMatch(/^https?:\/\//);
});
