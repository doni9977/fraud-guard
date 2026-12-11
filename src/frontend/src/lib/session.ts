const messages = new Map<string, string>();

export function rememberMessage(analysisId: string, text: string) {
  messages.set(analysisId, text);
}

export function getSessionMessage(analysisId: string): string | undefined {
  return messages.get(analysisId);
}

export function clearSessionMessages() {
  messages.clear();
}
