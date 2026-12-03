# Cadence

Internal task and accountability app for the four cofounders (CEO, CTO, CMO/CDO, COO). Every
task has one owner and one deadline, everyone sees everything, daily work is logged, and nothing
is done until it is verified. **Full spec: [docs/REQUIREMENTS.md](docs/REQUIREMENTS.md) — read it
before starting a phase.** What's built, screen by screen, in plain language:
[docs/FEATURES.md](docs/FEATURES.md) — **update it whenever a feature or screen changes**
(a shareable copy for the team lives at https://claude.ai/artifact/4g1pqrfLbBeWmcf8snVGrH; keep
it in step when asked).

## Stack

- **App:** Expo SDK 58 (React Native 0.88, React 19.3), TypeScript strict, Expo Router (routes in
  `src/app`). One codebase for iOS and web.
- **UI:** HeroUI Native components + Uniwind (Tailwind v4 classes via `className`). HeroUI Native
  is officially "not recommended for web"; check every new screen on web too. **Two themes:**
  black and a warm off-white (`#FEFAF3`), following the phone's dark/light setting
  (`src/global.css`). Bespoke screens (sign-in, Board, detail pages) use RN primitives + the
  shared kit in `src/components/ui/`.
- **Graphics:** `@shopify/react-native-skia` for the welcome dot animation on iOS (Skia is in Expo
  Go); the web build uses a plain 2D canvas instead (`*.web.tsx`) to avoid Skia's WebAssembly.
- **Backend:** Convex (database, functions, auth, crons). Convex Auth 0.0.96 with the
  Password provider. Stay on 0.0.x until Convex Auth 2.0 is production-ready.
- **Package manager:** bun (`bun install`, `bun add`, `bunx …`). Use `bunx expo install` for
  Expo/React Native packages so versions match the SDK.

## Folder structure

