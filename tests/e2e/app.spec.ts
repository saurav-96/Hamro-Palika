import { expect, test, type Page } from '@playwright/test';

function attachErrorListeners(page: Page) {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });
  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
  });

  return { consoleErrors, pageErrors };
}

async function assertNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => {
    return document.documentElement.scrollWidth > window.innerWidth;
  });
  expect(overflow).toBe(false);
}

test.describe('Hamro Palika E2E Flow', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('https://demo.supabase.co/**', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(null),
      });
    });
  });

  test('Splash -> Onboarding -> Login -> Register numbered wards -> Language toggle -> Admin Login back nav -> Protected redirects (Mobile 390x844)', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const { consoleErrors, pageErrors } = attachErrorListeners(page);

    // 1. Splash screen -> auto-navigates to /onboarding
    await page.goto('/');
    await expect(page.getByText('Hamro Palika').first()).toBeVisible();
    await assertNoHorizontalOverflow(page);

    await page.waitForURL('**/onboarding', { timeout: 6000 });
    await expect(page).toHaveURL(/\/onboarding$/);
    await expect(page.locator('body')).not.toContainText(/Butwal|बुटवल/i);
    await assertNoHorizontalOverflow(page);

    // 2. Onboarding slides -> click Next/Get Started to reach /login
    const nextBtn = page.locator('footer button').last();
    await nextBtn.click();
    await nextBtn.click();
    await nextBtn.click();
    await page.waitForURL('**/login', { timeout: 5000 });
    await expect(page).toHaveURL(/\/login$/);
    await assertNoHorizontalOverflow(page);

    // 3. Language toggle (NE <-> EN) on LoginPage
    const switcher = page.getByRole('group', { name: 'Language switcher' });
    await switcher.getByRole('button', { name: 'English' }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.getByRole('link', { name: /Create Account/i })).toBeVisible();

    await switcher.getByRole('button', { name: 'नेपाली' }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'ne');

    // 4. Navigate to Register and test numbered-only wards & client-side validation
    await page.goto('/register');
    await expect(page).toHaveURL(/\/register$/);
    await assertNoHorizontalOverflow(page);

    const wardOptionsText = await page.locator('#ward option').allTextContents();
    expect(wardOptionsText).toContain('वडा नं. १');
    expect(wardOptionsText).toContain('वडा नं. २');
    expect(wardOptionsText.join(' ')).not.toMatch(/Kalikanagar|Golpark|Milan|गडीटोल|कालिकानगर/i);

    await page.locator('button[type="submit"]').click();
    await expect(page.getByRole('alert')).toBeVisible();

    // 5. Admin Login route & back navigation to Citizen Login
    await page.goto('/admin/login');
    await expect(page).toHaveURL(/\/admin\/login$/);
    await expect(page.locator('form')).toBeVisible();
    await assertNoHorizontalOverflow(page);

    // Verify top-left Citizen Login back link returns to /login
    await page.getByRole('link', { name: /नागरिक लगइन|Citizen Login/i }).first().click();
    await page.waitForURL('**/login', { timeout: 5000 });
    await expect(page).toHaveURL(/\/login$/);

    // Verify bottom Back to Citizen Login Portal link returns to /login
    await page.goto('/admin/login');
    await page.getByRole('link', { name: /नागरिक लगइन पोर्टलमा फर्कनुहोस्|Back to Citizen Login Portal/i }).click();
    await page.waitForURL('**/login', { timeout: 5000 });
    await expect(page).toHaveURL(/\/login$/);

    // 6. Protected route redirects when unauthenticated
    await page.goto('/home');
    await page.waitForURL('**/login', { timeout: 5000 });
    await expect(page).toHaveURL(/\/login$/);

    await page.goto('/admin/dashboard');
    await page.waitForURL('**/admin/login', { timeout: 5000 });
    await expect(page).toHaveURL(/\/admin\/login$/);

    expect(consoleErrors, `Console errors: ${consoleErrors.join(' | ')}`).toEqual([]);
    expect(pageErrors, `Page errors: ${pageErrors.join(' | ')}`).toEqual([]);
  });

  test('Desktop viewport (1280x800): Branding, Numbered Wards, Admin Back Nav, Protected redirects, zero overflow & errors', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    const { consoleErrors, pageErrors } = attachErrorListeners(page);

    await page.goto('/login');
    await expect(page.locator('form')).toBeVisible();
    await expect(page.getByText('हाम्रो पालिका').first()).toBeVisible();
    await assertNoHorizontalOverflow(page);

    // Toggle NE <-> EN
    const switcher = page.getByRole('group', { name: 'Language switcher' });
    await switcher.getByRole('button', { name: 'English' }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.getByText('Hamro Palika').first()).toBeVisible();

    // Toggle Dark <-> Light theme and confirm persistence across navigation
    const themeBtn = page.locator('button[data-theme-state]').first();
    await expect(page.locator('html')).toHaveClass(/light/);
    await themeBtn.click();
    await expect(page.locator('html')).toHaveClass(/dark/);
    await assertNoHorizontalOverflow(page);

    // Register page in EN & Dark mode -> numbered-only wards
    await page.goto('/register');
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.locator('button[data-theme-state]').first().click();
    await expect(page.locator('html')).toHaveClass(/light/);
    await expect(page.locator('form')).toBeVisible();
    const enWardOptions = await page.locator('#ward option').allTextContents();
    expect(enWardOptions).toContain('Ward No. 1');
    expect(enWardOptions).toContain('Ward No. 2');
    expect(enWardOptions.join(' ')).not.toMatch(/Kalikanagar|Golpark|Milan/i);
    await assertNoHorizontalOverflow(page);

    // Admin login page + back link in EN
    await page.goto('/admin/login');
    await expect(page.locator('form')).toBeVisible();
    await expect(page.getByRole('link', { name: /Citizen Login/i }).first()).toBeVisible();
    await expect(page.getByRole('link', { name: /Back to Citizen Login Portal/i })).toBeVisible();
    await assertNoHorizontalOverflow(page);

    await page.getByRole('link', { name: /Back to Citizen Login Portal/i }).click();
    await page.waitForURL('**/login', { timeout: 5000 });
    await expect(page).toHaveURL(/\/login$/);

    // Protected route redirects
    await page.goto('/home');
    await page.waitForURL('**/login', { timeout: 5000 });
    await expect(page).toHaveURL(/\/login$/);

    await page.goto('/admin/dashboard');
    await page.waitForURL('**/admin/login', { timeout: 5000 });
    await expect(page).toHaveURL(/\/admin\/login$/);

    // Catch-all fallback redirects to /
    await page.goto('/non-existent-route-xyz');
    await expect(page).toHaveURL(/\/(onboarding|login)?$/);

    expect(consoleErrors, `Console errors: ${consoleErrors.join(' | ')}`).toEqual([]);
    expect(pageErrors, `Page errors: ${pageErrors.join(' | ')}`).toEqual([]);
  });
});
