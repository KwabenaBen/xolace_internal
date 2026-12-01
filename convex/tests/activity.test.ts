import { afterEach, describe, expect, test, vi } from "vitest";

import { api } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import { activityKindOf, type ActivityKind } from "../lib/activityKinds";
import { ACTIVITY_LIMITS } from "../lib/constants";
import { toDateOnly } from "../lib/dates";
import type { ActivityEntityType } from "../lib/validators";
import { createTestConvex, insertUser, type TestConvex } from "../test.setup";

const DAY = 24 * 60 * 60 * 1000;
const inDays = (days: number) => toDateOnly(Date.now() + days * DAY);
const PAGE = { numItems: 100, cursor: null };

afterEach(() => {
  vi.useRealTimers();
});

/** Only the clock is faked, so convex-test's own timers keep working. */
function setClock(iso: string) {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(iso));
}

async function setup() {
  const t = createTestConvex();
  const coo = await insertUser(t, { email: "coo@cadence.test", role: "admin", title: "COO" });
  const ceo = await insertUser(t, { email: "ceo@cadence.test", role: "member", title: "CEO" });
  const cto = await insertUser(t, { email: "cto@cadence.test", role: "member", title: "CTO" });
  const featureId = await coo.asUser.mutation(api.features.create, {
    title: "Onboarding flow",
    description: "New users can sign up and finish setup.",
    expectedResult: "Most invited users finish onboarding.",
    sourceNote: "",
    deadline: inDays(20),
  });
  return { t, coo, ceo, cto, featureId };
}

async function createTask(
  asAdmin: ReturnType<TestConvex["withIdentity"]>,
  featureId: Id<"features">,
  ownerId: Id<"users">,
  title: string
) {
  return await asAdmin.mutation(api.tasks.create, {
    featureId,
    title,
    description: "",
    kind: "content",
    acceptanceCriteria: ["Done"],
    ownerId,
    deadline: inDays(10),
    priority: "medium",
  });
}

/** An entry written straight into the log (as `logActivity` would), for the filters to sort. */
async function addEntry(
  t: TestConvex,
  entry: {
    entityType: ActivityEntityType;
    action: string;
    actorId?: Id<"users">;
    entityId?: string;
    after?: unknown;
    taskId?: Id<"tasks">;
    timestamp?: number;
  }
) {
  await t.run(async (ctx) =>
    ctx.db.insert("activity", {
      entityId: "x",
      timestamp: Date.now(),
      ...entry,
    })
  );
}