```
src/app/                 Expo Router routes
  _layout.tsx            Providers, offline banner, auth gate (Stack.Protected)
  (auth)/                welcome → sign-in / sign-up / reset-password (Forgot password?: email,
                         an admin's reset code, a new password) (signed-out only)
  (app)/_layout.tsx      Stack: loads the user, then (tabs) + pages + modal forms
  (app)/(tabs)/          Tabs: Board (index), My Tasks, Logs, Settings, Admin (admins only)
  (app)/settings/        Pages under Settings: account (profile + sign out), people/index (the
                         team grid, invites waiting, deactivated; person cards), people/invite
                         (modal: invite with a live ticket, then the code to share), team-rules
                         (the team's settings; admins change each in a SaveSheet)
  (app)/features/        new (modal), [featureId]/index (page), [featureId]/edit (modal),
                         [featureId]/people/[userId] (one person's work on the feature)
  (app)/tasks/           new (modal: admin creates / member proposes), [taskId]/index (page),
                         [taskId]/edit (modal: edit a live task, or approve a proposal)
  (app)/board/[view].tsx The Board's tile pages: due-this-week, overdue, waiting
  (app)/activity.tsx     The team's activity (from the Board's red hero tile), by day, by person
  (app)/logs/            write (modal: today's log, write or edit), [userId] (a person's logs);
                         the Logs tab itself is (tabs)/logs.tsx
src/components/          Shared UI (Screen, OfflineBanner, ErrorScreen (the signed-in
                         area's error boundary), ...)
  ui/                    The shared kit, used across screens: theme.ts (usePageColors: the
                         theme's page colours; `colors`: sticker palette; fonts, FONT_FILES,
                         STATUS_COLORS), pill-button.tsx (PillButton, PillRow), page-header.tsx
                         (PageHeader with an optional action, RoundButton), detail-page.tsx
                         (DetailPage, usePageSize, useGoBack), panel.tsx (Panel, SectionTitle),
                         task-row.tsx (TaskRow,
                         StatusPill, FeatureStatusPill), progress-bar.tsx, sym.tsx (SF Symbol /
                         Material icon), sheet.tsx (Sheet: every overlay card; SheetScrollView,
                         SheetNoSwipe, useSheet), toast.tsx (ToastProvider in the root layout,
                         useToast: "it worked" after a save), save-sheet.tsx (SaveSheet: fields,
                         then Save),
                         action-sheet.tsx (ActionSheet), use-sheet-actions.ts
                         (confirm-in-sheet), role-pill.tsx (RolePill), save-button.tsx
                         (SaveButton, after the user's "Download buttons" video: words roll Save
                         → Saving → Saved, the arrow collapses, liquid fills the disc, a check
                         draws; Skia + Reanimated; .web.tsx = SVG + GSAP; shapes in
                         save-button-shapes.ts; onDone at the latest 2.5 s after the save)
  settings/              The Settings tab: ClayRelightSettings.tsx (Native Cook's "Clay Relight
                         Settings": a Skia ray-marched clay scene relit from noon to night by the
                         Dark mode switch, crs-hero-shader.ts / crs-icon-shader.ts / crs-motion.ts /
                         crs-theme.ts; .web.tsx = flat version without Skia), use-settings-rows.ts,
                         use-sign-out.ts (signing out; phone and website)
  people/                The People page (use-people-page.tsx: its data, actions and sheets, shared
                         by the phone's page and the website's): team-grid.tsx, list-row.tsx, avatar.tsx (pastel
                         initials), person-card.tsx (the editorial card, in a Sheet),
                         stickers.tsx (SVG stickers + pen marks), person-actions.ts /
                         invite-actions.ts (what an admin can do, mirroring the server's rules),
                         invite-form.tsx + invite-ticket.tsx, reset-code-sheet.tsx (a reset code
                         just issued, shown once, with Share / Copy)
  team-rules/            Team rules: rules.ts (labels, "HH:mm" ↔ Date, who the reviewer is),
                         use-team-rules.tsx (the rules, the reviewer in words, the sheet that
                         changes one; phone and website),
                         rule-row.tsx,
                         rule-sheets.tsx (TimeRuleSheet, ReviewerSheet, LateWindowSheet; the time
                         sheet is also opened from the Settings rows), hour-picker.tsx (a team
                         time on the hour: a grid of the 24 hours, phone and web alike)
  auth/                  Signed-out UI: DotField (dots that spell "cadence"; dot-field.tsx = Skia,
                         dot-field.web.tsx = canvas, math in dot-formations.ts), DotWordmark,
                         AuthTextField, AuthFormScreen
  planning/              Forms: OptionPicker (a select in a Sheet), ChoiceChips, CriteriaEditor,
                         DateField (iOS: calendar in a Sheet with Done; .web.tsx = browser date
                         input), FeatureForm, TaskForm, useUnsavedGuard ("Discard changes?"),
                         HeaderCancel, AdminOnly, FormError, NotFound
  board/                 The Board's bento (after Native Cook's "Paddock Widget Bento"):
                         board-theme.ts (sizes in points on a 402-wide screen, ×s), pit-stop.ts
                         (the fling-out/slam-back motion, worklets), bento.tsx, bento-tile.tsx,
                         board-stats.ts, board-lists.ts (the tile pages' data), feature-feed.tsx
  feature/               The feature and person pages: feature-team.ts (who's on a feature),
                         person-work.tsx (summary card, task card with criteria), ship-sheet.tsx
                         (Mark as live: asks first, then features.markShipped)
  task/                  The task page's parts: holo-card.tsx (Skia: the tilting status card, after Native
                         Cook's "Holo Cash Card"; .web.tsx = still SVG; holo-shared.ts),
                         countdown-card.tsx + odometer.tsx (rolling digits), people-cards.tsx,
                         task-panels.tsx, criteria-list.tsx, task-actions.tsx (admin's +
                         OwnerActions), update-sheet.tsx + progress-slider.tsx (the owner's
                         update; the drag bar), extension-sheet.tsx (ask for more time),
                         extension-panel.tsx (a waiting request; the decider's buttons,
                         Withdraw for the asker), use-extension-decision.ts and
                         use-review-decision.ts (the decisions' logic, shared with the website's
                         cards so they can't drift), deciders.ts (who decides, in words),
                         review-sheet.tsx (the owner's Ask for a peer review / Submit for
                         verification: note + link), review-panel.tsx (the review card: a
                         waiting review with the reviewer's or verifier's buttons and criteria
                         to tick, Take it back (asks first); changes asked for; code approved;
                         verified, with the proof accepted),
                         verifiers.ts (who verifies, in words),
                         task-history.tsx (the task's history + comment box),
                         task-dates.ts (countdown maths), task-theme.ts (holo words),
                         task-symbols.ts, use-task-state.ts (useTaskData + taskFacts: what a
                         task page loads and what the user can do; shared by the phone page
                         and the website's panel)
  logs/                  Daily logs (Phase 5), shared by phone and website: log-days.ts (today,
                         the week's dates, useTeamWeek (7 `day` queries), markFor: logged /
                         missed / open / future / off), mark-colors.ts, use-history.ts (a
                         person's history in 4-week windows), log-form.tsx (the form modal);
                         the phone's: phone-logs.tsx (the tab), phone-person-logs.tsx,
                         phone-parts.tsx (LogBody, WeekPills, MarkPill, PersonDayRow)
  activity/              describe.ts (an activity entry as a sentence; timeAgo), activity-row.tsx
                         (one entry: avatar, sentence, comment bubble or quote),
                         use-activity-seen.ts (useActivitySince: when you last looked, frozen as the
                         page opens; moves the bookmark on open and close); the task folder's
                         extension-row.tsx lists waiting requests (Admin, My Tasks, waiting page)
  web/                   The website layout (a browser window ≥ 1000 px wide: `useIsDesktop`,
                         src/lib/use-desktop.ts): web-theme.ts (type sizes, sidebar widths, sticky),
                         sidebar.web.tsx (replaces the tab bar; an icon strip that slides open
                         over the page on hover or focus, GSAP; sidebar.tsx is the app's empty
                         stub), liquid-button.web.tsx
                         (the "liquid arrow" Open button: SVG goo filter + GSAP; .tsx = plain
                         fallback), motion.web.ts (useHoverLift, useTweenTo, useGrowIn,
                         usePressScale, useEnterFrom, usePulse, useShake, useInert, playOut, useWebReducedMotion; motion.ts
                         = no-ops), page.tsx (WebPage, Breadcrumb, ActionButton, SlidingTabs: one
                         segmented capsule (`stretch` fills the row), separate `pills`, or an
                         `underline` row with icons),
                         task-table.tsx (TaskTable), feature/web-feature.tsx (the computer's
                         feature page), person/ (one person's work on a feature, after the
                         Crextio, Polysure and AIZCRM pins: web-person.tsx, person-data.ts (the
                         work split, deadlines in order, the ring's countdown, the timeline's
                         span, what's left to deliver, how a review stands, the week of logs),
                         person-header.tsx (name, pills, big numbers, the glow), person-card.tsx,
                         person-parts.tsx (PanelCard, CardTitle, RoundButton), progress-card.tsx
                         (ProgressCard, NextDeadlineCard: the ring), task-cards.tsx,
                         deadlines-card.tsx (the timeline), deliver-card.tsx, reviewing-cards.tsx,
                         week-card.tsx), task/ (the task's side panel: web-task.tsx; its cards,
                         after the Task Management and GetDone pins: card-parts.tsx (TaskCard,
                         CardHead, QuoteBox, ProofChip, CriteriaRows, CriteriaProgress,
                         WideButton, NoteField…), task-notice.tsx, review-card.tsx,
                         extension-card.tsx, history-card.tsx (the progress chart, comments)),
                         logs/ (the computer's Logs page and a person's logs, after the
                         Tasktally pin: web-logs.tsx, web-person-logs.tsx (the same design for
                         one person), logs-data.ts (the member column, the feed's days for the
                         team or one person, tab counts), logs-controls.tsx (SearchField,
                         FilterMenu, WeekSwitch, FeedBar), logs-team-card.tsx (the "Daily
                         logs" column: tick people, or switch person), logs-feed.tsx
                         (YourDayCard, FeedDayGroup), person-logs-data.ts (week names, search
                         matching), log-parts.tsx (a log's card, task tiles)), my-tasks/ (the computer's My
                         Tasks, after the Filko, VOXIE and calendar.me pins: web-my-tasks.tsx,
                         my-tasks-data.ts (the headline, up next, waiting items, filters, calendar
                         maths), my-tasks-hero.tsx, waiting-cards.tsx, assigned-list.tsx,
                         deadline-calendar.tsx, my-proposals.tsx, working-on-bar.tsx), admin/
                         (the computer's Admin, after the PulseTrack, Crextio and Salesforce pins:
                         web-admin.tsx, admin-data.ts (the queue, work in flight, stages, going
                         live), admin-header.tsx (title, numbers, the glow), work-in-flight.tsx,
                         decision-queue.tsx, stage-funnel.tsx, going-live-card.tsx,
                         admin-cards.tsx (your card, team rules)), activity/ (the computer's
                         Activity, after the Tasktally and Activity Log pins: web-activity.tsx,
                         activity-data.ts (markers, bursts, days, tags, what's new, what waits on
                         you, people's load), people-column.tsx (PeopleColumn, PeopleChips),
                         timeline.tsx (DayBlock, TimelineEntry, SinceLine)), board-lists/ (the
                         computer's Board lists, from the Board's own Learnify pin:
                         web-board-list.tsx, lists-data.ts (urgency order, how late, the next 7
                         days, the spotlight, who has what), feature-group.tsx (a pastel card
                         of task rows), side-cards.tsx (SpotlightCard, HowLateCard,
                         NextDaysCard, WaitingKindsCard), list-cards.tsx (RequestCard,
                         EmptyCard)), settings/ (the computer's Settings, People, Team rules and
                         Account, from the phone's Clay Relight and People designs:
                         settings-frame.tsx (WebSettingsFrame: the relit Dark mode card and the
                         sections, or pills under 1180 px), relight-card.tsx, settings-parts.tsx,
                         web-reminders.tsx, web-people.tsx, web-team-rules.tsx, web-account.tsx),
                         use-hover.ts, board/ (the computer's Board, after the
                         "Learnify" Pinterest dashboard: web-board.tsx, board-header.tsx (search),
                         feature-card.tsx, coming-up-table.tsx, next-up-card.tsx, glance-card.tsx,
                         board-filter.ts (owner/status/search filters, in the browser)), auth/
                         (the signed-out pages on a computer, after the "Stated" login clip:
                         web-auth.tsx (WebAuthScreen: the mark, the form, the entrance order, the
                         loader while signing in), auth-parts.tsx (AuthField, GreenButton,
                         PlainButton, SmallLink, TypedTitle), auth-mark.web.tsx (the dot "c" on a
                         canvas: flies in once per tab, spins as the loader; auth-mark.tsx = the
                         app's empty stand-in), auth-mark-shape.ts), not-found/ (any
                         address that doesn't exist, after the "404 in space" picture:
                         web-not-found.tsx (the words, the countdown back, Stay here),
                         space.web.tsx (the sky: stars, the dotted planet, the lost dot) and
                         dots-404.web.tsx (the dotted 404), each with an empty .tsx twin for the
                         app, not-found-shape.ts)
src/constants/           theme.ts (spacing/layout/type tokens), labels.ts (enum display labels)
src/lib/                 Convex client, auth token storage, theme-preference (the Dark mode
                         switch's choice, remembered per device), error messages, hooks (useNow, useDeviceFlag for
                         per-device yes/no settings, useReduceTransparency, useAnnounce
                         (read an error out with VoiceOver), useKeyboardShown, ...), push.tsx
                         (PushRegistration: the phone's push token and opening a tapped push;
                         forgetThisPhone on sign-out; .web.tsx = nothing)
convex/                  Backend (deployed by `bunx convex dev`)
  schema.ts              All tables + indexes
  convex.config.ts       App config: typed deployment env vars (CADENCE_DEMO), read via `env`
  auth.ts                Convex Auth: Password provider, invite gate (email + one-time code),
                         inactive gate
  users.ts invites.ts settings.ts   Public functions (invites: list, create, renew (new code),
                         revoke; internal newCode for the CLI)
  passwords.ts           issueResetCode (admin: a one-time reset code for someone else),
                         resetWithCode (signed out: email + code + new password; signs them out
                         everywhere), internal newResetCode (CLI)
  push.ts                savePushToken / clearPushToken (the signed-in phone), internal send
                         (Expo's push service; forgets phones Expo says are gone), forgetTokens
  features.ts            list, get, create, update, markShipped (admin; from Internal testing);
                         internal rollUpStages (CLI, once per deployment)
  reviews.ts             requestPeerReview + submit + withdraw (owner), decidePeerReview (the
                         peer reviewer), verify (verifiers: loadDeciders), forTask (history +
                         what you can do), waiting (yours to review or verify)
  tasks.ts               board (filters; unshipped features unless one is picked), waitingCount,
                         get, mine, proposals, create, update (admin),
                         propose (anyone), approveProposal, declineProposal (admin),
                         postUpdate (owner: status, progress, note)
  extensions.ts          request (owner), decide (admins; the admin task reviewer for an
                         admin's own task), withdraw (the asker), forTask (with canRequest),
                         pending (all waiting, with canDecide)
  comments.ts            add (anyone; no edit/delete: part of the record)
  activity.ts            feed (paginated; `kind` (lib/activityKinds.ts) and `aboutMe` filters;
                         invites hidden from members), forTask (a task's history), seen + markSeen
                         (each person's "last looked" bookmark, `activitySeen`; the count of
                         others' changes since, capped at `ACTIVITY_LIMITS.unseenCap`), lastActive
  overdue.ts + crons.ts  flag: hourly job that sets tasks.overdueSince once a deadline passes
  digest.ts              hourly (cron, a minute past each hour): the morning digest at its
                         hour, the weekday log reminder at its (Team rules times are whole hours)
  dailyLogs.ts           save (your log for today; edits until the day ends), day (the team on
                         one date), range (one person's logs + missed days, ≤ 62 days),
                         linkableTasks; internal recordMissed (cron, hourly; last 2 days)
  seed.ts                Internal seed mutation (CLI only); prints each new invite's code
  demo.ts                Dev-only: demo:seed / demo:clear (demo data, with the reviews behind
                         tasks in review; a re-run tops up logs and reviews), demo:setRole (make an
                         account admin or member) (CLI only; refuse to run unless the deployment
                         has CADENCE_DEMO=on)
  lib/                   Server helpers: auth (permissions), accounts, settings, activity,
                         validators (enums), errors, constants, dates (EVERY date helper:
                         GMT days, "Fri 14 Nov", "in 3 days"; shared with the app),
                         inviteCodes (shared with the app), tasks (task rules), views (shapes
                         sent to the app), extensions (who decides), lateRule (the late rule;
                         shared with the app), reviews (review rules, rollUpFeature)
  tests/                 Vitest + convex-test
  test.setup.ts          Test helpers (never deployed: two dots in the name)
assets/fonts/            Montserrat (5 weights) and Anton (the holo card's wordmark), SIL OFL —
                         licences alongside; loaded in the root layout with expo-font
scripts/                 generate-auth-keys.mjs, generate-route-types.mjs
docs/                    Requirements
```

