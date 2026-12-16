import {
  BookmarkMutationResponseSchema,
  CartListResponseSchema,
  type ApiResponse,
  type BookmarkMutationResponse,
  type CartListResponse,
} from '../shared/contracts/index';
import { fetchContractJson } from './parts-client';

export function fetchCart(): Promise<ApiResponse<CartListResponse>> {
  return fetchContractJson('/api/bookmarks', CartListResponseSchema);
}

export function addCartBookmark(partId: string): Promise<ApiResponse<BookmarkMutationResponse>> {
  return fetchContractJson('/api/bookmarks', BookmarkMutationResponseSchema, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ partId }),
  });
}

export function removeCartBookmark(partId: string): Promise<ApiResponse<BookmarkMutationResponse>> {
  return fetchContractJson(`/api/bookmarks/${encodeURIComponent(partId)}`, BookmarkMutationResponseSchema, {
    method: 'DELETE',
  });
}
