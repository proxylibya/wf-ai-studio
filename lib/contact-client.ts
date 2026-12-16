import {
  ContactSettingsSchema,
  SubmitContactResponseSchema,
  type ApiResponse,
  type ContactSettingsDto,
  type SubmitContactRequest,
  type SubmitContactResponse,
} from '../shared/contracts/index';
import { fetchContractJson } from './parts-client';

export function fetchContactSettings(): Promise<ApiResponse<ContactSettingsDto>> {
  return fetchContractJson('/api/contact', ContactSettingsSchema);
}

export function requestSubmitContact(
  payload: SubmitContactRequest,
): Promise<ApiResponse<SubmitContactResponse>> {
  return fetchContractJson('/api/contact', SubmitContactResponseSchema, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}
