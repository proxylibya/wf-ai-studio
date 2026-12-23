import { getTableColumns } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import {
  auditLogs,
  bookmarks,
  catalogs,
  contactMessages,
  credentials,
  otpCodes,
  parts,
  platformSettings,
  processingTasks,
  searchStats,
  sessions,
  suppliers,
  users,
} from '../../db/schema/index';

function colKeys(table: Parameters<typeof getTableColumns>[0]): string[] {
  return Object.keys(getTableColumns(table)).sort();
}

const EXPECTED = {
  users: [
    'activeQuotaOverride',
    'city',
    'createdAt',
    'deletedAt',
    'fullName',
    'id',
    'monthlyQuotaOverride',
    'phone',
    'role',
    'shopName',
    'status',
    'updatedAt',
  ],
  credentials: [
    'createdAt',
    'failedAttempts',
    'id',
    'lockedUntil',
    'mustChangePassword',
    'passwordHash',
    'phoneVerifiedAt',
    'updatedAt',
    'userId',
  ],
  sessions: ['createdAt', 'expiresAt', 'id', 'revokedAt', 'scope', 'userId'],
  otpCodes: [
    'attempts',
    'codeHash',
    'consumedAt',
    'createdAt',
    'expiresAt',
    'id',
    'lastSentAt',
    'phone',
    'purpose',
    'updatedAt',
    'userId',
  ],
  suppliers: ['createdAt', 'headerFingerprints', 'id', 'mergedIntoId', 'name', 'phones', 'updatedAt'],
  catalogs: [
    'createdAt',
    'deletedAt',
    'fileHash',
    'fileSizeBytes',
    'fileType',
    'firstPageMetadataIncomplete',
    'headerFingerprint',
    'headerPhones',
    'id',
    'issuedAt',
    'issuedAtSource',
    'originalFilename',
    'processingError',
    'status',
    'storedBytes',
    'supplierId',
    'supplierSource',
    'supplierWarning',
    'updatedAt',
    'uploadedAt',
    'userId',
  ],
  processingTasks: ['catalogId', 'createdAt', 'id', 'status', 'updatedAt'],
  parts: [
    'carModel',
    'catalogId',
    'createdAt',
    'family',
    'familyPage',
    'id',
    'itemName',
    'itemNumber',
    'originalNumber',
    'pricePrimary',
    'priceSecondaryAmount',
    'priceSecondaryLabel',
    'rowNumber',
    'supplierId',
    'type',
    'updatedAt',
  ],
  searchStats: ['count', 'createdAt', 'day', 'id', 'updatedAt'],
  bookmarks: ['createdAt', 'id', 'partId', 'userId'],
  contactMessages: ['body', 'createdAt', 'id', 'name', 'phone'],
  auditLogs: ['action', 'actorId', 'createdAt', 'detail', 'id', 'targetId', 'targetType'],
  platformSettings: ['createdAt', 'id', 'key', 'updatedAt', 'value'],
} as const;

describe('Drizzle schema exact parity with 03-entities.md', () => {
  it('matches all 13 entities and their exact column sets', () => {
    expect(colKeys(users)).toEqual(EXPECTED.users);
    expect(colKeys(credentials)).toEqual(EXPECTED.credentials);
    expect(colKeys(sessions)).toEqual(EXPECTED.sessions);
    expect(colKeys(otpCodes)).toEqual(EXPECTED.otpCodes);
    expect(colKeys(suppliers)).toEqual(EXPECTED.suppliers);
    expect(colKeys(catalogs)).toEqual(EXPECTED.catalogs);
    expect(colKeys(processingTasks)).toEqual(EXPECTED.processingTasks);
    expect(colKeys(parts)).toEqual(EXPECTED.parts);
    expect(colKeys(searchStats)).toEqual(EXPECTED.searchStats);
    expect(colKeys(bookmarks)).toEqual(EXPECTED.bookmarks);
    expect(colKeys(contactMessages)).toEqual(EXPECTED.contactMessages);
    expect(colKeys(auditLogs)).toEqual(EXPECTED.auditLogs);
    expect(colKeys(platformSettings)).toEqual(EXPECTED.platformSettings);
  });
});
