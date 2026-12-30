import { useCallback } from 'react';
import { updateMessage, type Message } from '../../entities/message';
import { cancelNotification, scheduleNotification } from '../notifications';

export type EditFields = {
  body?: string;
  scheduledAt?: string | null;
  intervalMinutes?: number | null;
};

export function useEditMessage(): {
  saveEdit: (message: Message, fields: EditFields) => Message | null;
} {
  const saveEdit = useCallback((message: Message, fields: EditFields): Message | null => {
    // Keep the existing alarm intact if the database write fails.
    const updated = updateMessage(message.id, fields);
    if (!updated || updated.type === 'simple' || updated.type === 'image') return updated;

    // Android can have a snooze under the same ID while the chat still shows the original time.
    if (updated.type !== 'periodic' && fields.scheduledAt === undefined) {
      if (!updated.enabled || !updated.scheduledAt || Date.parse(updated.scheduledAt) <= Date.now()) {
        return updated;
      }
    }

    cancelNotification(updated.id);
    const hasSchedule = updated.type === 'periodic' ? updated.intervalMinutes : updated.scheduledAt;
    if (updated.enabled && hasSchedule) {
      scheduleNotification(updated);
    }

    return updated;
  }, []);

  return { saveEdit };
}
