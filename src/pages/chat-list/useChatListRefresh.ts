import { useCallback } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { getScheduledMessages, resolveLatestPeriodicFireAt } from '../../entities/message';
import { CHAT_TAB_INDEX, useMainTabs } from '../../shared/navigation';

// Android timers accept a signed 32-bit delay, even for reminders years away.
const MAX_TIMEOUT_MS = 2_147_483_647;

function nextDeliveryTime(): number {
  const now = Date.now();
  let next = Infinity;
  for (const message of getScheduledMessages()) {
    let delivery = NaN;
    if (message.type === 'periodic' && message.intervalMinutes && message.intervalMinutes > 0) {
      const last = resolveLatestPeriodicFireAt(message.createdAt, message.intervalMinutes, now);
      delivery = Date.parse(last ?? message.createdAt) + message.intervalMinutes * 60_000;
    } else if (message.scheduledAt) {
      delivery = Date.parse(message.scheduledAt);
    }
    if (delivery > now && delivery < next) next = delivery;
  }
  return next;
}

/** Refresh at the next delivery while the list is visible, without polling SQLite. */
export function useChatListRefresh(refresh: () => void) {
  const { activeIndex } = useMainTabs();

  useFocusEffect(useCallback(() => {
    if (activeIndex !== CHAT_TAB_INDEX) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const update = () => {
      clearTimeout(timer);
      const next = nextDeliveryTime();
      refresh();
      if (Number.isFinite(next)) {
        timer = setTimeout(update, Math.min(MAX_TIMEOUT_MS, Math.max(1, next - Date.now())));
      }
    };
    update();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') update();
      else clearTimeout(timer);
    });
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, [activeIndex, refresh]));
}