describe("activity.feed filters", () => {
  test("each kind keeps its own changes, as activityKindOf says", async () => {
    const { t, coo } = await setup();
    const samples: [ActivityEntityType, string, ActivityKind][] = [
      ["task", "task.update_posted", "work"],
      ["feature", "feature.shipped", "work"],
      ["extensionRequest", "extension.requested", "work"],
      ["task", "task.proposed", "reviews"],
      ["task", "task.proposal_declined", "reviews"],
      ["verification", "task.verified", "reviews"],
      ["comment", "comment.added", "comments"],
      ["dailyLog", "dailyLog.missed", "logs"],
      ["user", "user.role_changed", "team"],
      ["invite", "invite.created", "team"],
      ["setting", "setting.updated", "team"],
    ];
    for (const [entityType, action] of samples) await addEntry(t, { entityType, action });
    for (const kind of ["work", "reviews", "comments", "logs", "team"] as const) {
      const { page } = await coo.asUser.query(api.activity.feed, { paginationOpts: PAGE, kind });
      const actions = page.map((item) => item.action);
      const expected = samples.filter(([, , k]) => k === kind).map(([, action]) => action);
      // Creating the feature in setup() is work too.
      expect(actions.filter((a) => a !== "feature.created").sort()).toEqual(expected.sort());
      for (const [entityType, action, k] of samples) {
        expect(activityKindOf({ entityType, action })).toBe(k);
      }
    }
  });

  test("members still never see invites, whatever the filter", async () => {
    const { t, ceo } = await setup();
    await addEntry(t, { entityType: "invite", action: "invite.created" });
    await addEntry(t, { entityType: "user", action: "user.password_reset_issued" });
    await addEntry(t, { entityType: "setting", action: "setting.updated" });
    const { page } = await ceo.asUser.query(api.activity.feed, {
      paginationOpts: PAGE,
      kind: "team",
    });
    expect(page.map((item) => item.action)).toEqual(["setting.updated"]);
  });

  test("members never see invites or password resets: by person, or About me", async () => {
    const { t, coo, ceo } = await setup();
    await addEntry(t, { entityType: "invite", action: "invite.created", actorId: coo.userId });
    await addEntry(t, {
      entityType: "user",
      entityId: ceo.userId,
      action: "user.password_reset_issued",
      actorId: coo.userId,
    });
    await addEntry(t, {
      entityType: "user",
      entityId: ceo.userId,
      action: "user.password_reset",
      actorId: ceo.userId,
    });
    const byAdmin = await ceo.asUser.query(api.activity.feed, {
      paginationOpts: PAGE,
      actorId: coo.userId,
    });
    const aboutMe = await ceo.asUser.query(api.activity.feed, {
      paginationOpts: PAGE,
      aboutMe: true,
    });
    for (const { page } of [byAdmin, aboutMe]) {
      const actions = page.map((item) => item.action);
      expect(actions).not.toContain("invite.created");
      expect(actions).not.toContain("user.password_reset_issued");
      expect(actions).not.toContain("user.password_reset");
    }
    // An admin sees them.
    const { page } = await coo.asUser.query(api.activity.feed, {
      paginationOpts: PAGE,
      kind: "team",
    });
    expect(page.map((item) => item.action)).toContain("user.password_reset_issued");
  });

  test("About me: your tasks, what you did, and what names you; not others' work", async () => {
    const { t, coo, ceo, cto, featureId } = await setup();
    const mine = await createTask(coo.asUser, featureId, ceo.userId, "CEO's task");
    const theirs = await createTask(coo.asUser, featureId, cto.userId, "CTO's task");
    // Someone else comments on my task; I comment on theirs; Cadence records my missed log.
    await cto.asUser.mutation(api.comments.add, { taskId: mine, body: "Looks good" });
    await ceo.asUser.mutation(api.comments.add, { taskId: theirs, body: "Nice" });
    await addEntry(t, {
      entityType: "dailyLog",
      action: "dailyLog.missed",
      after: { userId: ceo.userId, date: "2026-11-30" },
    });
    await addEntry(t, {
      entityType: "dailyLog",
      action: "dailyLog.missed",
      after: { userId: cto.userId, date: "2026-11-30" },
    });
    await addEntry(t, {
      entityType: "user",
      entityId: ceo.userId,
      action: "user.role_changed",
      actorId: coo.userId,
    });
    // An older entry about my task, from before entries were tagged with their task.
    await addEntry(t, { entityType: "task", entityId: mine, action: "task.updated" });

    const { page } = await ceo.asUser.query(api.activity.feed, {
      paginationOpts: PAGE,
      aboutMe: true,
    });
    const about = page.map((item) => `${item.action}:${item.task?.title ?? item.person?._id}`);
    expect(about).toContain("comment.added:CEO's task"); // on my task
    expect(about).toContain("comment.added:CTO's task"); // I wrote it
    expect(about).toContain(`dailyLog.missed:${ceo.userId}`);
    expect(about).toContain(`user.role_changed:${ceo.userId}`);
    expect(about).toContain("task.updated:CEO's task");
    expect(about).toContain("task.created:CEO's task");
    expect(about).not.toContain("task.created:CTO's task");
    expect(about).not.toContain(`dailyLog.missed:${cto.userId}`);
  });

  test("About me follows what waits on your decision: an admin sees requests for more time", async () => {
    const { coo, ceo, featureId } = await setup();
    const taskId = await createTask(coo.asUser, featureId, ceo.userId, "Copy");
    await ceo.asUser.mutation(api.extensions.request, {
      taskId,
      newDeadline: inDays(15),
      type: "scope_change",
      reason: "More screens than planned",
    });
    const { page } = await coo.asUser.query(api.activity.feed, {
      paginationOpts: PAGE,
      aboutMe: true,
      kind: "work",
    });
    expect(page.map((item) => item.action)).toContain("extension.requested");
  });
});

describe("About me follows reviews and proposals", () => {
  test("the peer reviewer follows the task", async () => {
    const { coo, ceo, cto, featureId } = await setup();
    await coo.asUser.mutation(api.tasks.create, {
      featureId,
      title: "Sign-up API",
      description: "",
      kind: "code",
      acceptanceCriteria: ["Invite check"],
      ownerId: ceo.userId,
      peerReviewerId: cto.userId,
      deadline: inDays(10),
      priority: "medium",
    });
    const { page } = await cto.asUser.query(api.activity.feed, {
      paginationOpts: PAGE,
      aboutMe: true,
    });
    expect(page.map((item) => `${item.action}:${item.task?.title}`)).toContain(
      "task.created:Sign-up API"
    );
  });

  test("an admin follows a proposal waiting on them; another member doesn't", async () => {
    const { coo, ceo, cto, featureId } = await setup();
    await ceo.asUser.mutation(api.tasks.propose, {
      featureId,
      title: "Dark mode",
      description: "Both themes on the website",
      kind: "design",
      acceptanceCriteria: ["Both themes"],
      priority: "low",
    });
    const proposed = (page: { action: string; task: { title: string } | null }[]) =>
      page.some((item) => item.action === "task.proposed" && item.task?.title === "Dark mode");
    const asAdmin = await coo.asUser.query(api.activity.feed, {
      paginationOpts: PAGE,
      aboutMe: true,
    });
    const asProposer = await ceo.asUser.query(api.activity.feed, {
      paginationOpts: PAGE,
      aboutMe: true,
    });
    const asOther = await cto.asUser.query(api.activity.feed, {
      paginationOpts: PAGE,
      aboutMe: true,
    });
    expect(proposed(asAdmin.page)).toBe(true);
    expect(proposed(asProposer.page)).toBe(true);
    expect(proposed(asOther.page)).toBe(false);
  });

  test("a verifier follows work submitted to them", async () => {
    const { t, coo, ceo, featureId } = await setup();
    const taskId = await createTask(coo.asUser, featureId, ceo.userId, "Welcome copy");
    // Created by the admin (their own change); drop it so only the submission can match.
    await t.run(async (ctx) => {
      for (const entry of await ctx.db.query("activity").collect()) {
        if (entry.action === "task.created") await ctx.db.delete("activity", entry._id);
      }
    });
    await ceo.asUser.mutation(api.reviews.submit, {
      taskId,
      note: "Three screens done",
      proofUrl: "https://example.com/copy",
    });
    const { page } = await coo.asUser.query(api.activity.feed, {
      paginationOpts: PAGE,
      aboutMe: true,
      kind: "reviews",
    });
    expect(page.map((item) => item.action)).toContain("task.submitted");
  });
});

