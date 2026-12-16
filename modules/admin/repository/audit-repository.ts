import crypto from 'node:crypto';
import { getDb } from '../../../db/client';
import { auditLogs } from '../../../db/schema/index';
import type { AdminListQuery, AuditLogDetailDto } from '../../../shared/contracts/index';

export interface AuditLogRecord {
  id: string;
  actorId: string | null;
  action: string;
  targetType: string;
  targetId: string;
  detail: AuditLogDetailDto | null;
  createdAt: Date;
}

export interface CreateAuditLogInput {
  actorId: string | null;
  action: string;
  targetType: string;
  targetId: string;
  detail?: AuditLogDetailDto | null | undefined;
}

declare global {
  var __wafarAuditLogs: AuditLogRecord[] | undefined;
}

const memoryAuditLogs = (globalThis.__wafarAuditLogs ??= []);

function normalizeDetail(raw: unknown): AuditLogDetailDto | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.summary !== 'string') return null;
  return {
    summary: obj.summary,
    ...(obj.before && typeof obj.before === 'object' ? { before: obj.before as Record<string, unknown> } : {}),
    ...(obj.after && typeof obj.after === 'object' ? { after: obj.after as Record<string, unknown> } : {}),
    ...(typeof obj.note === 'string' ? { note: obj.note } : {}),
  };
}

export class AuditLogRepository {
  async append(input: CreateAuditLogInput): Promise<AuditLogRecord> {
    const detail = input.detail ?? null;
    try {
      const db = getDb();
      const rows = await db
        .insert(auditLogs)
        .values({
          actorId: input.actorId,
          action: input.action,
          targetType: input.targetType,
          targetId: input.targetId,
          detail,
        })
        .returning();
      const row = rows[0];
      if (!row) throw new Error('Failed to append audit log');
      return { ...row, detail: normalizeDetail(row.detail) };
    } catch {
      const rec: AuditLogRecord = {
        id: crypto.randomUUID(),
        actorId: input.actorId,
        action: input.action,
        targetType: input.targetType,
        targetId: input.targetId,
        detail,
        createdAt: new Date(),
      };
      memoryAuditLogs.unshift(rec);
      return rec;
    }
  }

  async list(query: AdminListQuery): Promise<{ items: AuditLogRecord[]; totalCount: number }> {
    try {
      const db = getDb();
      const rows = await db.select().from(auditLogs);
      return filterAndPaginateLogs(
        rows.map((r) => ({ ...r, detail: normalizeDetail(r.detail) })),
        query,
      );
    } catch {
      return filterAndPaginateLogs(memoryAuditLogs, query);
    }
  }
}

function filterAndPaginateLogs(
  source: AuditLogRecord[],
  query: AdminListQuery,
): { items: AuditLogRecord[]; totalCount: number } {
  const q = query.q.trim().toLowerCase();
  const filtered = source.filter((item) => {
    if (!q) return true;
    const text = `${item.action} ${item.targetType} ${item.targetId} ${item.detail?.summary ?? ''}`.toLowerCase();
    return text.includes(q);
  });
  const factor = query.dir === 'asc' ? 1 : -1;
  filtered.sort((a, b) => {
    if (query.sort === 'action') return a.action.localeCompare(b.action) * factor;
    if (query.sort === 'targetType') return a.targetType.localeCompare(b.targetType) * factor;
    return (a.createdAt.getTime() - b.createdAt.getTime()) * factor;
  });
  const offset = (query.page - 1) * query.pageSize;
  return { items: filtered.slice(offset, offset + query.pageSize), totalCount: filtered.length };
}
