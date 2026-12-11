export const MAX_MESSAGE_LENGTH = 10_000;

export type MessageError = 'empty' | 'too_long';

export function validateMessage(message: string): MessageError | null {
  const trimmed = message.trim();
  if (trimmed.length === 0) return 'empty';
  if (trimmed.length > MAX_MESSAGE_LENGTH) return 'too_long';
  return null;
}
