import { test, expect } from '@playwright/test';

const ABOUT_URL = 'https://skabdulahmed8.github.io/SignStudio/about.html';

test('About page is emitted by the production build and exposes its product facts', async ({ page }) => {
  const response = await page.goto('about.html');

  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle('About SignStudio | Product facts, privacy and maintainer');
  await expect(page.getByRole('heading', { name: 'About SignStudio', level: 1 })).toBeVisible();
  await expect(page.getByText(/SignStudio is maintained by/i)).toBeVisible();
  await expect(page.getByRole('table')).toBeVisible();
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', ABOUT_URL);
});

test('sitemap and llms.txt both expose the published About page', async ({ request }) => {
  const [sitemapResponse, llmsResponse] = await Promise.all([
    request.get('sitemap.xml'),
    request.get('llms.txt')
  ]);

  expect(sitemapResponse.status()).toBe(200);
  expect(llmsResponse.status()).toBe(200);

  const [sitemap, llms] = await Promise.all([
    sitemapResponse.text(),
    llmsResponse.text()
  ]);

  expect(sitemap).toContain(ABOUT_URL);
  expect(llms).toContain(ABOUT_URL);
});
