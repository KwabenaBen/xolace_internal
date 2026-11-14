import { afterEach, describe, expect, test, vi } from "vitest";

import { api, internal } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import { createTestConvex, insertUser, type TestConvex } from "../test.setup";

const token = (name: string) => `ExponentPushToken[${name}]`;

afterEach(() => {
  vi.useRealTimers();
});

type Queued = { to: string; title: string; body: string; url?: string };

async function queued(t: TestConvex): Promise<Queued[]> {
  const jobs = await t.run(async (ctx) => ctx.db.system.query("_scheduled_functions").collect());
  return jobs
    .filter((job) => job.name.includes("push") && job.name.includes("send"))
    .flatMap((job) => (job.args[0] as { messages: Queued[] }).messages);
}

function at(iso: string) {
  vi.setSystemTime(new Date(iso));
}

/** Everyone joins on Sun 1 Nov 2026 (a COO admin and a CTO member, both with phones). */
async function team() {
  vi.useFakeTimers({ toFake: ["Date"] });
  at("2026-11-01T10:00:00Z");
  const t = createTestConvex();
  const coo = await insertUser(t, { email: "coo@cadence.test", role: "admin", title: "COO" });
  const cto = await insertUser(t, { email: "cto@cadence.test", role: "member", title: "CTO" });
  await coo.asUser.mutation(api.push.savePushToken, { token: token("coo") });
  await cto.asUser.mutation(api.push.savePushToken, { token: token("cto") });
  const featureId = await coo.asUser.mutation(api.features.create, {
    title: "Onboarding",
    description: "x",
    expectedResult: "x",
    sourceNote: "",
    deadline: "2026-12-31",
  });
  return { t, coo, cto, featureId };
}

async function logFor(t: TestConvex, userId: Id<"users">, date: string) {
  await t.run(async (ctx) =>
    ctx.db.insert("dailyLogs", { userId, date, isWeekend: false, done: "Work.", taskIds: [] })
  );
}

describe("morning digest", () => {
  test("8am: due soon, overdue, waiting on you and yesterday's log; nothing at other hours", async () => {
    const { t, coo, cto, featureId } = await team();
    const task = (title: string, deadline: string, extra: object = {}) =>
      coo.asUser.mutation(api.tasks.create, {
        featureId,
        title,
        description: "",
        kind: "content",
        acceptanceCriteria: ["Done"],
        ownerId: cto.userId,
        deadline,
        priority: "medium",
        ...extra,
      });
    await task("Due tomorrow", "2026-11-12");
    await task("Was due yesterday", "2026-11-10");
    await task("Later", "2026-11-25");
    // The COO's code task, waiting on the CTO's review.
    const code = await coo.asUser.mutation(api.tasks.create, {
      featureId,
      title: "API",
      description: "",
      kind: "code",
      acceptanceCriteria: ["Works"],
      ownerId: coo.userId,
      peerReviewerId: cto.userId,
      deadline: "2026-11-30",
      priority: "medium",
    });
    await coo.asUser.mutation(api.reviews.requestPeerReview, { taskId: code });
    await logFor(t, coo.userId, "2026-11-10");

    at("2026-11-11T08:00:00Z"); // a Wednesday
    const before = (await queued(t)).length;
    expect(await t.mutation(internal.digest.hourly, {})).toEqual({ digests: 1, reminders: 0 });
    const digests = (await queued(t)).slice(before);
    const forCto = digests.find((m) => m.to === token("cto"));
    expect(forCto).toMatchObject({ title: "Your day on Cadence", url: "/my-tasks" });
    expect(forCto?.body).toBe(
      "1 task due in the next 48 hours · 1 overdue · waiting on you: 1 review · yesterday's log is missing"
    );
    // The COO logged yesterday and has nothing due or waiting: nothing to say, so no digest.
    expect(digests.find((m) => m.to === token("coo"))?.body).toBeUndefined();

    at("2026-11-11T09:00:00Z");
    expect(await t.mutation(internal.digest.hourly, {})).toEqual({ digests: 0, reminders: 0 });
  });

  test("Monday checks Friday's log; the hour follows Team rules", async () => {
    const { t, coo, cto } = await team();
    await logFor(t, coo.userId, "2026-11-06");
    await coo.asUser.mutation(api.settings.set, { key: "morningDigestTime", value: "09:00" });
    at("2026-11-09T08:00:00Z"); // Monday, 8am: not the digest's hour any more
    expect((await t.mutation(internal.digest.hourly, {})).digests).toBe(0);
    at("2026-11-09T09:00:00Z");
    const before = (await queued(t)).length;
    expect((await t.mutation(internal.digest.hourly, {})).digests).toBe(1);
    expect((await queued(t)).slice(before)).toEqual([
      expect.objectContaining({ to: token("cto"), body: "Friday's log is missing" }),
    ]);
    expect(cto.userId).toBeDefined();
  });
});

describe("daily log reminder", () => {
  test("8pm on weekdays, only for whoever hasn't logged today", async () => {
    const { t, coo, cto } = await team();
    at("2026-11-11T20:00:00Z");
    await logFor(t, cto.userId, "2026-11-11");
    const before = (await queued(t)).length;
    expect(await t.mutation(internal.digest.hourly, {})).toEqual({ digests: 0, reminders: 1 });
    expect((await queued(t)).slice(before)).toEqual([
      expect.objectContaining({ to: token("coo"), title: "Daily log", url: "/logs/write" }),
    ]);
    // Saturday: no reminder.
    at("2026-11-14T20:00:00Z");
    expect((await t.mutation(internal.digest.hourly, {})).reminders).toBe(0);
    expect(coo.userId).toBeDefined();
  });
});
