import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  CLIENT_MESSAGE_FIELDS,
  PING_INTERVAL_MS,
  SERVER_MESSAGE_FIELDS,
} from "@/types/live";

// The backend module is the authority: read it, never copy it from memory.
const source = readFileSync(
  "backend/pawnup/adapters/ws/messages.py",
  "utf8"
).replace(/\r\n/g, "\n");

const [, clientPart, serverPart] = source.split(
  /# ---- (?:client -> server|server -> client)[ -]*\n/
);

/** type name -> field names, for every `class X(Message)` in a section of messages.py. */
function messages(section: string): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  const classes = section.matchAll(
    /^class \w+\(Message\):\n((?: {4}.*\n|\n)*)/gm
  );
  for (const [, body] of classes) {
    const type = /^ {4}type: Literal\["(\w+)"\]/m.exec(body)?.[1];
    if (!type) continue;
    out[type] = [...body.matchAll(/^ {4}(\w+): /gm)]
      .map((m) => m[1])
      .filter((field) => field !== "type");
  }
  return out;
}

describe("the WebSocket contract matches the backend", () => {
  it("has the same client message types and fields", () => {
    expect(messages(clientPart)).toEqual(
      Object.fromEntries(
        Object.entries(CLIENT_MESSAGE_FIELDS).map(([k, v]) => [k, [...v]])
      )
    );
  });

  it("has the same server message types and fields", () => {
    expect(messages(serverPart)).toEqual(
      Object.fromEntries(
        Object.entries(SERVER_MESSAGE_FIELDS).map(([k, v]) => [k, [...v]])
      )
    );
  });

  it("pings as often as the backend asks", () => {
    const match = /^PING_INTERVAL_MS = ([\d_]+)/m.exec(source);
    expect(match).not.toBeNull();
    expect(PING_INTERVAL_MS).toBe(
      Number((match as RegExpExecArray)[1].replace(/_/g, ""))
    );
  });
});