Aliases: `@/…` → `src/…`, `@convex/…` → `convex/…` (e.g. `@convex/_generated/api`).

## Conventions

**Backend (Convex)** — also read `convex/_generated/ai/guidelines.md` (see bottom of this file).

- **Permissions live in Convex functions, never only in the UI.** The first line of every public
  query/mutation is `requireUser(ctx)` or `requireAdmin(ctx)` from `convex/lib/auth.ts`
  (`users.me` is the one exception: it uses `getCurrentUser` so it can report a deactivated
  account). Use `requireAssignableUser(ctx, id)` before giving anyone work. Never take a user ID
  argument as proof of identity.
- **Roles:** `admin` | `member`; any number of admins. **Titles are free text** — never branch on
  "CEO"/"COO" etc. Team rules (who verifies admin-owned tasks, digest times, the late-extension
  window) live in the `settings` table, described in `convex/lib/settings.ts`.
- **Errors users may see:** `throw appError(code, message)` (`convex/lib/errors.ts`). The app
  shows `message` via `getErrorMessage` (`src/lib/errors.ts`). Plain `Error`s are hidden in prod.
- **Enums:** union-of-literal validators in `convex/lib/validators.ts`, snake_case values; add
  display labels in `src/constants/labels.ts`.
- **Audit:** every mutation that changes data calls `logActivity` (`convex/lib/activity.ts`).
  Deadlines, reviews, verifications and logs are never deleted.
- **Time:** points in time are ms timestamps; calendar dates are `"YYYY-MM-DD"` (GMT). A deadline
  picked as a date is stored as the end of that day in GMT. No `Date.now()` inside queries.
  Count days by GMT calendar day (`calendarDaysBetween`, `relativeDay` in `convex/lib/dates.ts`),
  never by dividing a time difference by 24 hours.
