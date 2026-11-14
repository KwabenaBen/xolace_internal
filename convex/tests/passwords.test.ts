import { beforeAll, describe, expect, test } from "vitest";

import { api, internal } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import { RESET_CODE, RESET_REJECTED_MESSAGE } from "../lib/constants";
import { formatInviteCode } from "../lib/inviteCodes";
import {
  createTestConvex,
  expectAppError,
  insertUser,
  setupAuthEnv,
  signIn,
  signUp,
  type TestConvex,
} from "../test.setup";

beforeAll(setupAuthEnv);

/** A COO (admin) and a CTO (member), both signed up with the default test password. */
async function team() {
  const t = createTestConvex();
  await t.mutation(internal.seed.run, {
    invites: [
      { email: "coo@cadence.test", title: "COO", role: "admin" },
      { email: "cto@cadence.test", title: "CTO", role: "member" },
    ],
  });
  await signUp(t, { email: "coo@cadence.test" });
  await signUp(t, { email: "cto@cadence.test" });
  const { cooId, ctoId } = await t.run(async (ctx) => {
    const users = await ctx.db.query("users").collect();
    return {
      cooId: users.find((u) => u.role === "admin")!._id,
      ctoId: users.find((u) => u.role === "member")!._id,
    };
  });
  const asCoo = t.withIdentity({ subject: `${cooId}|test-session` });
  const asCto = t.withIdentity({ subject: `${ctoId}|test-session` });
  return { t, cooId, ctoId, asCoo, asCto };
}

function reset(t: TestConvex, params: { email: string; code: string; newPassword?: string }) {
  return t.action(api.passwords.resetWithCode, {
    newPassword: "a-brand-new-password",
    ...params,
  });
}

async function sessionsOf(t: TestConvex, userId: Id<"users">) {
  return await t.run(async (ctx) =>
    ctx.db
      .query("authSessions")
      .withIndex("userId", (q) => q.eq("userId", userId))
      .collect()
  );
}

