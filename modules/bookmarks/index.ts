export { BookmarkRepository, type BookmarkRecord } from './repository/bookmark-repository';
export {
  addBookmark,
  getBookmarkedPartIds,
  listBookmarks,
  removeBookmark,
  removeBookmarksByCatalog,
  removeBookmarksByPartIds,
  removeBookmarksByUser,
  type AddBookmarkServiceResult,
  type BookmarkMutationResult,
} from './service/bookmark-service';

export const BOOKMARKS_MODULE_READY = true;