- **Queries:** use indexes (`by_a_and_b` naming), bounded reads (`.take(n)`/pagination), and the
  table-name forms `ctx.db.get("table", id)` / `patch` / `delete`.
- Emails are stored trimmed + lower-case (`normalizeEmail`).
- **Sign-up** needs the invited email **and** its one-time code (`convex/lib/inviteCodes.ts`),
  before the invite's `expiresAt` (`INVITE_DAYS`). Every refusal — no invite, wrong or expired
  code, already registered — shows the same `INVITE_REJECTED_MESSAGE`, so sign-up never reveals
  who is invited. An email that already has an account is refused before Convex Auth sees the
  sign-up (`refuseSignUpForExistingAccounts`, convex/auth.ts): the library would otherwise check
  the password there with no attempt limit and sign the person in on a match. It wraps the
  provider's `options.authorize` (a library internal): re-run convex/tests/auth.test.ts after any
  Convex Auth upgrade. Codes are cleared once used and never written to the activity log; never
  set `AUTH_LOG_LEVEL=DEBUG` on prod (the library would log the sign-up profile, code included).
  Deactivating someone ends every session they had (newest first; the rest by
  `users.finishSigningOut`). The team time zone can't be changed from the app (dates are GMT).
- **Password reset** (Phase 7, the user's call: no email): an admin issues a one-time code
  (`passwords.issueResetCode`: not for themselves, a deactivated person, or someone who never
  signed up); only its SHA-256 is stored (`passwordResets`), one live code per person, valid
  `RESET_CODE.hours` (24) with `RESET_CODE.attempts` (5) wrong tries. `resetWithCode` is the one
  public function besides sign-in with no caller to check (the code is the proof): it counts a
  wrong try in `useResetCode` by returning null rather than throwing (a throw would roll the
  count back), refuses every failure with the same `RESET_REJECTED_MESSAGE`, sets the password
  with Convex Auth's `modifyAccountCredentials` (which skips `validatePasswordRequirements`, so
  the length is checked here) and ends every session (`revokeUserSessions`). Activity entries
  (`user.password_reset_issued`, `user.password_reset`) never hold the code and only admins see
  them (`activity.feed`). CLI fallback: `passwords:newResetCode`.
  The repos are public: never commit secrets, real emails or deployment names/URLs.
- **Ids from URLs:** queries that take an id from a route (`tasks.get`, `features.get`) accept
  `v.string()` and use `ctx.db.normalizeId`, returning null for a bad id instead of throwing.
- **Tasks:** `kind` (code/design/content/operations/other); code tasks need a peer reviewer who
  isn't the owner. Proposals (`status: "proposed"`) have no owner/deadline until an admin approves
  them (→ `"todo"`, `originalDeadline` set) or declines them (→ `"declined"` + `declineReason`,
  kept, never on the board). All task-plan rules live in `validateTaskPlan` (`convex/lib/tasks.ts`):
  active owner/reviewer, ≥1 acceptance criterion, deadline not past and ≤ the feature's. A
  feature's deadline can't move before its latest task deadline. Shipped features take no new work.
  `tasks.update` also refuses: a plan change while the task is in peer review, submitted or
  verified (`isPlanLocked`, `convex/lib/validators.ts`, shared with the app), and any deadline
  change on a task an admin owns (before or after the edit): that's for requests for more time.
  A started task (`hasStarted`: past to do, any progress, or overdue) moved later needs
  `deadlineChangeType` and gets `isLateExtension`, like an approved extension; earlier, or while
  still planning, is free.
- **Progress (Phase 4):** only a task's owner posts updates (`tasks.postUpdate`): status between
  to do / in progress / blocked (blocked needs a note), progress 0–100, while the task is in their
  hands (`isOwnerWorking`: those three + changes requested). **Extensions:** the owner asks
  (one pending at a time, a later date, a reason, scope change / other); admins decide, but on an
  admin-owned task the admin task reviewer does, or the other admins when the reviewer can't
  (none set, deactivated, or it's their own task), and nobody decides their own (`loadDeciders`,
  `convex/lib/extensions.ts`); asking is refused when nobody could decide (`hasDecider`). Approving needs the request to come from the current owner, the task in their
  hands and the feature unshipped; it moves the deadline (the original is kept), moves the
  feature's too if the date is later, clears `overdueSince` and applies `isLateExtension` with the
  window saved on the request (`convex/lib/lateRule.ts`; `countsAsLate` never goes back to
  false). A change of owner closes any waiting request (status `withdrawn`). Members never see
  the email of a person a setting names before they joined (`hidePendingEmail`).
- **Daily logs (Phase 5):** one per person per GMT day (`dailyLogs`), written for **today only**
  (the app sends the date it shows; an ended day is refused as locked) and only your own. Edits
  until the day ends (at most `DAILY_LOG_LIMITS.edits` = 50 edits: each is an activity entry),
  then locked; never deleted. Weekdays: `done` required, `next`, `blockers`, up to 20 linked
  tasks (`canLink`: live tasks you own or peer-review, verified ones included; a log keeps tasks
  it already links). `linkableTasks({ date })` offers open ones plus those verified that day.
  Weekends: one line, no tasks, never missed. `recordMissed` (cron, hourly at :10) checks the
  last `MISSED_LOOKBACK_DAYS` (2) ended weekdays and writes a `missedDays` row and a
  `dailyLog.missed` activity entry (no actor) for each person with no log, skipping their join day
  and any day they were deactivated for (spans read from the `user.deactivated`/`reactivated`
  activity entries); it never records a day twice, so a missed run is made up. A missed day can
  never be logged afterwards. Limits: `DAILY_LOG_LIMITS` (`convex/lib/constants.ts`); weekday
  maths: `isWeekendDate`, `addDays` (`convex/lib/dates.ts`).
