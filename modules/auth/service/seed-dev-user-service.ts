import { ensureSeedDevUser } from '../../users/index';
import { getEnv } from '../../../shared/env';
import { normalizePhone } from '../domain/phone';
import { CredentialRepository } from '../repository/credential-repository';
import { createCredential } from './credential-service';

export async function ensureSeedDevAccount(): Promise<{ seeded: boolean; phone: string }> {
  const env = getEnv();
  const password = env.DEV_SEED_PASSWORD.trim();
  if (!password || !env.DEV_SEED_PHONE.trim()) {
    return { seeded: false, phone: '' };
  }
  const phoneRes = normalizePhone(env.DEV_SEED_PHONE);
  if (!phoneRes.ok) {
    return { seeded: false, phone: '' };
  }
  const user = await ensureSeedDevUser(phoneRes.phone, 'حساب المطور', 'طرابلس', 'متجر المطور');
  const credRepo = new CredentialRepository();
  if (await credRepo.findByUserId(user.id)) {
    return { seeded: false, phone: user.phone };
  }
  await createCredential({
    userId: user.id,
    password,
    mustChangePassword: false,
    phoneVerifiedAt: new Date(),
  });
  return { seeded: true, phone: user.phone };
}
