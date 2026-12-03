import { http } from '@/service/httpClient';
import type { CreateClosingInput } from '@/service/closing/schema';
import type { ClosingDto, ClosingReminderDto } from '@/service/closing/type';

export function getClosing(periodKey: string) {
  return http.get<ClosingDto>('/closings', { period: periodKey });
}

export function getClosingReminder() {
  return http.get<ClosingReminderDto | null>('/closings/reminder');
}

export function createClosing(input: CreateClosingInput) {
  return http.post<{ periodKey: string }>('/closings', input);
}

/** 정리를 되돌린다. 자산에 넣은 '옮긴 돈' 거래도 함께 지운다. */
export function deleteClosing(periodKey: string) {
  return http.del<{ periodKey: string }>(`/closings/${periodKey}`);
}
