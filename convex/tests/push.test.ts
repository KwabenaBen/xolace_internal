import { afterEach, describe, expect, test, vi } from "vitest";

import { api, internal } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import { toDateOnly } from "../lib/dates";
import { createTestConvex, expectAppError, insertUser, type TestConvex } from "../test.setup";

const DAY = 24 * 60 * 60 * 1000;
const inDays = (days: number) => toDateOnly(Date.now() + days * DAY);
const token = (name: string) => `ExponentPushToken[${name}]`;

afterEach(() => {
  vi.unstubAllGlobals();
});

type Queued = { to: string; title: string; body: string; url?: string };

/** Every push queued so far (the pending `push.send` jobs), oldest first. */
async function queued(t: TestConvex): Promise<Queued[]> {
  const jobs = await t.run(async (ctx) => ctx.db.system.query("_scheduled_functions").collect());
  return jobs
    .filter((job) => job.name.includes("push") && job.name.includes("send"))
    .flatMap((job) => (job.args[0] as { messages: Queued[] }).messages);
}

/** A COO and CMO (admins), CEO (member, the admin task reviewer), CTO (member); phones for all. */
async function team() {
  const t = createTestConvex();
  const coo = await insertUser(t, { email: "coo@cadence.test", role: "admin", title: "COO" });
  const cmo = await insertUser(t, { email: "cmo@cadence.test", role: "admin", title: "CMO" });
  const ceo = await insertUser(t, { email: "ceo@cadence.test", role: "member", title: "CEO" });
  const cto = await insertUser(t, { email: "cto@cadence.test", role: "member", title: "CTO" });
  for (const [person, name] of [
    [coo, "coo"],
    [cmo, "cmo"],
    [ceo, "ceo"],
    [cto, "cto"],
  ] as const) {
    await person.asUser.mutation(api.push.savePushToken, { token: token(name) });
  }
  await coo.asUser.mutation(api.settings.set, {
    key: "adminTaskReviewer",
    value: { email: "ceo@cadence.test", userId: ceo.userId },
  });
  const featureId = await coo.asUser.mutation(api.features.create, {
    title: "Onboarding",
    description: "x",
    expectedResult: "x",
    sourceNote: "",
    deadline: inDays(30),
  });
  return { t, coo, cmo, ceo, cto, featureId };
}

function codeTask(
  as: Awaited<ReturnType<typeof team>>["coo"]["asUser"],
  featureId: Id<"features">,
  ownerId: Id<"users">,
  peerReviewerId: Id<"users">
) {
  return as.mutation(api.tasks.create, {
    featureId,
    title: "Sign-up API",
    description: "",
    kind: "code",
    acceptanceCriteria: ["Works"],
    ownerId,
    peerReviewerId,
    deadline: inDays(10),
    priority: "high",
  });
}

describe("push tokens", () => {
  test("one phone per person, and a phone belongs to one person", async () => {
    const { t, coo, cto } = await team();
    await expectAppError(
      cto.asUser.mutation(api.push.savePushToken, { token: "not-a-token" }),
      "INVALID_ARGUMENT"
    );
    // The COO signs in on the CTO's phone: it's the COO's now.
    await coo.asUser.mutation(api.push.savePushToken, { token: token("cto") });
    const tokens = await t.run(async (ctx) => {
      const users = await ctx.db.query("users").collect();
      return Object.fromEntries(users.map((u) => [u.email, u.pushToken ?? null]));
    });
    expect(tokens["coo@cadence.test"]).toBe(token("cto"));
    expect(tokens["cto@cadence.test"]).toBeNull();
    // Signing out forgets it; so does being deactivated.
    await coo.asUser.mutation(api.push.clearPushToken, {});
    await cto.asUser.mutation(api.push.savePushToken, { token: token("cto") });
    await coo.asUser.mutation(api.users.setActive, { userId: cto.userId, isActive: false });
    const after = await t.run(async (ctx) =>
      (await ctx.db.query("users").collect()).map((u) => u.pushToken ?? null)
    );
    expect(after.filter((x) => x === token("cto"))).toHaveLength(0);
  });

  test("a phone Expo says is gone is forgotten", async () => {
    const { t, cto } = await team();
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              data: [
                { status: "error", details: { error: "DeviceNotRegistered" } },
                { status: "ok" },
              ],
            }),
            { status: 200 }
          )
      )
    );
    await t.action(internal.push.send, {
      messages: [
        { to: token("cto"), title: "x", body: "x" },
        { to: token("ceo"), title: "x", body: "x" },
      ],
    });
    const user = await t.run(async (ctx) => ctx.db.get("users", cto.userId));
    expect(user?.pushToken).toBeUndefined();
    const ceo = await t.run(async (ctx) =>
      (await ctx.db.query("users").collect()).find((u) => u.email === "ceo@cadence.test")
    );
    expect(ceo?.pushToken).toBe(token("ceo"));
  });
});

