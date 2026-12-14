import { deleteChat } from '../../entities/chat';
import { cancelChatNotifications } from '../../shared/lib';

export function deleteChatWithEffects(chatId: string): boolean {
  if (!deleteChat(chatId)) return false;
  cancelChatNotifications(chatId);
  return true;
}
