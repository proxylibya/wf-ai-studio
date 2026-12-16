import { LIMITS } from '../../../shared/constants';
import { createApiError, type ApiError } from '../../../shared/errors';
import { BookmarkRepository, type BookmarkRecord } from '../repository/bookmark-repository';

export interface BookmarkMutationResult {
  partId: string;
  bookmarked: boolean;
  partIds: string[];
  count: number;
  limit: typeof LIMITS.CART_MAX;
}

export type AddBookmarkServiceResult =
  | { ok: true; data: BookmarkMutationResult }
  | { ok: false; error: ApiError };

export async function listBookmarks(
  userId: string,
  repo: BookmarkRepository = new BookmarkRepository(),
): Promise<BookmarkRecord[]> {
  return repo.listByUser(userId);
}

export async function getBookmarkedPartIds(
  userId: string,
  repo: BookmarkRepository = new BookmarkRepository(),
): Promise<string[]> {
  const rows = await repo.listByUser(userId);
  return rows.map((row) => row.partId);
}

export async function addBookmark(
  userId: string,
  partId: string,
  repo: BookmarkRepository = new BookmarkRepository(),
): Promise<AddBookmarkServiceResult> {
  const outcome = await repo.insertWithinLimit(userId, partId, LIMITS.CART_MAX);
  if (outcome === 'full') {
    return {
      ok: false,
      error: createApiError('CART_FULL', 'سلة المشتريات ممتلئة'),
    };
  }
  const rows = await repo.listByUser(userId);
  return {
    ok: true,
    data: {
      partId,
      bookmarked: true,
      partIds: rows.map((row) => row.partId),
      count: rows.length,
      limit: LIMITS.CART_MAX,
    },
  };
}

export async function removeBookmark(
  userId: string,
  partId: string,
  repo: BookmarkRepository = new BookmarkRepository(),
): Promise<BookmarkMutationResult> {
  await repo.deleteByUserAndPart(userId, partId);
  const rows = await repo.listByUser(userId);
  return {
    partId,
    bookmarked: false,
    partIds: rows.map((row) => row.partId),
    count: rows.length,
    limit: LIMITS.CART_MAX,
  };
}

export async function removeBookmarksByUser(
  userId: string,
  repo: BookmarkRepository = new BookmarkRepository(),
): Promise<number> {
  return repo.deleteByUser(userId);
}

export async function removeBookmarksByPartIds(
  partIds: string[],
  repo: BookmarkRepository = new BookmarkRepository(),
): Promise<number> {
  return repo.deleteByPartIds(partIds);
}

export async function removeBookmarksByCatalog(
  catalogId: string,
  repo: BookmarkRepository = new BookmarkRepository(),
): Promise<number> {
  return repo.deleteByCatalogId(catalogId);
}
