import { deleteChat } from '../../../entities/chat';
import { cancelChatNotifications } from '../../../shared/lib';
import { deleteChatWithEffects } from '..';

jest.mock('../../../entities/chat', () => ({ deleteChat: jest.fn() }));
jest.mock('../../../shared/lib', () => ({ cancelChatNotifications: jest.fn() }));

beforeEach(() => {
  jest.resetAllMocks();
});

it('cancels notifications only for the successfully deleted chat', () => {
  jest.mocked(deleteChat).mockReturnValue(true);

  expect(deleteChatWithEffects('chat-1')).toBe(true);

  expect(deleteChat).toHaveBeenCalledWith('chat-1');
  expect(cancelChatNotifications).toHaveBeenCalledTimes(1);
  expect(cancelChatNotifications).toHaveBeenCalledWith('chat-1');
});

it('keeps notifications when deletion is refused', () => {
  jest.mocked(deleteChat).mockReturnValue(false);

  expect(deleteChatWithEffects('saved-messages')).toBe(false);

  expect(cancelChatNotifications).not.toHaveBeenCalled();
});

it('keeps notifications when the database fails', () => {
  jest.mocked(deleteChat).mockImplementation(() => {
    throw new Error('database busy');
  });

  expect(() => deleteChatWithEffects('chat-1')).toThrow('database busy');

  expect(cancelChatNotifications).not.toHaveBeenCalled();
});