describe("password reset with an admin-issued code", () => {
  test("the code sets a new password, ends every session, and works once", async () => {
    const { t, cooId, ctoId, asCoo, asCto } = await team();
    const { code } = await asCoo.mutation(api.passwords.issueResetCode, { userId: ctoId });
    expect((await sessionsOf(t, ctoId)).length).toBeGreaterThan(0);

    // Typed loosely: case, spaces and the dash don't matter, nor does the email's case.
    await reset(t, { email: " CTO@cadence.test", code: formatInviteCode(code).toLowerCase() });
    expect(await sessionsOf(t, ctoId)).toHaveLength(0);
    await expect(signIn(t, { email: "cto@cadence.test" })).rejects.toThrow();
    const signedIn = await signIn(t, {
      email: "cto@cadence.test",
      password: "a-brand-new-password",
    });
    expect(signedIn.tokens).toBeTruthy();

    // Used up.
    const again = await expectAppError(
      reset(t, { email: "cto@cadence.test", code, newPassword: "another-password" }),
      "INVALID_ARGUMENT"
    );
    expect(again?.message).toBe(RESET_REJECTED_MESSAGE);

    // The record says who issued it and that it was used; never the code. Admins only.
    const entries = await t.run(async (ctx) =>
      (await ctx.db.query("activity").collect()).filter((a) => a.action.startsWith("user.password"))
    );
    expect(entries.map((a) => [a.action, a.actorId])).toEqual([
      ["user.password_reset_issued", cooId],
      ["user.password_reset", ctoId],
    ]);
    expect(JSON.stringify(entries)).not.toContain(code);
    const page = { numItems: 50, cursor: null };
    const forMember = await asCto.query(api.activity.feed, { paginationOpts: page });
    expect(forMember.page.some((a) => a.action.startsWith("user.password"))).toBe(false);
    const forAdmin = await asCoo.query(api.activity.feed, { paginationOpts: page });
    expect(forAdmin.page.filter((a) => a.action.startsWith("user.password"))).toHaveLength(2);
  });

  test("wrong tries are counted and end the code; every refusal reads the same", async () => {
    const { t, ctoId, asCoo } = await team();
    const { code } = await asCoo.mutation(api.passwords.issueResetCode, { userId: ctoId });
    for (let i = 0; i < RESET_CODE.attempts; i++) {
      await expectAppError(
        reset(t, { email: "cto@cadence.test", code: "WRONGONE" }),
        "INVALID_ARGUMENT"
      );
    }
    // Out of tries: even the right code no longer works.
    await expectAppError(reset(t, { email: "cto@cadence.test", code }), "INVALID_ARGUMENT");

    // An expired code, an unknown email and a deactivated person get the same message.
    const fresh = await asCoo.mutation(api.passwords.issueResetCode, { userId: ctoId });
    await t.run(async (ctx) => {
      for (const row of await ctx.db.query("passwordResets").collect()) {
        await ctx.db.patch("passwordResets", row._id, { expiresAt: Date.now() - 1 });
      }
    });
    const expired = await expectAppError(
      reset(t, { email: "cto@cadence.test", code: fresh.code }),
      "INVALID_ARGUMENT"
    );
    const unknown = await expectAppError(
      reset(t, { email: "nobody@cadence.test", code: fresh.code }),
      "INVALID_ARGUMENT"
    );
    expect(expired?.message).toBe(RESET_REJECTED_MESSAGE);
    expect(unknown?.message).toBe(RESET_REJECTED_MESSAGE);
    const live = await asCoo.mutation(api.passwords.issueResetCode, { userId: ctoId });
    await asCoo.mutation(api.users.setActive, { userId: ctoId, isActive: false });
    const inactive = await expectAppError(
      reset(t, { email: "cto@cadence.test", code: live.code }),
      "INVALID_ARGUMENT"
    );
    expect(inactive?.message).toBe(RESET_REJECTED_MESSAGE);
  });

  test("only admins issue codes, for someone else who's active; a new code replaces the old", async () => {
    const { t, cooId, ctoId, asCoo, asCto } = await team();
    await expectAppError(
      asCto.mutation(api.passwords.issueResetCode, { userId: cooId }),
      "FORBIDDEN"
    );
    await expectAppError(
      asCoo.mutation(api.passwords.issueResetCode, { userId: cooId }),
      "INVALID_ARGUMENT"
    );
    // Someone who never signed up has no password to reset.
    const neverSignedUp = await insertUser(t, { email: "demo@cadence.test", role: "member" });
    await expectAppError(
      asCoo.mutation(api.passwords.issueResetCode, { userId: neverSignedUp.userId }),
      "INVALID_ARGUMENT"
    );
    const first = await asCoo.mutation(api.passwords.issueResetCode, { userId: ctoId });
    const second = await asCoo.mutation(api.passwords.issueResetCode, { userId: ctoId });
    await expectAppError(
      reset(t, { email: "cto@cadence.test", code: first.code }),
      "INVALID_ARGUMENT"
    );
    // Too short a password is refused before the code is spent.
    await expectAppError(
      reset(t, { email: "cto@cadence.test", code: second.code, newPassword: "short" }),
      "INVALID_ARGUMENT"
    );
    await reset(t, { email: "cto@cadence.test", code: second.code });
    expect(
      await t.run(async (ctx) => (await ctx.db.query("passwordResets").collect()).length)
    ).toBe(1);
  });

  test("the CLI issues a code when nobody who could is able to sign in", async () => {
    const { t } = await team();
    const { code, email } = await t.mutation(internal.passwords.newResetCode, {
      email: "COO@cadence.test",
    });
    expect(email).toBe("coo@cadence.test");
    await reset(t, { email, code });
    expect((await signIn(t, { email, password: "a-brand-new-password" })).tokens).toBeTruthy();
  });
});
