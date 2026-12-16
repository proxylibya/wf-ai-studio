import { ensureSeedAdminUser } from '../../users/index';
import { getEnv } from '../../../shared/env';
import { CredentialRepository } from '../repository/credential-repository';
import { createCredential } from './credential-service';

export async function ensureSeedAdminAccount(): Promise<{ seeded: boolean; phone: string }> {
  const env = getEnv();
  const user = await ensureSeedAdminUser(env.ADMIN_SEED_PHONE, 'مدير المنصة', 'طرابلس');
  const credRepo = new CredentialRepository();
  const existingCred = await credRepo.findByUserId(user.id);
  if (existingCred) {
    return { seeded: false, phone: user.phone };
  }
  await createCredential({
    userId: user.id,
    password: env.ADMIN_SEED_PASSWORD,
    mustChangePassword: true,
    phoneVerifiedAt: new Date(),
  });
  return { seeded: true, phone: user.phone };
}
