import crypto from 'node:crypto';
import { asc, count, desc, ilike, or } from 'drizzle-orm';
import { getDb } from '../../../db/client';
import { contactMessages } from '../../../db/schema/index';
import type { AdminListQuery } from '../../../shared/contracts/index';

export interface NewContactMessageInput {
  name: string;
  phone: string;
  body: string;
}

export interface ContactMessageRecord extends NewContactMessageInput {
  id: string;
  createdAt: Date;
}

declare global {
  var __wafarContactMessages: Map<string, ContactMessageRecord> | undefined;
}

const memoryMessages = (globalThis.__wafarContactMessages ??= new Map<string, ContactMessageRecord>());

function listMemoryContactMessages(query: AdminListQuery): {
  items: ContactMessageRecord[];
  totalCount: number;
} {
  const q = query.q.trim().toLowerCase();
  const filtered = [...memoryMessages.values()].filter((m) => {
    if (!q) return true;
    return `${m.name} ${m.phone} ${m.body}`.toLowerCase().includes(q);
  });
  const factor = query.dir === 'asc' ? 1 : -1;
  filtered.sort((a, b) => {
    if (query.sort === 'name') return a.name.localeCompare(b.name, 'ar') * factor;
    if (query.sort === 'phone') return a.phone.localeCompare(b.phone) * factor;
    return (a.createdAt.getTime() - b.createdAt.getTime()) * factor;
  });
  const offset = (query.page - 1) * query.pageSize;
  return { items: filtered.slice(offset, offset + query.pageSize), totalCount: filtered.length };
}

export class ContactRepository {
  async create(input: NewContactMessageInput): Promise<ContactMessageRecord> {
    try {
      const db = getDb();
      const inserted = await db.insert(contactMessages).values(input).returning();
      const row = inserted[0];
      if (!row) throw new Error('CONTACT_INSERT_FAILED');
      return row;
    } catch {
      const record: ContactMessageRecord = {
        id: crypto.randomUUID(),
        name: input.name,
        phone: input.phone,
        body: input.body,
        createdAt: new Date(),
      };
      memoryMessages.set(record.id, record);
      return record;
    }
  }

  async listAll(query: AdminListQuery): Promise<{ items: ContactMessageRecord[]; totalCount: number }> {
    try {
      const db = getDb();
      const q = query.q.trim();
      const whereClause = q
        ? or(
            ilike(contactMessages.name, `%${q}%`),
            ilike(contactMessages.phone, `%${q}%`),
            ilike(contactMessages.body, `%${q}%`),
          )
        : undefined;
      const sortCol =
        query.sort === 'name'
          ? contactMessages.name
          : query.sort === 'phone'
            ? contactMessages.phone
            : contactMessages.createdAt;
      const orderExpr = query.dir === 'asc' ? asc(sortCol) : desc(sortCol);
      const [countRows, rows] = await Promise.all([
        db.select({ total: count() }).from(contactMessages).where(whereClause),
        db
          .select()
          .from(contactMessages)
          .where(whereClause)
          .orderBy(orderExpr)
          .limit(query.pageSize)
          .offset((query.page - 1) * query.pageSize),
      ]);
      return { items: rows, totalCount: countRows[0]?.total ?? 0 };
    } catch {
      return listMemoryContactMessages(query);
    }
  }

  async countAll(): Promise<number> {
    try {
      const db = getDb();
      const rows = await db.select({ total: count() }).from(contactMessages);
      return rows[0]?.total ?? 0;
    } catch {
      return memoryMessages.size;
    }
  }
}