describe("activity.seen and markSeen", () => {
  test("nothing counts before your first visit; afterwards, others' changes do", async () => {
    const { t, coo, ceo } = await setup();
    expect(await ceo.asUser.query(api.activity.seen, {})).toEqual({ seenAt: null, unseen: 0 });

    await ceo.asUser.mutation(api.activity.markSeen, {});
    const first = await ceo.asUser.query(api.activity.seen, {});
    expect(first.seenAt).not.toBeNull();
    expect(first.unseen).toBe(0);

    const later = (first.seenAt ?? 0) + 1000;
    await addEntry(t, {
      entityType: "task",
      action: "task.updated",
      actorId: coo.userId,
      timestamp: later,
    });
    await addEntry(t, {
      entityType: "task",
      action: "task.updated",
      actorId: ceo.userId,
      timestamp: later,
    });
    await addEntry(t, {
      entityType: "invite",
      action: "invite.created",
      actorId: coo.userId,
      timestamp: later,
    });
    // The member: the admin's task change counts; their own change and the invite don't.
    expect((await ceo.asUser.query(api.activity.seen, {})).unseen).toBe(1);
  });

  test("the count stops at its cap", async () => {
    const { t, coo, ceo } = await setup();
    await ceo.asUser.mutation(api.activity.markSeen, {});
    const { seenAt } = await ceo.asUser.query(api.activity.seen, {});
    for (let i = 0; i < ACTIVITY_LIMITS.unseenCap + 5; i += 1) {
      await addEntry(t, {
        entityType: "task",
        action: "task.updated",
        actorId: coo.userId,
        timestamp: (seenAt ?? 0) + 1000 + i,
      });
    }
    expect((await ceo.asUser.query(api.activity.seen, {})).unseen).toBe(ACTIVITY_LIMITS.unseenCap);
  });

  test("marking again moves the bookmark; one row per person", async () => {
    // Ahead of the real clock, set before anything is made: convex-test never lets time run
    // backwards past what it has already written.
    setClock("2031-03-02T09:00:00Z");
    const { t, ceo } = await setup();
    // convex-test keeps write times strictly increasing, so a frozen clock reads a millisecond
    // or so later: "at or just after" the time set.
    const nine = Date.parse("2031-03-02T09:00:00Z");
    const later = Date.parse("2031-03-02T11:30:00Z");
    await ceo.asUser.mutation(api.activity.markSeen, {});
    const first = (await ceo.asUser.query(api.activity.seen, {})).seenAt ?? 0;
    expect(first).toBeGreaterThanOrEqual(nine);
    expect(first).toBeLessThan(nine + 1000);
    setClock("2031-03-02T11:30:00Z");
    await ceo.asUser.mutation(api.activity.markSeen, {});
    const second = (await ceo.asUser.query(api.activity.seen, {})).seenAt ?? 0;
    expect(second).toBeGreaterThanOrEqual(later);
    expect(second).toBeLessThan(later + 1000);
    const rows = await t.run(async (ctx) => ctx.db.query("activitySeen").collect());
    expect(rows).toHaveLength(1);
    expect(rows[0].userId).toBe(ceo.userId);
  });
});

describe("activity.lastActive", () => {
  test("each person's newest change; a member doesn't see an admin's invite", async () => {
    const { t, coo, ceo } = await setup();
    await addEntry(t, {
      entityType: "task",
      action: "task.updated",
      actorId: coo.userId,
      timestamp: 1000,
    });
    await addEntry(t, {
      entityType: "invite",
      action: "invite.created",
      actorId: coo.userId,
      timestamp: 5000,
    });
    const asMember = await ceo.asUser.query(api.activity.lastActive, {});
    const asAdmin = await coo.asUser.query(api.activity.lastActive, {});
    // The newest entry the member may see is the task change (inserted after the feature).
    expect(asMember.find((p) => p.userId === coo.userId)?.at).toBe(1000);
    expect(asAdmin.find((p) => p.userId === coo.userId)?.at).toBe(5000);
    // The CEO hasn't changed anything.
    expect(asMember.find((p) => p.userId === ceo.userId)).toBeUndefined();
  });
});