- **Peer review & verification (Phase 6):** each request is a `verifications` row (stage
  `peer_review` or `verification`), pending until decided or taken back (`withdrawnAt`); one
  pending per task. The owner asks (from to do / in progress / changes requested, never blocked):
  a code task goes to its peer reviewer, who approves (→ in progress) or sends it back with a
  reason (→ changes requested); the owner then submits any task with a note (required) and a link
  (`cleanProofUrl`: parsed with `URL`, http(s) only, no user name/password, no spaces or hidden
  characters, stored as `URL.href` so a look-alike host shows as punycode; the app re-checks the
  scheme before opening; **links only**, no screenshots, the user's call 14 Nov), which
  sets progress to 100% (the button isn't held back until 100%; changes asked for leave the
  progress alone; the user's call 14 Nov). A code
  task needs a peer approval since changes were last asked for (`hasCurrentPeerApproval`, by
  request order), given by its **current** peer reviewer on a request from its **current** owner
  (a new owner or reviewer means a new review), so a verifier's changes send it back through peer
  review. Verifiers = `loadDeciders` (the extensions rule); verify needs every criterion ticked
  (`criteriaMet`, stored with a copy of the criteria as they were, `criteria`, since the plan can
  change once sent back) and sets progress 100 + `verifiedAt`, and closes a request for more time
  still waiting (status withdrawn); changes need a reason. Submitting is refused when nobody could
  verify. The owner can `withdraw` a pending request (→ in progress), at most
  `REVIEW_LIMITS.takeBacksPerTask` (50) times per task (`takeBacksLeft`; asking is never refused,
  so a task can always reach a decision); an admin can too when a pending peer review's reviewer
  has been deactivated (`canTakeBack`: the way out, since the plan is locked while in review;
  asking is refused, and `canAskPeerReview` is false, while the reviewer is deactivated). A task's
  reviews are read newest first (`loadReviews`, `by_taskId`, the newest `readWindow`); `waiting`
  reads only real pending rows (`by_stage_and_decision_and_withdrawnAt`). Once a task has had a
  review request, the admin who owns it (or is taking it on) can't change its kind, peer reviewer
  or criteria in `tasks.update` (another admin can; the owner may replace a deactivated
  reviewer). **Feature stages roll up** (`rollUpFeature`, called
  after every task status change, its entry tagged with that task): Planned → In progress when a
  live task starts; → Internal testing when all are verified; back if not; Shipped only by
  `features.markShipped` (admin, from Internal testing, once no proposal waits on the feature; it
  rolls the stage up first, so a stale saved stage can't ship unverified work).
  `features:rollUpStages` (CLI) brings older features in line, once per deployment.
- **Pushes (Phase 7):** a mutation queues them with `queuePush` (convex/lib/push.ts) after its
  change; `push.send` delivers them after the mutation commits, so a failed change sends
  nothing. Only active people with a phone (`users.pushToken`, one per person; a token moves to
  whoever registered it last; cleared on sign-out and deactivation) get one, never the person who
  caused it. The moments (the user's list): a task's new owner and new peer reviewer
  (`pushNewPeople`: create, update, approveProposal); peer review requested; code approved or
  sent back; ready to verify (to `decidersOf`: the verifiers); verified or changes asked for; a
  request for more time (to its deciders) and its decision; a new proposal (to admins) and its
  decision. Silent: a request taken back or closed by Cadence. **Scheduled** (`digest.hourly`, a
  minute past each hour): the morning digest at its hour (due in 48 h and overdue, only tasks in the
  owner's hands; everything waiting on them; on weekdays a missing last-weekday log, Monday →
  Friday; nothing to say, nothing sent) and the weekday log reminder at its (no log today; not
  on the join day). Each carries `url` (`/tasks/<id>`, `/my-tasks`, `/logs/write`),
  which the app opens when it's tapped. Saving a token writes no activity entry (device
  plumbing, not team data); nor does `activity.markSeen` (a personal bookmark). The phone needs the EAS project id (`extra.eas.projectId`) to get a
  token; without it nothing registers. iOS first.
- **Activity entries about a task carry `taskId`** (its changes, comments, extension requests,
  a feature moved by its extension), which is how `activity.forTask` finds them. Comments are
  read from the activity log, not the `comments` table.

**App**

- **Theme switch:** Settings → Dark mode overrides the phone and is remembered on the device
  (`src/lib/theme-preference.ts`: `chooseTheme`, `applySavedTheme` at start-up, `useIsDarkTheme`).
  It goes through Uniwind (`Uniwind.setTheme`), so read the current theme with `useUniwind()` /
  `usePageColors().scheme`, never React Native's `useColorScheme` (that's the phone, and on web it
  ignores the switch).
- **Themes:** every colour that changes with the theme is a HeroUI variable in `src/global.css`
  (light `#FEFAF3` page / black text; dark black page / `#FEFAF3` text; plain hex only). Use
  classes (`bg-background`, `text-muted`, `bg-surface`) or, for inline styles,
  `usePageColors()` (`src/components/ui/theme.ts`). Never hard-code page black/white. Sticker
  colours (Board tiles, status pills, pastel cards, the holo card) stay the same in both themes,
  with ink that passes 4.5:1 on them.
- Tab screens use `Screen` (safe area, scroll, max width for web) and HeroUI components; lists of
  tasks use the shared `TaskRow`; section headings `SectionTitle`; buttons on bespoke screens
  `PillButton` (`primary` / `secondary`).
- Never import `convex/auth.ts`, `@convex-dev/auth/server` or other server-only modules into
  `src/` — Metro can't bundle them. Shared constants go in `convex/lib/constants.ts`.
- Read env vars as `process.env.EXPO_PUBLIC_…` (dot notation). No secrets in `EXPO_PUBLIC_*`.
- **Worklets** (`"worklet"` functions for Reanimated/Skia): define each one _before_ any worklet
  that calls it. The worklets Babel plugin turns them into `const`s that capture dependencies
  when defined, so a forward reference crashes at load ("Cannot access … before
  initialization") — on iOS and web alike.
- Animations must respect Reduce Motion (`useReducedMotion()` on native,
  `prefers-reduced-motion` on web).
- Don't call `Date.now()` during render (React Compiler lint rule): use `useNow()`
  (`src/lib/use-now.ts`), which also re-renders each minute so "Overdue" labels stay current.
- **Errors:** `src/app/(app)/_layout.tsx` exports an `ErrorBoundary` ("Something went
  wrong" with Try again / Back to the Board) and anchors the stack on `(tabs)`, so pages opened
  straight from a link or a web refresh still have somewhere to go back to. After a save, forms
  go back if they can, else replace with the page they edited.
- Navigate with typed hrefs, e.g. `router.push({ pathname: "/tasks/[taskId]", params: { taskId } })`.
  Route types live in `.expo/types/router.d.ts`; **on Windows the dev server's watcher writes
  them wrong for files added while it runs** — `bun run typegen` (or a dev-server restart) fixes
  them, and `bun run typecheck` runs it first.
- Selects use `OptionPicker` (a `Sheet`), not HeroUI's Select, so they work on web too.
- **Overlays:** every overlay card is a `Sheet` (`src/components/ui/sheet.tsx`). Mount it to open
  it; it rises over the page, which blurs (expo-blur) and dims; swipe down, a tap outside or back
  closes it with the same exit, then `onClose` unmounts it. Scrolling content goes in
  `SheetScrollView` (a swipe scrolls first, then moves the card); a control that is dragged
  itself (a wheel picker) goes in `SheetNoSwipe`; content closes it with
  `useSheet().close` and locks it with `setLocked(busy)` while saving. Ask "are you sure?"
  inside the sheet (`useSheetActions`), never with an `Alert` over it (iOS won't show an alert
  over a closing modal). Reduce Motion: fade; Reduce Transparency: plain dim.
- **Navigation motion:** pushed pages keep the native push and swipe back (from anywhere on iOS
  26); form modals are native iOS sheets (swipe down; `useUnsavedGuard` blocks the swipe and
  asks when there are changes); signing in/out cross-fades (root stack `animation: "fade"`);
  tabs shift (`animation: "shift"`, none with Reduce Motion). Web stacks don't animate.
- On web, inline `pointerEvents: "box-none"` is ignored (not CSS): put it in a `StyleSheet`.
- **Keys on web Pressables** (`src/components/web/web-theme.ts`): React Native Web presses only a
  role "button" on Space, so a checkbox, radio or tab spreads `pressOnSpace(press)`; a
  role "link" Pressable is a `<div>` that Enter never clicks, so it spreads `pressOnEnter(press)`
  (every link on the website does, only while it is live where it can be disabled; the phone
  layout's links, also shown in a narrow browser window, don't yet).
- **Forms** (modals): `HeaderCancel` (an ✕, the user's choice 14 Nov) top left; `useUnsavedGuard(initial, values)` asks before
  discarding changes (Expo Router's `usePreventRemove`; call `markSaving()` before saving);
  errors show above the save button.
- **Feedback:** every save that succeeds confirms it with `useToast()` ("Update posted",
  "Request approved…"; short, past tense, no "successfully"). Errors stay where they can be
  fixed (the form, the card). Inside a Sheet, call it once the save is done: on iOS the closing
  card sits above the toast. A date field inside a Sheet uses `DateField inline` (a sheet opened
  from a sheet sits badly on iOS).
- **Offline:** Convex holds a mutation or action made offline until the connection is back, so it
  never fails, it spins. `SaveSheet` and `useSheetActions` (ActionSheet, person card) refuse a
  save while `useIsOffline()` with `OFFLINE_SAVE_MESSAGE`, and never lock a sheet offline; an
  action that needs no server (Share, Copy) sets `local: true`. Sign out does the same. Offline at
  start-up the splash gives way to `LoadingScreen` ("Waiting for a connection"); a page's
  `PageLoading` takes `onBack` so it keeps a way out. Every query's `undefined` is a loading
  state, and a page with several queries waits for all of them (no sections popping in).
- **Errors read aloud:** a form or card that shows an error also calls `useAnnounce(error)`
  (VoiceOver; `accessibilityLiveRegion` is Android-only), the auth screens included.
- **The Board**: Montserrat stickers on the theme's page (`src/components/board/`). Bento tile
  sizes are reference points
  multiplied by `s = width / 402` (capped at 520 wide). Read Reanimated shared values with
  `.get()` / `.set()` (React Compiler friendly). The pit stop plays once when the Board first
  loads and when the feed is pulled past its top (iOS overscroll); Reduce Motion turns it off.
- **The website layout** (`useIsDesktop()`: web and ≥ 1000 px; phones and the iPhone app are
  unchanged): `(app)/_layout.tsx` puts the `Sidebar` beside the stack and hides the tab bar; form
  screens open as dialogs (`Screen`'s `dialogTitle`; `transparentModal` keeps the page visible);
  a `Sheet` becomes a centred dialog; the Board route renders `WebBoard`, the My Tasks route
  `WebMyTasks`, the Admin route `WebAdmin`, the Activity route `WebActivity`, the Board lists route (`board/[view]`) `WebBoardList`, the Settings tab `WebReminders` and
  its pages `WebPeople`, `WebTeamRules`, `WebAccount` (one frame, `WebSettingsFrame`), the feature route `WebFeature`, its person route (`features/[featureId]/people/[userId]`) `WebPerson`, and the task route (also a `transparentModal`
  there) `WebTaskPanel`, a side panel over the page it was opened from. The signed-out routes
  render `WebAuthScreen` (each keeps its own sign-in logic and passes its fields in), and
  `+not-found` renders `WebNotFound`. A list of many small
  pieces (a calendar's days, table rows) reads `usePageColors()` once and passes the colours down:
  the hook reads 16 CSS variables, which adds up across 40 cells. The sidebar keeps a 64 px strip in the layout and slides open
  **over** the page while hovered or focused (the user's choice, 14 Nov), so the page never
  reflows. Layout breakpoints read the **window** width, never the sidebar's, and sizes are
  percentages/flex. Don't drive layout from `onLayout` (it re-renders React on every frame of a
  slide). **Web motion uses GSAP** (`gsap`, the user's choice), only in
  `*.web.ts(x)` files with a plain `.ts(x)` twin for the app, so GSAP never reaches the iPhone
  bundle (check the iOS export). On the web a React Native view's ref is its DOM node, which GSAP
  animates; once GSAP owns a style (a width, a transform, a shadow), React's style gives only its
  starting value and must not change it. One `gsap.context()` per component, reverted on
  unmount; start motion in the event handler, not after React re-renders; prefer ease-outs (an
  ease-in-out's slow start reads as lag). Every web screen must feel interactive: hover, focus
  and press states that ease in, never snap. Reduce Motion: read it with `useWebReducedMotion()`
  (`./motion`), never Reanimated's hook directly, and set the end state at once when it's true.
  **For now it's always false** (`RESPECT_REDUCE_MOTION_ON_WEB`, motion.web.ts): the user asked
  to see every animation in full while reviewing (11 Nov); see Open decisions.
- **The feature, person, task and tile pages** hide the stack header and use `DetailPage` +
  `PageHeader` (back button, then the title; the task and person pages' grey line links to the
  feature). A feature's progress is
  `featureProgress` (`board-stats.ts`): the average of its live tasks' progress (verified = 100)
  plus the verified count. The Board's "next up" is the unshipped feature with the nearest
  deadline (else the most overdue) and opens the feature page. Countdowns tick with
  `useNow(1000)` inside `CountdownCard` only, so the rest of the page (and the Skia holo card)
  doesn't re-render every second.
- Prettier formats; ESLint (Expo + Convex + Prettier rules) must pass.

## Definition of done (before every commit)

After every milestone, sprint, phase or batch of fixes, run a **strict full audit of the whole
system** (not just the changed files), then commit only if all of it is clean. If anything fails
or conflicts, don't commit: report it, fix it or ask. Push only when asked (to `origin`).

1. **Checks:** `bun run typecheck` (route types, app, backend), `bun run lint`,
   `bunx prettier --check .`, `bun run test`, `bunx expo-doctor`, and production builds:
   `bunx expo export --platform ios` and `--platform web` (to a temp folder).
2. **Dependencies:** `bun audit`: no new critical/high advisories in what ships in the app.
3. **Secrets:** scan the diff for keys, tokens, real email addresses and deployment names/URLs
   (the repos are public).
4. **Shaders:** if a Skia shader changed, compile it with CanvasKit (`node_modules/canvaskit-wasm`).
5. **Review the diff:** every public Convex function checks the caller first; data changes call
   `logActivity`; no page colours hard-coded (theme tokens / `usePageColors`); Reduce Motion and
   accessibility labels kept; web still works without Skia (`.web.tsx`).
6. **Docs in step:** `docs/FEATURES.md`, this file, and the shared guide when asked.
7. **No conflicts:** `git merge-tree --write-tree origin/main HEAD` exits 0 (merges cleanly).
8. **Report honestly:** what was verified, and what only an iPhone can confirm.

At the end of a phase, also run a full audit like the 9 Nov one (backend, app code, navigation and
UX, security) and write the findings up before moving on.

## How to run

**First-time setup**

1. `bun install`
2. `bunx convex dev` → log in, create/select the project. Writes `.env.local`
   (`CONVEX_DEPLOYMENT`, `EXPO_PUBLIC_CONVEX_URL`). Leave it running.
3. Auth signing keys (once per deployment): `node scripts/generate-auth-keys.mjs` then
   `bunx convex env set JWT_PRIVATE_KEY --from-file .auth-keys/jwt_private_key.txt` and
   `bunx convex env set JWKS --from-file .auth-keys/jwks.json`, then delete `.auth-keys/`.
   Add `--prod` for production.
4. Seed invites + default settings (PowerShell; args are JSON5 so single quotes work):
   ```
   bunx convex run seed:run "{invites:[{email:'coo@example.com',title:'COO',role:'admin'},{email:'ceo@example.com',title:'CEO',role:'member'}], adminTaskReviewerEmail:'ceo@example.com'}"
   ```
   Safe to re-run; existing users/invites/settings are skipped. The result lists each new
   invite's **one-time code**: send each person theirs (codes expire after 14 days). A pending
   invite without a code (made before codes existed), or a lost/expired code:
   `bunx convex run invites:newCode "{email:'coo@example.com'}"`, or New code on Settings → People.
   A forgotten password when no admin can sign in to issue a reset code:
   `bunx convex run passwords:newResetCode "{email:'coo@example.com'}"` (prints a one-time code
   for Forgot password? on the sign-in screen; otherwise an admin uses Reset password on People).
5. Optional, **dev only**: demo data so the Board has something to show. Switch it on for the
   dev deployment once: `bunx convex env set CADENCE_DEMO on` (never on prod; without it both
   commands refuse). Then `bunx convex run demo:seed` (3 demo people with `@demo.cadence.test`
   emails and no login, 3 features titled "Demo: …", 12 tasks across every status, spread over
   real users too) and `bunx convex run demo:clear` to remove it (only features a demo person
   created; the activity log is kept; it refuses while no real account is an active admin, or
   while real work or the reviewer rule points at a demo person). To try the app as an admin or a member:
   `bunx convex run demo:setRole "{email:'you@example.com',role:'admin'}"` (and back with
   `role:'member'`).
6. Once per deployment after Phase 6 arrives: `bunx convex run features:rollUpStages` (moves
   each unshipped feature to the stage its tasks are at; before Phase 6 nothing moved a feature
   on). Safe to re-run. Add `--prod` for production (ask first).

**Daily**

- `bun run convex` — Convex dev server (pushes `convex/` on save, regenerates `_generated`).
- `bun start` — Expo dev server; `w` for web. `bun run web` opens web directly.
- iOS: no Mac on the main dev machine, so no iOS Simulator. Use Expo Go (App Store, SDK 58) on
  an iPhone on the same Wi-Fi: sign in to the **same Expo account** in Expo Go and in the CLI.
  On Windows, `expo login`'s browser flow crashes (its `start` command splits the URL at `&`),
  so use `bunx expo login --no-browser`. If the phone can't connect, `bunx expo start --tunnel`.
- `bun run test` (Vitest + convex-test), `bun run lint`, `bun run typecheck`, `bun run format`.

## Phases

- [x] **Phase 1 — Foundation:** Expo (iOS + web) + Convex, schema for all tables, Convex Auth
      (email + password, invite-only), admin/member roles, permission helpers, settings, seed,
      app shell with tabs, offline banner, welcome screen (dots spell "cadence"). Real invites
      seeded on dev; real sign-up done; runs on iPhone via Expo Go. Branch `cadence-phase-1`.
- [x] **Phase 2 — Features & tasks:** create/edit features and tasks with acceptance criteria
      (admin, web + phone), proposals + approval, owner/peer reviewer/deadline, shared board with
      filters, task detail. Branch `cadence-phase-2`; the bento Board + demo data on
      `cadence-phase-2-boardscreen`; the black task page on `cadence-phase-2-taskscreen`; the
      black feature + person pages and the feature "next up" on `cadence-phase-2-featurescreen`.
      _Audit fixes: batches 1–3 on `cadence-phase-2-hardening`, `-themes`, `-fixes`._
      _Ticked 11 Nov: walked through by an admin (a demo admin account) and a member on iPhone
      and web, every check passed (walkthrough fixes on `cadence-phase-2-4-walkthrough`)._
- [x] **Phase 3 — Settings:** the Settings tab built from Native Cook's "Clay Relight Settings"
      block (`src/components/settings/`): the Dark mode switch is the app theme (overrides the
      phone, remembered per device); five rows (Notifications, Daily log reminder, People, Team
      rules, Account & security) with clay icons; Account page (profile, sign out). Branch
      `cadence-phase-3-settings-screen`. People page (team grid, editorial person cards, invites
      with codes to share, roles, deactivate) and every overlay as a swipe-to-close Sheet over a
      blurred page: `cadence-phase-3-peoplescreen`. Team rules page (admin task reviewer,
      digest/reminder times (a time wheel then; whole hours since Phase 7), read-only time zone, late window) and the
      Notifications / Daily log reminder time sheets: `cadence-phase-3-teamrulesscreen`.
      End-of-phase audit done 10 Nov (System audit doc, "Phase 3 audit" tab); fixes on
      `cadence-phase-3-audit`, also brought into `cadence-phase-4`. _Ticked 13 Nov: iPhone
      checks 10 Nov, member walkthrough 11 Nov, re-check 13 Nov passed except the page blur
      behind a card on iPhone (it dims but stays sharp), parked by the user (see Open
      decisions)._
- [x] **Phase 4 — Progress & extensions:** owners' updates (status, a drag bar for progress, a
      note; blocked needs one), comments and each task's history, the hourly overdue flag,
      requests for more time (admins decide; the admin task reviewer for an admin's own task, or
      the other admins when the reviewer can't; withdraw) with the late rule, direct deadline
      moves judged by the same rule, the Activity page (from the Board's red tile), and requests
      on the Admin tab, My Tasks and the waiting tile. Branch `cadence-phase-4` (includes Phase
      3's audit fixes); end-of-phase audit in the System audit doc's "Phase 4 audit" tab.
      _Ticked 11 Nov: walked through by an admin and a member on iPhone and web, every check
      passed; the team's notes (confirmations after saves, the "Ask for more time" button and
      calendar, the red tile now "team activity") fixed on `cadence-phase-2-4-walkthrough`._
- [x] **Phase 5 — Daily logs:** weekday log form, weekend one-liner, history, missed weekdays;
      the Logs tab with its website design too. Branch `cadence-phase-5` (from `main`, 13 Nov).
      _Server rules, `missedDays` and the nightly job; the Logs tab (phone) and page (website),
      a person's logs, the log form, "Daily logs" on People cards. End-of-phase audit done 14 Nov
      (System audit doc, "Phase 5 audit" tab); fixes on `cadence-web-sidebar` (which also holds
      the hover sidebar). Ticked 14 Nov: the user checked the Logs screens and the phone's save
      button on iPhone, and they passed._
- [x] **Phase 6 — Peer review & verification:** peer review for code tasks, submit with proof,
      verification queue (admin task reviewer for admin-owned tasks), feature status rollup.
      Branch `cadence-phase-6` (from `cadence-web-sidebar`, 14 Nov). _Server rules
      (`convex/reviews.ts`, `lib/reviews.ts`, `features.markShipped`); the review card and the
      owner's ask/submit sheet on the task page (phone and website panel), Reviews waiting on
      you (My Tasks), To verify and Ready to go live (Admin), In review on the waiting page, Mark
      as live on the feature page. Links only as proof for now (the user's call). Ticked 14 Nov:
      the user checked the review screens on iPhone and the owner's side on the website; the
      end-of-phase audit is in the System audit doc's "Phase 6 audit" tab, its fixes on this
      branch._
- [ ] **Phase 7 — Notifications & release:** push tokens, immediate pushes, digest + reminder
      crons, empty/loading/error states, EAS build to TestFlight, web deploy. Branch
      `cadence-phase-7` (from `main`, 14 Nov). _The user's decisions (14 Nov) are below under
      "Phase 7 decisions"._

## Open decisions (carry forward)

- **Reduce Motion on the website is off for now** (the user's call, 11 Nov, to review the motion
  in full): `RESPECT_REDUCE_MOTION_ON_WEB = false` in `src/components/web/motion.web.ts`. Set it
  back to `true` before release (Phase 7) so the sidebar, cards and buttons honour it again. The
  iPhone app is unaffected.
- **The page blur behind a card doesn't show on iPhone** (parked by the user, 13 Nov): cards
  open, dim the page and close as they should; the page just stays sharp. Three tries on
  `cadence-phase-2-4-walkthrough` didn't fix it (blur strength as React state, the blur created on
  the Modal's `onShow`, a tiny intensity nudge once the card settles). Likely cause: expo-blur's
  iOS view applies its blur in `draw(_:)`, which UIKit skips while the view is 0×0 and doesn't
  repeat once it's sized; expo/expo PR #52291 (merged 26 Oct) moves it to `layoutSubviews`, but
  it isn't in expo-blur 58.0.6, the version Expo Go ships. Revisit when a release has it, or
  with the Phase 7 dev build; web is fine.

- **Known HeroUI-on-web issue:** in the web dev build, HeroUI's `Button` logs
  `[colorKit.RGB] … default color "black" will be used` (its JS colour parser can't read the
  `lab()`/`color-mix()` values theme variables resolve to on web), so the press highlight is
  black. Cosmetic, web-only; iOS is unaffected. Revisit if HeroUI adds web support.
- **Proof is links only** (the user's call, 14 Nov): no screenshot or file upload yet, though
  REQUIREMENTS.md still lists them. `verifications.proofStorageId` is kept, unused, for when
  uploads come.
- **Phase 7 decisions** (the user's answers, 14 Nov, from the loose-ends review):
  - _App identity:_ "Cadence" on the phone, bundle ID `com.xolace.cadence`, scheme `cadence`
    (set in `app.json`).
  - _Production:_ a **fresh** Convex production deployment with real invites; the team signs up
    again there. Dev stays the playground (demo data and all); never `CADENCE_DEMO` on prod. How
    to run gets a production section (`convex deploy`, JWT keys with `--prod`, `seed --prod`,
    the Convex URL for the EAS and web builds).
  - _Digest and reminder times:_ **whole hours only** (the Team rules picker offers hours; one
    hourly cron checks whose hour it is; no "sent" table).
  - _Pushes:_ the spec's list (assigned; review or verification requested; verified or changes
    requested; extension or proposal decided) **plus** being named a task's peer reviewer, "your
    code was approved", a request for more time (to whoever decides it) and a new proposal (to
    admins). Silent: a request taken back, or closed by Cadence.
  - _8am digest:_ "waiting on you" counts everything (reviews and verifications, requests for
    more time you decide, proposals for admins); Monday checks Friday's log; the overdue list
    is tasks still in the owner's hands (not in review or submitted).
  - _Setup:_ `expo-notifications` and `expo-device` approved (`bunx expo install`); an EAS
    project; the website on **EAS Hosting** (`eas deploy`, which serves every path to the app).
    `users.pushToken` holds one device per person, cleared on sign-out and deactivation.
  - _Website layouts:_ My Tasks, Admin, the waiting page and Activity get website designs in
    Phase 7 (ask the user for references per screen first). All built 1 Dec, one commit each on
    its own screen branch, stacked; `cadence-phase-7` was then fast-forwarded to hold them all
    and the screen branches were deleted (the user's call). My Tasks (`daba36c`): from the
    user's Filko, VOXIE and calendar.me pins. Admin (`c95f391`): from their PulseTrack, Crextio
    and Salesforce pins. Activity (`e63a1c8`): from their Tasktally and Activity Log pins, plus
    "new since you last looked" (the sidebar count), a "N new" pill, About me and last active
    (their asks after the mockup). The Board lists, waiting page included (`729f702`): from the
    Board's own Learnify pin (the user's choice, no new references). The Settings group
    (Settings, People, Team rules, Account; `6116f4a`): from the phone's own Clay Relight and
    People designs (the user's choice). The task panel's cards (notices, more time, the review,
    the history) come from the user's Task Management and GetDone pins, on
    `cadence-phase-7-taskcardsscreen` (`c6d9316`). A person's work on a feature comes from their
    Crextio, Polysure and AIZCRM pins, with what the mockup added (last active, the next-deadline
    ring, the deadlines timeline, their week of logs), on `cadence-phase-7-personscreen`
    (`fd1f648`). The signed-out pages come from their "Stated" login clip, as minimal as it is
    (the user's call after a first mockup also built on their Smoove poster), on
    `cadence-phase-7-authscreen` (`0d6959e`). Not found comes from their "404 in space" picture
    (the 404 in the wordmark's dots, the user's pick), on `cadence-phase-7-notfoundscreen`.
    The Logs page comes from their Tasktally pin (a feed of the week, the team column, your
    log at the head), and a person's logs follow the same design (the user's ask), on
    `cadence-phase-7-logsscreen`; a first redesign of only the person's page, which the user
    had reverted except for its search, filter and side card, is `cadence-phase-7-personlogsscreen`
    (`8749ac1`).
  - _Password reset:_ an **admin-issued one-time reset code**: an admin taps Reset password on
    a person's People card and gets a code to hand over, like invite codes. No email (Resend
    stays postponed).
- **Phase numbers:** REQUIREMENTS.md numbers the build phases differently (its 5 and 6 are this
  file's 6 and 7, and it says v1 launches after its phase 6). This file's numbering is the one
  in use.

<!-- convex-ai-start -->

This project uses [Convex](https://convex.dev) as its backend.

When working on Convex code, **always read
`convex/_generated/ai/guidelines.md` first** for important guidelines on
how to correctly use Convex APIs and patterns. The file contains rules that
override what you may have learned about Convex from training data.

Convex agent skills for common tasks can be installed by running
`npx convex ai-files install`.

<!-- convex-ai-end -->
