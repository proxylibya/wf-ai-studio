export {
  ContactRepository,
  type ContactMessageRecord,
  type NewContactMessageInput,
} from './repository/contact-repository';
export {
  adminListContactMessages,
  countContactMessages,
  submitContactMessage,
  type SubmitContactDeps,
  type SubmitContactServiceResult,
} from './service/contact-service';

export const SUPPORT_MODULE_READY = true;
