import { expect, test } from '@playwright/test';

test.describe('S07 smoke: bare routes, theme switcher, and public guest boundaries', () => {
  test('renders privacy, terms, faq accordion, and 404 in BareLayout with theme toggle', async ({ page }) => {
    await page.goto('/privacy');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
    await expect(page.getByRole('heading', { name: 'سياسة الخصوصية' })).toBeVisible();
    await expect(page.getByText('90 يوما')).toBeVisible();

    await page.getByRole('button', { name: 'تفعيل الوضع الداكن' }).click();
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.reload();
    await expect(page.locator('html')).toHaveClass(/dark/);

    await page.goto('/terms');
    await expect(page.getByRole('heading', { name: 'شروط الاستخدام' })).toBeVisible();

    await page.goto('/faq');
    await expect(page.getByRole('heading', { name: 'الأسئلة الشائعة' })).toBeVisible();
    const qBtn = page.getByRole('button', { name: 'هل سلة المشتريات شراء؟' });
    await qBtn.click();
    await expect(qBtn).toHaveAttribute('aria-expanded', 'true');

    await page.goto('/non-existent-wafar-route');
    await expect(page.getByRole('heading', { name: 'الصفحة غير موجودة' })).toBeVisible();
  });

  test('guest home, search, catalogs, and isolated admin sign-in work cleanly', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1, name: 'منصة وفر' })).toBeVisible();
    await page.goto('/catalogs');
    await expect(page.getByRole('heading', { level: 1, name: 'الكتالوج' })).toBeVisible();
    await page.goto('/search');
    await expect(page.getByText('نسخة الزائر')).toBeVisible();
    await page.goto('/admin/sign-in');
    await expect(page.getByRole('heading', { name: 'دخول الإدارة' })).toBeVisible();
  });
});
