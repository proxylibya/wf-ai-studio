import fs from 'node:fs';
import path from 'node:path';
import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it } from 'vitest';
import { POST as signInRoute } from '../../app/api/auth/sign-in/route';
import { POST as uploadCatalogRoute } from '../../app/api/catalogs/upload/route';
import { ensureSeedDevAccount, SESSION_COOKIE_NAMES } from '../../modules/auth/index';
import { getEnv } from '../../shared/env';

function resetAuthStores(): void {
  globalThis.__wafarUsersById?.clear();
  globalThis.__wafarUsersByPhone?.clear();
  globalThis.__wafarCredsByUserId?.clear();
  globalThis.__wafarSessions?.clear();
  globalThis.__wafarCatalogs?.clear();
  globalThis.__wafarProcessingTasks?.clear();
}

describe('developer merchant account seed (DEV_SEED_PHONE / DEV_SEED_PASSWORD)', () => {
  beforeEach(resetAuthStores);

  it('seeds developer merchant account idempotently with configured credentials', async () => {
    const env = getEnv();
    expect(env.DEV_SEED_PHONE).toBe('+218926183185');
    expect(env.DEV_SEED_PASSWORD).toBe('000000000000');

    const first = await ensureSeedDevAccount();
    expect(first).toEqual({ seeded: true, phone: '+218926183185' });

    const second = await ensureSeedDevAccount();
    expect(second).toEqual({ seeded: false, phone: '+218926183185' });
  });

  it('allows immediate sign-in and catalog upload with the developer account', async () => {
    const signInRes = await signInRoute(
      new NextRequest('http://localhost:3000/api/auth/sign-in', {
        method: 'POST',
        headers: { 'x-forwarded-for': '203.0.113.77' },
        body: JSON.stringify({
          phone: '+218926183185',
          password: '000000000000',
          website: '',
          formStartedAt: Date.now() - 3000,
        }),
      }),
    );
    expect(signInRes.status).toBe(200);
    const setCookie = signInRes.headers.get('set-cookie') ?? '';
    expect(setCookie).toContain(`${SESSION_COOKIE_NAMES.merchant}=`);
    const cookiePair = setCookie.split(';')[0] ?? '';

    const signInJson = (await signInRes.json()) as { ok: true; data: { user: { phone: string; role: string } } };
    expect(signInJson.data.user.phone).toBe('+218926183185');
    expect(signInJson.data.user.role).toBe('merchant');

    const bytes = fs.readFileSync(path.join(process.cwd(), 'tests/fixtures/golden/catalog-sample.xlsx'));
    const form = new FormData();
    form.set('file', new File([bytes], 'dev-test.xlsx', { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));

    const uploadRes = await uploadCatalogRoute(
      new NextRequest('http://localhost:3000/api/catalogs/upload', {
        method: 'POST',
        headers: { cookie: cookiePair, origin: 'http://localhost:3000' },
        body: form,
      }),
    );
    expect(uploadRes.status).toBe(200);
  });
});
