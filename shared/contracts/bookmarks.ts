import { z } from 'zod';
import { LIMITS } from '../constants';
import { BasePartRowSchema } from './parts';

export const AddBookmarkRequestSchema = z.object({
  partId: z.string().uuid(),
});

export const BookmarkPartParamsSchema = z.object({
  partId: z.string().uuid(),
});

const BookmarkPartItemSchema = BasePartRowSchema.extend({
  partId: z.string().uuid(),
});
export type BookmarkPartItemDto = z.infer<typeof BookmarkPartItemSchema>;

export const CartListResponseSchema = z.object({
  items: z.array(BookmarkPartItemSchema),
  partIds: z.array(z.string().uuid()),
  count: z.number().int().min(0).max(LIMITS.CART_MAX),
  limit: z.literal(LIMITS.CART_MAX),
});
export type CartListResponse = z.infer<typeof CartListResponseSchema>;

export const BookmarkMutationResponseSchema = z.object({
  partId: z.string().uuid(),
  bookmarked: z.boolean(),
  partIds: z.array(z.string().uuid()),
  count: z.number().int().min(0).max(LIMITS.CART_MAX),
  limit: z.literal(LIMITS.CART_MAX),
});
export type BookmarkMutationResponse = z.infer<typeof BookmarkMutationResponseSchema>;
