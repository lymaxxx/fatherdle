import { describe, expect, it } from "vitest";
import fs from "fs";
import os from "os";
import path from "path";

process.env.FATHERDLE_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "fatherdle-times-"));
process.env.FATHERDLE_SEED = "none";
process.env.FATHERDLE_TODAY = "2026-12-05";
delete process.env.FATHERDLE_DEMO;

const db = await import("../db");

const WORDLE = "Wordle 1,991 3/6\n\n⬛🟨⬛⬛⬛\n🟩🟩⬛🟨⬛\n🟩🟩🟩🟩🟩";

describe("chat import times", () => {
  it("uses the message time, and a re-import fills placeholder times without duplicating", async () => {
    const room = await db.createRoom("Times", ["Ann", "Bob"]);
    const code = room.code;
    const [ann, bob] = await db.getAllPlayers(code);

    // An older import without times
    let out = await db.importChatResults(code, [{ player: ann.id, date: "2026-12-01", text: WORDLE }], false);
    expect(out.added).toBe(1);

    out = await db.importChatResults(
      code,
      [
        { player: ann.id, date: "2026-12-01", text: WORDLE, sentAt: "2026-12-01T08:15:00.000Z" },
        { player: bob.id, date: "2026-12-01", text: WORDLE, sentAt: "2026-12-01T21:40:00.000Z" },
      ],
      false
    );
    expect(out).toMatchObject({ added: 1, timesAdded: 1, skippedExisting: 0 });

    const subs = await db.getSubmissionsInRange(code, "2026-12-01", "2026-12-01");
    expect(subs).toHaveLength(2);
    expect(subs.map((s) => s.submittedAt).sort()).toEqual(["2026-12-01T08:15:00.000Z", "2026-12-01T21:40:00.000Z"]);

    // Third run: nothing left to do
    out = await db.importChatResults(code, [{ player: ann.id, date: "2026-12-01", text: WORDLE, sentAt: "2026-12-01T09:00:00.000Z" }], false);
    expect(out).toMatchObject({ added: 0, timesAdded: 0, skippedExisting: 1 });
  });
});
