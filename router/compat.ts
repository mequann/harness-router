// Provider quirks that make a switch fail, not just cost more.

// Gemini 3+ rejects a request whose current turn holds tool calls without Google's "thought signature",
// i.e. tool calls another provider made (HTTP 400 "Function call is missing a thought_signature").
export const needsThoughtSignatures = (m: { provider: string; id: string }) =>
  m.provider === "google" && /^gemini-([3-9]|\d\d)/.test(m.id);

// True if, since the last user message, a model other than `key` ("provider/id") made a tool call.
export function foreignToolCallsThisTurn(messages: readonly any[], key: string): boolean {
  const start = messages.findLastIndex((m) => m.role === "user");
  return messages.slice(start + 1).some((m) =>
    m.role === "assistant" && `${m.provider}/${m.model}` !== key && (m.content ?? []).some((b: any) => b.type === "toolCall"));
}

// Can the call go to model `m` given this turn's history?
export const canSwitchTo = (m: { provider: string; id: string }, messages: readonly any[]) =>
  !needsThoughtSignatures(m) || !foreignToolCallsThisTurn(messages, `${m.provider}/${m.id}`);
