// Signals read from the session transcript itself. Pure: takes Pi messages, returns counts.

export interface Signals {
  failedCommandsInARow: number;
  failingTestRuns: number;      // failing test runs since the last passing one
  sameFileEdits: number;        // most edits to one file since the last user message
  turnsWithoutProgress: number; // assistant turns since the last successful edit/write
  cleanTurns: number;           // trailing assistant turns whose tool calls all succeeded
  touchedPaths: string[];
}

const TEST_CMD = /\b(pytest|tox|nox|npm (run )?test|yarn test|pnpm test|go test|cargo test|mvn test|gradle test|jest|vitest|unittest)\b/;
const EDIT_TOOLS = new Set(["edit", "write"]);

type Msg = any; // Pi Message union; only role/content/toolName/isError/toolCallId are read

const pathOf = (args: Record<string, any> = {}) => args.path ?? args.file_path ?? args.filePath;

export function readSignals(messages: readonly Msg[]): Signals {
  const calls = new Map<string, { name: string; args: any }>();
  for (const m of messages) if (m.role === "assistant") for (const b of m.content ?? []) if (b.type === "toolCall") calls.set(b.id, { name: b.name, args: b.arguments });

  const lastUser = messages.findLastIndex((m: Msg) => m.role === "user");
  const touched = new Set<string>();
  const editsSinceUser = new Map<string, number>();
  let failedInARow = 0, failingTests = 0, sinceProgress = 0, clean = 0;

  messages.forEach((m: Msg, i: number) => {
    if (m.role === "assistant") { sinceProgress++; clean++; }
    if (m.role !== "toolResult") return;
    const call = calls.get(m.toolCallId) ?? { name: m.toolName, args: {} };
    const p = pathOf(call.args);
    if (p) touched.add(String(p));
    if (m.isError) clean = 0;
    if (call.name === "bash") {
      failedInARow = m.isError ? failedInARow + 1 : 0;
      if (TEST_CMD.test(String(call.args?.command ?? ""))) failingTests = m.isError ? failingTests + 1 : 0;
    }
    if (EDIT_TOOLS.has(call.name) && !m.isError) {
      sinceProgress = 0;
      if (i > lastUser && p) editsSinceUser.set(p, (editsSinceUser.get(p) ?? 0) + 1);
    }
  });

  return {
    failedCommandsInARow: failedInARow,
    failingTestRuns: failingTests,
    sameFileEdits: Math.max(0, ...editsSinceUser.values()),
    turnsWithoutProgress: sinceProgress,
    cleanTurns: clean,
    touchedPaths: [...touched],
  };
}