describe("who gets a push", () => {
  test("assignment and review: the owner, the reviewer, then the verifiers; never the actor", async () => {
    const { t, coo, ceo, cto, featureId } = await team();
    const taskId = await codeTask(coo.asUser, featureId, cto.userId, ceo.userId);
    expect((await queued(t)).map((m) => [m.to, m.title])).toEqual([
      [token("cto"), "New task for you"],
      [token("ceo"), "You're reviewing a task"],
    ]);
    expect((await queued(t))[0].url).toBe(`/tasks/${taskId}`);

    await cto.asUser.mutation(api.reviews.requestPeerReview, { taskId });
    await ceo.asUser.mutation(api.reviews.decidePeerReview, { taskId, decision: "approved" });
    await cto.asUser.mutation(api.reviews.submit, { taskId, note: "Done." });
    await coo.asUser.mutation(api.reviews.verify, {
      taskId,
      decision: "changes_requested",
      criteriaMet: [false],
      note: "Not yet.",
    });
    const titles = (await queued(t)).slice(2).map((m) => [m.to, m.title]);
    expect(titles).toEqual([
      [token("ceo"), "Review requested"],
      [token("cto"), "Code approved"],
      // A member's task: the admins verify.
      [token("coo"), "Ready to verify"],
      [token("cmo"), "Ready to verify"],
      [token("cto"), "Changes asked for"],
    ]);
  });

  test("an admin's own task goes to the admin task reviewer; nobody hears about their own act", async () => {
    const { t, coo, cmo, featureId } = await team();
    // The COO gives themself a task: no push to themself.
    const taskId = await coo.asUser.mutation(api.tasks.create, {
      featureId,
      title: "Board deck",
      description: "",
      kind: "content",
      acceptanceCriteria: ["Ten slides"],
      ownerId: coo.userId,
      deadline: inDays(10),
      priority: "medium",
    });
    expect(await queued(t)).toEqual([]);
    await coo.asUser.mutation(api.reviews.submit, { taskId, note: "Done." });
    expect((await queued(t)).map((m) => [m.to, m.title])).toEqual([
      [token("ceo"), "Ready to verify"],
    ]);
    expect(cmo.userId).toBeDefined();
  });

  test("proposals, requests for more time and their decisions", async () => {
    const { t, coo, ceo, cto, featureId } = await team();
    const proposal = await cto.asUser.mutation(api.tasks.propose, {
      featureId,
      title: "Dark mode",
      description: "For the web.",
      kind: "design",
      acceptanceCriteria: [],
      priority: "low",
    });
    expect((await queued(t)).map((m) => [m.to, m.title])).toEqual([
      [token("coo"), "New proposal"],
      [token("cmo"), "New proposal"],
    ]);
    await coo.asUser.mutation(api.tasks.declineProposal, { taskId: proposal, reason: "Later." });
    expect((await queued(t)).at(-1)).toMatchObject({
      to: token("cto"),
      title: "Proposal declined",
    });

    const taskId = await coo.asUser.mutation(api.tasks.create, {
      featureId,
      title: "Copy",
      description: "",
      kind: "content",
      acceptanceCriteria: ["Three screens"],
      ownerId: cto.userId,
      deadline: inDays(10),
      priority: "medium",
    });
    const before = (await queued(t)).length;
    const requestId = await cto.asUser.mutation(api.extensions.request, {
      taskId,
      newDeadline: inDays(20),
      type: "scope_change",
      reason: "More screens.",
    });
    await coo.asUser.mutation(api.extensions.decide, { requestId, approve: true });
    expect((await queued(t)).slice(before).map((m) => [m.to, m.title])).toEqual([
      [token("coo"), "More time asked for"],
      [token("cmo"), "More time asked for"],
      [token("cto"), "More time approved"],
    ]);
    expect(ceo.userId).toBeDefined();
  });

  test("nothing for someone without a phone, or deactivated", async () => {
    const { t, coo, ceo, cto, featureId } = await team();
    await cto.asUser.mutation(api.push.clearPushToken, {});
    await coo.asUser.mutation(api.users.setActive, { userId: ceo.userId, isActive: false });
    await t.run(async (ctx) => ctx.db.patch("users", ceo.userId, { pushToken: token("ceo") }));
    await coo.asUser.mutation(api.tasks.create, {
      featureId,
      title: "Copy",
      description: "",
      kind: "content",
      acceptanceCriteria: ["Three screens"],
      ownerId: cto.userId,
      deadline: inDays(10),
      priority: "medium",
    });
    expect(await queued(t)).toEqual([]);
  });
});
