import type { ChatRoomMode } from '../../shared/navigation';

export type TimelineMode = 'history' | 'future';

export function resolveTimelineMode(mode?: ChatRoomMode): TimelineMode {
  return mode === 'future' ? 'future' : 'history';
}
