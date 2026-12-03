# Cadence — Features Guide

What every part of Cadence does and why it's there, in plain language. Keep this up to date
with each phase (see [CLAUDE.md](../CLAUDE.md) → Phases). The full spec is
[REQUIREMENTS.md](REQUIREMENTS.md).

_As of 14 Nov 2026: Phases 1 to 6 are done (sign-in and roles; features, tasks, proposals and the Board; the Settings tab with People and Team rules; progress, comments, requests for more time and the Activity page; daily logs; peer review, verification and feature stages). Phase 7 (notifications and release) is next._

## What Cadence is for

Cadence keeps the four cofounders accountable for everything agreed in meetings: who owns each
piece of work, how far along it is, and whether deadlines are met.

Before Cadence, features agreed in a meeting had no single home, so it was unclear who was
working on what, who was behind and what was really done. Cadence makes three promises:

- **One owner, one deadline.** Every task has exactly one person responsible and one date it's due.
- **Everyone sees everything.** Every feature, task, log and status is visible to the whole team.
- **Done means verified.** Nothing counts as done until someone checks it against its written
  acceptance criteria.

It reports team progress, not rankings: there is no leaderboard. It runs on iPhone and on the
web; the web version is mainly for the COO to plan after meetings. It has two looks, black and a
warm off-white. It follows the phone's dark or light setting until someone flips **Dark mode** in
Settings; from then on that choice sticks on that phone; the coloured tiles, status pills
and cards keep their colours in both.

On a computer (a browser window at least 1,000 pixels wide) the web version is laid out like a
website rather than a phone: a sidebar instead of the tab bar, forms that open as dialogs over the
page, and its own Board ([The Board on a computer](#the-board-on-a-computer)). In a narrower
window, or in a phone's browser, it looks like the app.

Built so far: everything below except notifications, which come in Phase 7 (see
[Coming next](#coming-next)).

## Key ideas

Work has two levels: a **feature** agreed in a meeting, split into **tasks** that each have one
owner and one deadline.

| Term                | What it means                                                                                                                                             | Example                        |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ |
| Feature             | A piece of work agreed in a meeting, with a description, the expected result, where it was agreed and a hard deadline.                                    | Onboarding flow, due 21 Nov    |
| Task                | One job a feature is split into. Its deadline must be on or before the feature's.                                                                         | Build the sign-up API          |
| Owner               | The one person responsible for a task. Must be an active member of the team.                                                                              | Kofi                           |
| Deadline            | Picked as a date and counted to the end of that day, Ghana time (GMT).                                                                                    | Due 14 Nov                     |
| Original deadline   | The deadline set when the task was planned, kept so everyone can see if it moved.                                                                         | Originally 10 Nov              |
| Acceptance criteria | The checklist that defines done. The verifier checks each line. Every live task has at least one.                                                         | Works on a small iPhone        |
| Task type           | Code, Design, Content, Operations or Other. Code tasks also name a peer reviewer.                                                                         | Code                           |
| Peer reviewer       | For code tasks: a teammate, never the owner, who reviews the code before it is submitted.                                                                 | The CTO reviews the CEO's code |
| Priority            | Urgent, High, Medium or Low. Urgent and High stand out in colour.                                                                                         | High                           |
| Proposal            | A task anyone can suggest. It goes live only when the admin approves it and sets the owner, deadline and final criteria, or it is declined with a reason. | Dark mode for the web app      |
| Admin and member    | The two roles. Admins plan and approve; members do the work and propose. Titles like CEO or CTO are labels only; permissions come from the role.          | COO = admin                    |

## How work flows

Every feature starts in a meeting and ends in production, and the only gate to done is
verification against the acceptance criteria.

```mermaid
flowchart LR
    P["Anyone proposes<br/><small>admin approves it</small>"] --> B
    A["Feature agreed<br/><small>in a meeting</small>"] --> B["Admin plans it<br/><small>tasks, owners, dates</small>"]
    B --> C["Owner builds<br/><small>progress, daily logs</small>"]
    C --> D["Peer review<br/><small>code tasks only</small>"]
    D --> E["Submitted<br/><small>with note and proof</small>"]
    E --> F{"Criteria met?"}
    F -- "no: changes requested" --> C
    F -- yes --> G["Verified<br/><small>by a verifier, never the owner</small>"]
    G --> I["Internal testing<br/><small>every task verified</small>"]
    I --> H["Live<br/><small>an admin marks it live</small>"]
```

A rejected task loops back to its owner with a reason; a code task then goes through peer review
again. Everything here is built; the TestFlight build and the web deploy finish Phase 7.

### Step by step

The whole system, from joining the team to shipping a feature. Steps 1 to 10 are built; the
last arrives in Phase 7.

1. **Join (built).** The admin invites an email with a role and a title (e.g. CTO). The person
   signs up with that email; nobody else can. Admins plan and decide; members do the work.
   Deactivated accounts can't get in.
2. **Plan the feature (built).** After a meeting, the admin creates the feature, on the web or
   phone: what it is, the expected result, which meeting agreed it and a hard deadline. It
   starts as **Planned**.
3. **Plan its tasks (built).** The admin splits the feature into tasks. Each gets one owner, a
   deadline no later than the feature's, a priority, a type and at least one acceptance
   criterion. Code tasks also get a peer reviewer, who can't be the owner. A new task starts as
   **To do**.
   - _Side door, proposals:_ anyone can suggest a task under a feature. The admin approves it
     (sets the owner, deadline and final criteria, and it becomes To do) or declines it with a
     reason (kept as Declined).
4. **Everyone sees everything (built).** The Board, its tile pages, feature pages, task pages,
   My Tasks and the Admin tab all show the same live data; a change appears on every device
   within seconds.
5. **Do the work (built).** The owner moves their task to **In progress** or **Blocked**, sets
   a progress % and comments. Once a deadline passes without verification, the task is flagged
   **overdue** automatically. The owner can ask for a new deadline with a reason and a type; the
   admin decides. An extension counts as late if it was asked for within 24 hours of the
   deadline or isn't a meeting-agreed scope change. Every change goes into the activity log.
6. **Daily logs (built).** Each weekday, everyone writes a short log: what I did, what's next,
   blockers, and which tasks it touched. Missed weekdays are recorded. Weekends get an optional
   one-liner that is never counted as missed.
7. **Peer review (built, code tasks only).** When the code is ready, the owner asks the task's
   peer reviewer for a review, with an optional note and link (**In peer review**). The reviewer
   approves it (back to In progress, ready to submit) or sends it back with what needs changing
   (**Changes requested**).
8. **Submit (built).** The owner submits with a note (required) and, optionally, a link as proof
   (a PR, a build, a document; links only for now, no screenshots). A code task needs an approval
   from its current peer reviewer first (a new owner or reviewer means a new review). The task becomes **Submitted** and its progress goes to 100% (submitting means
   "it's done"; there's no need to move the bar first). The owner's part is done, though they can
   take it back while it waits. If changes are asked for, progress stays at 100% until the owner
   lowers it with an update.
9. **Verify (built).** The verifier ticks each acceptance criterion; the task is **Verified** (at
   100%) only once every one is ticked. Otherwise it goes to **Changes requested** with a reason
   and back to step 5, and a code task goes through peer review again. Admins verify; a task an
   admin owns is verified by the admin task reviewer (the CEO), or by the other admins when
   there's no reviewer who can, so nobody approves their own work. Only Verified counts as done.
   A request for more time still waiting is closed once the task is verified.
10. **Ship the feature (built).** A feature's stage follows its tasks: **In progress** once one
    starts, **Internal testing** once every task is verified (back to In progress if that
    changes). An admin then taps **Mark as live** and it's **Shipped**, for good. A shipped
    feature takes no new work.
11. **Notifications and release (Phase 7, being built).** Pushes for the moments that need you
    (Pushes, under Behind the scenes, has the list); an 8am digest of your tasks due within 48
    hours, your overdue ones, everything waiting on you and a missing log; an 8pm weekday reminder
    if today's log isn't in. Then a TestFlight build and a web deploy.

### Whose move it is

Each status says who has to act next.

| Status                                         | Whose move                                                                                                         |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Proposed                                       | The admin (approve or decline)                                                                                     |
| To do, In progress, Blocked, Changes requested | The owner                                                                                                          |
| In peer review                                 | The peer reviewer                                                                                                  |
| Submitted                                      | The verifier (an admin; for an admin's task, the admin task reviewer, or the other admins when the reviewer can't) |
| Verified, Declined                             | Nobody; it's finished                                                                                              |

A feature in **Internal testing** (every task verified) waits for an admin to **Mark as live**.

### Task statuses

| Status            | What it means                                          | Colour on the Board |
| ----------------- | ------------------------------------------------------ | ------------------- |
| Proposed          | Suggested by someone, waiting for the admin            | Rose                |
| Declined          | The admin turned the proposal down; the reason is kept | Red                 |
| To do             | Planned and assigned, not started                      | Cream               |
| In progress       | The owner is working on it                             | Blue                |
| Blocked           | Stuck on something the owner can't fix alone           | Red                 |
| In peer review    | A code task waiting for its peer reviewer              | Violet              |
| Submitted         | The owner says it's done; waiting for verification     | Orange              |
| Changes requested | The reviewer or verifier sent it back with a reason    | Yellow              |
| Verified          | Checked against every acceptance criterion: done       | Green               |

### Feature stages

| Stage            | What it means                                     | Colour on the Board |
| ---------------- | ------------------------------------------------- | ------------------- |
| Planned          | Agreed and planned; work hasn't started           | Cream               |
| In progress      | Work is under way                                 | Blue                |
| Internal testing | Every task is verified and the team is testing it | Yellow              |
| Shipped          | Live; an admin marked it live                     | Green               |

Stages move on their own as the tasks change; only Shipped is set by hand (**Mark as live**).

## Getting in

Cadence is invite-only: only an email address the admin has invited can create an account.

- **Welcome screen.** A field of dots swirls, gathers into the word
  "cadence" and dissolves again. Two buttons: **Sign in** and **I have an invite**. With Reduce
  Motion on, the word simply shows.
- **Sign in.** Email and password. Wrong details show "That email and password don't match an
  account." **Forgot password?** opens **Reset password**: your email, the one-time **reset
  code** an admin gave you, and a new password (at least 8 characters). It signs you out on every
  other device and signs you in with the new password. The code works once, within 24 hours, and
  five wrong tries end it; anything that doesn't match (an unknown email, a wrong, used or expired
  code) gets the same reply, so nobody can find out who has an account by trying addresses.
- **Join Cadence** (I have an invite). Your name, the email your invite was sent to, the
  **invite code** that came with it (e.g. K7PQ-3MX9; capitals, spaces and the dash don't
  matter) and a password of at least 8 characters. You get the role and title from your invite.
  Codes work once and expire after 14 days. Anything that doesn't match (an email with no
  invite, a wrong or expired code, an email that already has an account) gets the same reply:
  "We couldn't create your account. Check your email and invite code, or ask an admin for a new
  code." That way nobody can find out who has been invited by trying addresses.
- **On a computer** (from the team's "Stated" login clip) these four pages are as plain as can be:
  the page with a faint light from above, Cadence's mark on the left (the "c" of the dot
  wordmark, nine large dots, each with a soft trail) and a small form on the right. The first
  time a signed-out page opens, the dots fly in and settle; then the title types itself out
  ("Welcome to Cadence", "Welcome back", "Join Cadence", "Reset password"), a one-line hint fades
  in, and the fields (their names inside them), the green button and the small links grow and
  fade in one after another. Enter moves to the next field and sends from the last. While it signs
  you in, the form fades away and the "c" slides to the middle and spins until the app
  appears. An error is one red line over the button, and the form gives a little shake. A quiet
  arrow in the corner goes back.
- **Passwords.** There is no default password. Everyone picks their own, and it is stored
  scrambled, so nobody, admins and developers included, can read it. Forgot it? An admin gives
  you a reset code (People, your card, **Reset password**); there's no email.
- **Deactivated accounts.** When an admin deactivates someone, they are signed out on every
  device, can't sign back in, and the app explains why.
- **Staying signed in.** On iPhone your session is kept in the Keychain; on the web, in the
  browser.

## The Board

The Board is the home screen: a dashboard of coloured tiles that sums up the whole team, then
the full list of features and their tasks. Like every screen, it is black or off-white,
following the phone's dark or light setting; the tiles keep their colours in both.

### The tiles

The tiles always count the whole team, even when the list below is filtered.

| Tile                               | What it shows                                                                                                                                 | Tap it to                                                                                                                   |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| due this week (violet)             | How many unverified tasks are due in the next 7 days                                                                                          | Open a page of those tasks, grouped by feature                                                                              |
| overdue (orange)                   | How many unverified tasks are past their deadline                                                                                             | Open a page of those tasks, grouped by feature                                                                              |
| waiting (yellow)                   | What's waiting for a decision: "2 proposals", "1 request" (for more time), "1 review" (in peer review or submitted), or "3 pending" for a mix | Open a page of the tasks in review, every request for more time and every proposal; each opens its task, where it's decided |
| next up (tall, cream)              | The feature due next (not yet shipped): its name, "2 of 5 tasks verified", a progress bar, its deadline and "in 3 days" or "2 days late"      | Open that feature's page                                                                                                    |
| the team · Progress (dark)         | Total tasks, how many are verified, in progress and blocked, and bars for To do, Doing, Review and Done                                       | Nothing; it's a summary                                                                                                     |
| assigned to me (green)             | How many of your own tasks are still open                                                                                                     | Open My Tasks                                                                                                               |
| New feature or Propose task (blue) | Admins plan a feature; members suggest a task                                                                                                 | Open the form                                                                                                               |
| team activity (red)                | The way into the team's activity                                                                                                              | Open **Activity**: every change, who made it and when (below)                                                               |
| how does it work? (yellow)         | A two-line guide to the Board                                                                                                                 | Its × hides it for good on this device                                                                                      |

### Activity

The red "team activity" tile opens the team's activity: every change, who made it and
when, newest first, grouped by day (Today, Yesterday, Tue 10 Nov…). Each entry is a sentence with
the person's avatar ("Kofi asked for more time on Payments API spike: until Fri 27 Nov (scope
change)"), with what they wrote under it: comments as bubbles, notes and reasons as quotes.
Cadence's own entries (a task flagged overdue) have a yellow clock instead of an avatar. The chips
at the top show one person's activity only; tap an entry about a task or a feature to open it.
It loads 30 at a time (**Show older**). Everyone sees it, but entries about invites and password resets only reach
admins. Opening it (here or on a computer) counts as having looked, for the computer's "new since
you last looked".

### Activity on a computer

On a computer Activity is a page built from two designs the team picked on Pinterest (a task
app's activity screen called Tasktally, and an "Activity Log" timeline). It shows the same
changes as the phone's page, laid out as a timeline, with a few things the team asked for on top.

- **The people column** (left) chooses whose activity you see: everyone, or one person. Each row
  shows what's in their hands now ("2 in progress", "1 in review", "1 blocked", from the Board's
  features in the works) and how long ago they last changed something; a green dot on the avatar
  means they did in the last 15 minutes. Your own row says "you". It stays in view as you scroll.
  At its top, **Everything | About me** switches to only what's about you: your changes, anything
  on tasks you own, peer review or proposed, or that wait on your decision (to verify, a request
  for more time to decide; for admins, a proposal), and entries that name you (a missed log, your
  role, a team rule pointing at you).
- **The tabs** over the feed show one kind of change: **Work** (tasks' and features' progress and
  plans, requests for more time), **Reviews** (peer reviews, verification, proposals being
  decided), **Comments**, **Logs** and **Team** (people, invites, team rules). A bar slides under
  the one you pick. Tabs, the person and About me all work together.
- **The timeline** groups changes by day (the heading stays at the top as you scroll). Each change
  has its time on the left, a coloured marker on the line (red for overdue and changes asked for,
  green for verified and approved, lavender for comments and proposals, yellow for logs and more
  time), then the sentence with the task or feature as a tag, its feature and how long ago (today
  only). Comments show as a card, notes and reasons in a box with a coloured edge (green good, red
  a problem), and the link sent with a review or submission as a card that opens it in a new tab.
  Hovering a change lights it up with "Open task"; clicking opens the task's side panel (or the
  feature page).
- **Grouped changes:** several changes by one person to the same task within half an hour show as
  one entry with each step underneath, oldest first ("moved it to In progress at 60%", "posted an
  update", "asked for a peer review"). Cadence's missed logs for one day show as one entry with a
  row per person and a red ✕.
- **Still waiting on you:** the change that asked for a decision that's still yours gets a liquid
  button: **Review** (a peer review, or a proposal for admins), **Verify** or **Decide** (a
  request for more time, saying whether approving it would count as late). It opens the task,
  where the decision is made.
- **New since you last looked:** changes other people made since you last had Activity open (on
  the phone or a computer) get a lime dot by their time, and a lime line sits under the last of
  them ("5 new since you last looked · 09:15"). The sidebar shows how many there are on the
  Activity icon (up to 99+); it clears while you're on the page. "Last looked" moves on when the
  page comes into view and when you leave it (another page or a task's panel opening over it
  counts), so the count is only what arrived while you weren't looking.
- **Live:** new changes appear as they happen. At the top of the page they slide in and flash lime
  once; if you've scrolled down to read, they wait behind a **"2 new"** pill at the top instead,
  so nothing moves under you; the pill (or scrolling back up) brings them in.
- **Window sizes:** from 1,180 pixels the people column sits beside the feed; narrower, the
  switch and the people are a row of chips over it, and each change's time moves under its
  sentence. Like the other pages it stops growing at 1,280 pixels and sits in the middle. Below
  1,000 pixels it's the phone's page.

### The pit stop

When the Board first loads, the tiles fly in from the sides and slam into place. Pull the Board
down past the top and let go to replay it. It plays again after the app is fully closed and
reopened, not when switching apps or tabs. With Reduce Motion on, it never plays.

### The features section

Below the tiles is every feature that hasn't shipped, as a card with its tasks listed underneath.
A shipped feature leaves the Board; pick it in the Feature filter to see it again.

- **The card header** shows the feature's name, its stage (Planned, In progress, Internal
  testing or Shipped), its deadline and how many tasks it has. Tap it to open the feature page.
- **Each task row** shows the title, a coloured status pill, the owner, the due date (in red
  when overdue), the priority and the type. Tap it to open the task.
- **Filters.** The Owner, Feature and Status chips narrow the list; **Clear** resets them.

### The tile pages

**Due this week**, **overdue** and **waiting** each open their own page in the Board's
style: a big title, how many tasks it holds, and the matching tasks grouped under their
features, in the same rows as the Board. Tap a feature or task to open it; the back arrow
returns to the Board. The waiting page lists the tasks **In review** (with a peer reviewer or a
verifier) first, then requests for more time, then proposals, each saying who proposed it.

### The tile pages on a computer

On a computer the three tile pages (Due this week, Overdue, Waiting) share one design, made from
the Board's own Learnify design so they read as part of the Board.

- **The top** has "Board ›" to go back, the list's name in the Board's big title with how many it
  holds, and pills to jump between **Due this week**, **Overdue** and **Waiting** (each with its
  count and the dot it has on the Board's "At a glance"). Under it, **Everyone** and a pill for
  each person with something on the list, with their count, show one person's.
- **The dark card** is the one thing to look at first: the most overdue task (its lateness big in
  red), the task due next ("Tomorrow" in yellow, or the next deadline after the week when nothing
  is due this week), or what's waited longest (a submission, a request for more time or a
  proposal). Its button opens it, and says **Review**, **Verify** or **Decide** when it's yours.
- **The second card:** **How late** (Overdue) shows bars for 1–3 days, 4–7 days, 1–2 weeks and 2
  weeks +; **The next 7 days** (Due this week) is a strip of days from today with how many are due
  each. Click a band or a day to show only those, and again to show them all. On Waiting it lists
  reviews, requests for more time and proposals with their counts; each takes you to its part.
- **The tasks** sit in a pastel card per feature (like the Board's), most urgent first: its stage,
  its own deadline (red when late) and **Open feature**, then a row per task with its owner,
  status and how late it is, when it's due, who it's with (a peer reviewer, or waiting to be
  verified), or who proposed it. A row opens the task's side panel.
- **Waiting** has three parts: **In review**, **More time asked for** (yellow cards with who asked,
  the date and reason, and whether approving would count as late; **Decide** when it's yours) and
  **Proposals**.
- **Nothing on the list:** a green card says so; on Due this week it points at the next deadline.
- **Window sizes:** from 1,400 pixels the two cards sit in a column on the right that stays in view;
  narrower, they sit side by side above the tasks. Below 1,000 pixels it's the phone's page.

### The Board on a computer

On a computer the Board is a dashboard page, after a learning-dashboard design the team picked on
Pinterest, instead of the phone's tiles. Everything on the phone's Board is still there.

- **The sidebar** (on every page) lists Board, My Tasks, Logs, Activity and Admin (admins), then
  the features in progress (each with its stage's colour; admins also get **New feature**), then
  Settings and you. It rests as a strip of icons under the Cadence mark and **slides open while
  the pointer is over it**, then shut again when the pointer leaves, after a "hoverable sidebar"
  the team picked: it opens over the page with a soft shadow, the words slide in one after
  another and slip out first as it closes, and the icons stay where they are. The page never
  moves. Tabbing into it opens it too, and Esc closes it; on a touch screen, tap the Cadence
  mark.
- **Motion, for now:** while the team reviews the website's animations, they play in full even
  when the computer asks for less motion (Windows' "Animation effects" off, or the Mac's "Reduce
  motion" on): the sidebar's slide, the cards lifting and the liquid buttons. Before release,
  Reduce Motion will switch them instantly again. The iPhone app still follows Reduce Motion.
- **The top** shows the date and a welcome, a search box (tasks, features and people; press **/**
  to jump to it, **Esc** to clear it), a bell that opens Activity, and you (your account).
- **The title row** has **New feature** for admins or **Propose a task** for members. Under it, a
  chip per person (**Everyone**, **You**, then each teammate) and a **Status** filter; **Clear**
  resets them. The filters and the search work together.
- **Features** shows every feature that hasn't shipped as a coloured card: its stage, when it's
  due (in red when it's late), its name, how far along it is with "1/4 verified" and a bar, who's
  working on it, and **Open**. The whole card opens the feature page. Pointing at a card (or
  tabbing to it) lifts it onto a hard ink shadow. Its **Open** button, after a "liquid arrow
  button" the team picked, rests as one liquid shape (the pill with a ↗ arrow fused to its end);
  pointing at the card pulls the arrow away, a neck stretching and snapping, and it turns to →;
  moving away draws it back in. Three cards to a row in a wide window, two in a narrower one.
  With a filter on, only features with matching tasks show.
- **Coming up** is a table of the open tasks, soonest deadline first (so late ones lead): the
  task and its feature, the owner, the status, and when it's due ("tomorrow", "2 days late" in
  red). It shows six, then **View all**. Click a row to open the task. Verified tasks only show
  when the Status filter is set to Verified.
- **Next up** is the dark card: the feature due next (or the most overdue), its due date, how far
  along it is, who's on it and **Open feature** (the same liquid button, in off-white).
  **At a glance** lists Overdue, Due this week,
  Waiting for a decision and Your open tasks, each opening its page. These two always count the
  whole team, whatever the filters. In a very wide window (1,400 pixels or more) they sit beside
  the table; otherwise they sit side by side above it.

## Features, tasks and proposals

The admin turns each meeting decision into a feature and its tasks; anyone can suggest a task as
a proposal.

### The feature page

The Board's **next up** tile, every feature card, and the grey line under a task's or person's
name open it.
From top to bottom:

- **Header.** A round back button on its own, then the feature's title in big letters, with where
  it was agreed and who planned it underneath.
- **The status card.** The same shiny tilting card as the task page, spelling the feature's stage
  (PLANNED, IN PROGRESS, TESTING, SHIPPED). A feature has no owner, so the bottom line shows how
  many tasks it has and how many are verified. A shipped feature's card shines brighter.
- **The countdown card.** "Feature due in …" to the feature's own deadline, red and counting up
  once it's late, with the LATE or TODAY sticker. Its progress bar is the average of the tasks'
  progress (a verified task counts as 100%), with "2 of 5 tasks verified" beside it, since only
  verified counts as done. A shipped feature shows "Done".
- **Description** and **Expected result** on dark cards.
- **Who's on it.** A pastel card for everyone working on the feature: each task owner (orange,
  with how many tasks they own and their progress) and each peer reviewer on its code tasks
  (blue). Tap a card to see that person's work on the feature (below).
- **Tasks.** Every task, in the Board's rows, each with its progress bar. Tap one to open it.
- **Waiting for approval.** Proposals for this feature, if any.
- **Buttons.** Admins get **Add task** and **Edit feature**; members get **Propose a task**. A
  shipped feature takes no new work, so only **Edit feature** remains. Once every task is verified
  (Internal testing), admins also get **Mark as live**: a card asks first (it can't be undone),
  then the feature moves to Shipped ("Marked as live"). Proposals still waiting on the feature
  must be decided first, since a shipped feature takes none. Features ready to go live are also
  listed on the Admin tab.

On a computer the feature page is laid out in the Board's style:

- **The top** shows where you are ("Board › the feature"; **Board** goes back) and the buttons
  (**Edit feature** and **Add task** for admins, **Propose a task** for members; none to add once
  it's shipped; **Mark as live** for admins once it's in Internal testing). They give a little
  when pressed.
- **The hero** is a wide card in the feature's colour (the same as its Board card): its stage,
  where it was agreed and who planned it, its name and description, and, on the right, how far
  along it is (the bar fills in as the page opens), how many tasks are verified, and when it's due
  (red when late, green once shipped).
- **By status**, a bar split into the tasks' statuses, in their colours, with counts.
- **Tasks** is a table (task with its type and priority, owner, status, progress, due) with tabs
  for **All**, **Open** and **Verified**; the highlight slides to the tab you pick. Pointing at a
  row shades it and slides an arrow in; clicking opens the task.
- **Beside the tasks** (under them in a narrower window): **What done looks like** (the expected
  result) on the dark card, the **Team** (each person's role, tasks and progress; click for their
  work on the feature) and, if any, proposals **Waiting for approval**.

### A person's work on a feature

Tap someone in **Who's on it** (on the feature page, or the owner or reviewer card on a task page)
to see what they're doing for that feature:

- Their name, title and role on it (owner, peer reviewer, or both).
- A summary card: how many tasks they own there, how many are verified and their overall progress.
- **Their tasks**, each in full: status, deadline (red when overdue), priority, type, progress,
  and the acceptance criteria they have to deliver, ticked once the task is verified. Tap one to
  open it.
- **Reviewing**: the code tasks there they peer-review.
- What they log each day is on their logs page (Logs), and the proof they submit on each task's
  page.

On a computer the page is laid out like a dashboard (from the team's Crextio, Polysure and AIZCRM
pins):

- **The top** shows where you are ("Board › the feature › the person"; each step opens) and a
  **Daily logs** button. Under it, their name in big letters, their title and role on the feature
  (the feature's name opens it), and a row of pills sharing out their tasks: **Verified**, **With
  a reviewer**, **In their hands** (striped) and **Blocked** (ringed in red). On the right, big
  numbers: tasks, verified, and code tasks they review. A soft light in their colour sits behind
  the top of the page.
- **Their card** is a tall card in their own colour (the same as their avatar) with their
  initials large, their role, and when they were last active (the dot pulses if it was in the
  last few minutes). A deactivated person's card is grey.
- **Progress**: their average, then a bar per task filled to its progress, its deadline under it
  (red when late).
- **Next deadline**: a ring for their most urgent open task, filled by how much of its time has
  gone (red and full once it's late), with the days left or late in the middle; the arrows step
  through their other open tasks, and the corner button opens it. Green "All verified" once
  everything is done.
- **Their tasks** as pastel cards: title and type, progress in large type, status and deadline (a
  black chip when late), and an arrow; a card lifts when pointed at and opens the task.
- **Deadlines**: a timeline with each task as a bar in its status colour, from when it was set to
  its deadline (a verified one, to when it was verified); the days since a missed deadline are
  hatched in red, with a line for today and a dashed one for the feature's own deadline.
- Pointing at a task anywhere (its bar, card or timeline row) picks it out in all three; until
  then the ring's task is the one picked out.
- **To deliver**, on a dark card: every acceptance criterion across their tasks (open tasks
  first), ticked and struck through once its task is verified, with a count of how many are
  delivered; the first five show until **Show all**.
- **Reviewing**: a card per code task they peer-review, with its status (yellow "Waiting on
  <them>" when it is), owner and deadline, and **Review now** when it's yours to review, **Code
  approved** once approved, else **Open**. Each opens the task.
- **This week**: Monday to Friday of their daily logs, each day's mark (logged, missed, not yet)
  and the start of what they wrote; the arrow opens all their logs.
- Someone who only reviews on the feature sees their card beside a short summary of what they
  review. In a narrower window (under 1400 px wide), the checklist and reviews move under the rest.

### The task page

From top to bottom:

- **Header.** A round back button on its own, then the task's title in big letters with "Part of
  <feature> ›" under it (or "Proposed for <feature> ›"). Tap that line to open the feature.
- **The status card.** A black card whose huge shiny word is the task's status (TO DO, IN
  PROGRESS, IN REVIEW, VERIFIED…), with the owner's name (or the proposer's) and the task type
  along the bottom. On iPhone it tilts in 3D: press and hold it for a moment, then drag, and the
  rainbow shine follows your finger; let go and it wobbles back. It also wobbles once when the
  page opens, so people find out it moves. A verified task's card shines brighter. On the web the
  card holds still.
- **Counts as late (yellow).** Once an approved extension counted as late, a yellow note says
  so. It stays on the record.
- **More time asked for (peach).** While the owner's request for a later deadline waits: the date
  asked for, the type (scope change or other), when and why, and what approving would do ("counts
  the task as late", "moves the feature too" when the date is past the feature's). Whoever
  decides gets **Approve** (with an optional note) and **Decline** (with a reason the owner
  reads) right there; everyone else sees who it's waiting for, and whoever asked can **Withdraw
  request**. It can only be declined once the task has gone to its reviewer, its feature has
  shipped, or it has moved to a new owner (a new owner's task closes any request the old owner
  made).
- **Peer review (blue) or Submitted for verification (lavender).** While a review waits: who
  asked and when, their note, and their link (tap it to open it in the browser). The peer
  reviewer gets **Send back** (saying what needs changing) and **Approve** (with an optional
  note); their card says "Yours to review" ("Yours to verify" for a verifier). A verifier ticks
  each acceptance criterion, then **Verify** (only once every one is ticked) or **Ask for
  changes** (with a reason, after ticking what is met). Everyone else sees whom it's waiting for,
  and the owner can **Take it back** (it asks first; it returns to In progress). An owner can take
  a task's requests back up to 50 times; after that a request waits for its reviewer's decision
  (asking is never refused). If the peer reviewer has been deactivated, the card says so: the
  owner, or any admin, takes it back, and an admin chooses another reviewer.
- **Changes asked for (yellow).** After a send-back, until the owner sends it again (updates in
  between don't hide it): who asked and when, their reason, the criteria not met yet (as they
  read when they were ticked), what happens next (a code task goes through peer review again;
  said to the owner, or about them to everyone else) and the link that was sent.
- **Code approved (blue).** After the peer reviewer approves, until the task is submitted: who
  approved it and when, the link, and "Next: submit it for verification" (to everyone else:
  "Next: Kofi submits it…").
- **Proof links** show the site in full and bold, then the rest of the address, so a long address
  can't hide which site it really is.
- **Verified (green).** Once verified: who verified it and when, who submitted it, what they
  said, the proof link that was accepted and the verifier's note.
- **The countdown card (lavender).** "Task due in 2d 14h 33m 07s", ticking every second with
  digits that roll like a car's odometer. Under it, the task's own deadline ("originally …" if it
  moved) and the feature's deadline, so it's clear which is which. The priority sits on a pink
  tag, and the progress bar at the bottom. Once the deadline passes, the card turns red and the
  clock counts up ("Task late by …"). A yellow sticker says **LATE**, **TODAY** (due today) or
  **URGENT**. A verified task shows "Done" and the day it was verified. A proposal shows "No
  deadline yet".
- **The owner's buttons** (only the owner, while the task is in their hands: to do, in progress,
  blocked, or sent back with changes requested). **Post an update** opens a card: the status (To
  do, In progress, Blocked), the progress on a thick bar you drag (it snaps to 5%, the number
  rolls, and the iPhone gives a light tap at each step) and a note. Marking it Blocked needs a
  note saying what's in the way. **Ask for more time** opens a card: the new date (on iPhone the
  calendar opens right in the card, under the date, with Cancel and Done), why it moves
  (scope change, agreed in a meeting, or other) and why you need it. It says straight away whether
  approving would count the task as late, and whether the date is past the feature's deadline.
  One request at a time. On an admin's own task, the admin task reviewer decides; if none is
  set (or the reviewer owns the task), the button is replaced by a note saying so. When the work
  is ready, the next step sits above them as the main button (and **Post an update** becomes the
  second one): **Ask for a peer review** on a code task (an optional note and link, to its
  reviewer), then **Submit for verification** (a note, required, and a link: "https://… a PR, a
  build or a page"). Each opens a card that says who reviews or verifies it. When there's no
  button, a note says why in its place: blocked ("Unblock it… to submit it"), the peer reviewer
  deactivated (ask an admin for another), or nobody could verify it (an admin's task with no
  reviewer who can).
- **Description** on a dark card, if there is one.
- **Who's on it.** Pastel cards: the owner (orange, with the priority), the peer reviewer for code
  tasks (blue) and whoever proposed it (pink), each with initials, name and title. Someone who
  has left is tagged "Deactivated". Tap the owner or reviewer to see their work on the feature.
- **Acceptance criteria** on a dark card, numbered; they turn into ticks once the task is verified.
- **Buttons (admins only).** **Edit task**, except while the task is in review or submitted
  (a note says its plan is locked until it's sent back or the owner takes it back) or verified
  (its plan is final). Once a task has gone for review, an admin who owns it can still edit it,
  but not its type, peer reviewer or acceptance criteria: another admin changes those (its owner
  may replace a peer reviewer who has been deactivated).
- **Updates and comments.** Everything that happened to the task, newest first: created, each
  update ("marked it blocked at 85%" with the note), requests for more time and the decisions,
  each review request and decision (asked, approved, sent back, submitted, verified, changes
  asked for, taken back), "Cadence moved the feature to Internal testing" when this task moved
  it, "Cadence flagged it overdue" when the deadline passed, and comments as speech bubbles. Anyone
  can comment from the box at the top (not on a declined proposal). Comments can't be edited or
  deleted: they're part of the record.

On a proposal, a lavender note says it's waiting for an admin (for the admin: waiting for your
review), and the admin gets **Review & approve** and **Decline**. **Decline** opens a box for the
reason. A declined proposal shows the reason in a red note.

With Reduce Motion on, the card doesn't wobble, the digits change without rolling and the
sticker doesn't pop.

On a computer a task opens as a **side panel**: it slides in from the right over the page you
opened it from (the Board, a feature page…), which stays put, dimmed, so you don't lose your
place. **Esc**, the **✕** or a click on the dimmed page slides it away; the expand button grows it
to the whole page (the reading on the left, the facts on the right) and back. At the top, the
feature it belongs to as a chip in the feature's colour (it closes the panel and opens the
feature). Then, in the Board's style:

- its status, type and priority (urgent in red), and its title;
- what you can do: the owner's next review step (**Ask for a peer review** or **Submit for
  verification**), **Post an update** and **Ask for more time**, the admin's **Edit task** (or
  **Review & approve** and **Decline** for a proposal, with the reason asked for in place);
- **notices**, after the GetDone pin's column headers: a coloured bar with an icon, its label and
  a white chip, then what it means underneath: **Proposal declined** (red, with the reason),
  **Waiting for your review** / **Waiting for an admin** (lavender, a proposal), **Counts as
  late** (yellow, "On the record");
- **a request for more time**, as GetDone's form card with a yellow edge: "Yours to decide" (or
  "More time asked for"), then a row each for the new deadline (the old one struck through, and
  "+8 days"), why (the type as pills, the chosen one yellow), who asked, their reason, and what
  approving would do (a red dot when it counts as late, another note when it moves the feature
  too). The decider gets **Decline** and **Approve**, each opening a note (a reason is needed to
  decline) with **Not now**; whoever asked gets **Withdraw the request**;
- **the review card**, after the Task Management pin's "Main Task" card: an icon tile, the title
  ("Yours to verify", "Waiting on Abena"…), who asked and when, and a stage chip (sky Peer review,
  lavender Verification); their note on an edge, and their link as an attachment (the site in
  bold; it lifts on hover and opens in a new tab). A verifier ticks the acceptance criteria right
  on the card: numbered rows in the sticker colours, each with a ring that fills green (and a
  green edge) once ticked, and a bar under them that fills lavender to violet ("Criteria ticked
  1/2"). Then who's on it (the verifier or peer reviewer, and the owner) and GetDone's full-width
  buttons: **Ask for changes** and **Verify** (only once every criterion is ticked; it asks once
  more, with an optional note), or, for the peer reviewer, a comment box with **Send back** (it
  needs the comment) and **Approve the code**. **Ask for changes** opens the reason with **Not
  now** and an orange **Send back for changes**. Everyone else sees whom it's waiting for; the
  owner gets **Take it back** (it asks first). With nothing waiting, the card shows the last
  outcome: **Changes asked for** (orange, "Back with you", the reason, the criteria met so far),
  **Code approved** (green; the owner's **Submit for verification** sits on this card instead of
  up top), or **Verified** (green, "Done", the verifier's and owner's notes, "Proof accepted", every
  criterion ticked). **Esc** doesn't close the panel while you're typing a reason or a comment;
- a card in the feature's colour with how far along it is (the bar fills in), when it's due (red
  when late; "moved from" when its deadline moved), the feature's deadline, or when it was
  verified;
- the people on it (the owner and peer reviewer open their work on the feature), what it's about,
  and the acceptance criteria as the same numbered rows (ticked once verified);
- **History**, after the Task Management pin's "Plan" list: counts (comments, proof links,
  changes), "Progress, update by update" as a bar per update (pastel, growing up in turn, the last
  eight), a comment box with **Post**, then everything that happened, newest first: who, what,
  when on the right and a colour on the right edge by kind, with a comment as a bubble, a note on
  an edge (orange for a warning, green for good news) and a proof link as an attachment. Eight
  show, then **Show older**.

Expanded, the notices and cards sit atop the reading column, beside the time card and people;
expanding or shrinking keeps what you've ticked or typed.

A link to a task (or a refresh on one) opens the panel over the Board.

### Planning a feature (admin)

Title, description, expected result, where it was agreed (optional) and the deadline, which
can't be in the past. A new feature starts as **Planned**.

### Planning a task (admin)

The feature, title, description, type, priority, acceptance criteria (add or remove lines),
owner, peer reviewer for code tasks, and a deadline between today and the feature's deadline. A
new task starts as **To do**.

- Editing uses the same form. An overdue task can still be edited if its deadline is left as it is.
- **Moving a deadline.** While a task hasn't started (To do, no progress, not overdue), an admin
  moves its deadline freely: that's still planning. Once it has started, moving it later asks
  **Why the deadline moves** (scope change or other) and the same late rule as a request for more
  time applies: "other", or a move less than 24 hours before the deadline (or after it), counts
  the task as late, and says so before saving. Moving it earlier asks nothing.
- **An admin's own task.** No admin moves the deadline of a task an admin owns, their own or
  another admin's: the date is greyed out with the reason, and it moves only through the owner's
  request for more time, decided by the admin task reviewer.
- **Locked in review.** Once a task is In peer review, Submitted or Verified, its plan can't be
  edited, so a review is never judged against something that changed. It unlocks when the task
  is sent back to its owner.
- A feature's deadline can't move earlier than one of its tasks' deadlines; move the task first.
- On iPhone, tapping the date opens the calendar in a sheet; nothing changes until **Done**. On
  the web, the browser's date picker.
- Every form has an **✕** at the top left to close it. Closing a form with changes (✕, back, or
  swiping it down) asks "Discard changes?" first. A problem with what was entered shows just above the save
  button.
- After **Add task** (or **Propose a task**) the form closes back to where it was opened, usually
  the feature page, ready for the next task.

### Proposals

1. **Anyone proposes** a task under a feature: title, description, type, priority and suggested
   acceptance criteria. It appears in the proposer's My Tasks and in the admin's queue, but not
   on the Board.
2. **The admin reviews it** from the task page with **Review & approve** or **Decline**.
3. **Approve:** the admin sets the owner, deadline and final criteria, and it becomes a live To
   do task on the Board.
4. **Decline:** the admin must give a reason. The proposal is kept, marked Declined, and the
   proposer sees why.

## The other tabs

Besides the Board there are four tabs; the Admin tab appears only for admins.

| Tab                 | What it's for             | What's on it                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ------------------- | ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| My Tasks            | Your own work at a glance | **Reviews waiting on you**: code you peer-review and tasks you verify, waiting for your decision. **Waiting on you**: requests for more time that are yours to decide (admins, and the admin task reviewer for an admin's own task). **Assigned to me**: your tasks, soonest deadline first. **My proposals**: what you've suggested, including declined ones with the reason. A **Propose task** button.                                                                                                                                                                                                                                                                                                                                                                           |
| Logs                | Daily work logs           | Today's log, your week and the team's day: see **Logs** below.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Settings            | You and the team          | The **Dark mode** switch on a clay scene of a house on a hill: turning it on plays a sunset (the sun goes down, lights come on, the icons light up one by one) and switches the whole app to black; off brings the day and the off-white back. You can also drag across the sky to move the sun. Your choice is kept on this phone. Then five rows: Notifications (the morning digest time), Daily log reminder (its time), People (how many), Team rules (who verifies the admin's tasks) and **Account & security**, which opens your name, title, role, email and time zone, and **Sign out**. An admin taps Notifications or Daily log reminder to change that time: a grid of the day's hours (times are whole hours). **People** and **Team rules** open their pages (below). |
| Admin (admins only) | Running the team          | **To verify** (submitted tasks yours to verify), **Ready to go live** (features whose tasks are all verified; each opens its page, where **Mark as live** is), **More time to decide** (requests for more time that are yours to decide), **Proposals to review** and a **New feature** button. Invites live on the People page (Settings → People).                                                                                                                                                                                                                                                                                                                                                                                                                                |

### My Tasks on a computer

On a computer, My Tasks is a page built from three designs the team picked on Pinterest (a
learning dashboard called Filko, a podcast app called VOXIE and a calendar app). It shows the same
things as the phone's tab, laid out for a big screen. Every task, card and request opens in the
side panel over the page.

- **The banner** says good morning (afternoon, evening) and sums up your week in one big line,
  with its key words under a yellow marker: how many tasks are due this week, else how many are
  late, else that nothing's due this week, else that you're all caught up. Only tasks in your hands
  count (not those with a reviewer or a verifier). The line under it says if one is already late
  and how many things are waiting on you. **Open the next one** (a liquid button) opens your next
  deadline. Beside it, your **next three deadlines** stand as tall numbered cards (01, 02, 03),
  each with its feature, when it's due (red when late) and an icon for its type; the third runs off
  the banner's edge. Pointing at a card lifts and tilts it. With nothing in your hands, a green
  "All clear" card stands there instead, and the button opens the Board.
- **Waiting on you** appears when something is: peer reviews, tasks to verify and requests for
  more time that are yours to decide. The first two are big yellow and orange cards: who asked
  (their avatar and name), what it is and when, the task, a line drawing, and a liquid **Review**,
  **Verify** or **Decide** button. Anything more comes as smaller coloured cards. Each opens its
  task, where you decide.
- **Assigned to me** lists your tasks, soonest deadline first, with verified ones at the end. Pills
  above it filter by status (**All**, then each status you have, with counts); the highlight slides
  to the one you pick. Each row shows a square in the status's colour with an icon for the task's
  type, the task, its feature, type and priority (urgent in red), its status, progress and when
  it's due. **Open the Board** is on the right.
- **The calendar** shows the month, Monday first: today circled in lime, and a dot under each day
  with your deadlines (red when one is late). Click a day with a dot to see only the tasks due that
  day (a lime chip above the list says which; its ✕, or clicking the day again, shows every day).
  The arrows change the month.
- **My proposals** (when you have any) groups what you've suggested into **Waiting for an admin**
  and **Declined** (with the reason). Members also get a yellow **Got an idea for the team?** card
  that opens the task form.
- **The bar along the bottom** (when you're working on something) shows the task in progress with
  the nearest deadline, its progress as a bar and when it's due. **Post an update** opens the
  update card over the page; the round button opens the task.
- **Window sizes:** in a very wide window (1,400 pixels or more) the calendar and proposals sit in
  a column beside the rest; narrower, they sit side by side under the list. In the narrowest
  website window the banner's line and the cards' drawings get a little smaller. Below 1,000
  pixels it's the phone's tab.

### Admin on a computer

On a computer the Admin tab is a page built from three designs the team picked on Pinterest (a
workforce dashboard called PulseTrack, an HR dashboard called Crextio and a Salesforce customer
page). It has everything the phone's Admin tab has, plus an overview of the team's work. Tasks
open in the side panel over the page; features open their page.

- **The top** shows the date, **ADMIN** in big bold capitals with **New feature** beside it, and
  big numbers: how many tasks are waiting to be verified, requests for more time, proposals, and
  features ready to go live. Clicking one of the first three shows only that kind in the queue. A
  soft yellow and blue glow sits behind the top of the page.
- **Work in flight** is one row of pills showing where the tasks of the features in the works
  stand: to do, in progress (changes asked for count here), in review (peer review or submitted),
  blocked and verified (striped). Each pill is as long as its share, with its count (and its
  percentage when it's a fifth or more).
- **Waiting for you** is one queue of everything waiting for your decision, longest waiting first:
  tasks to verify, requests for more time that are yours to decide, and the team's proposals.
  Chips with coloured dots filter it (the highlight slides between them). Each card shows who
  asked (avatar, name, title, when), the task, its feature or the dates asked for, a status (a
  request says whether approving it **would be late** under the late rule, or keep it on time)
  and a liquid **Verify**, **Decide** or **Review** button. The longest waiting is lime. Each
  opens the task, where the decision is made.
- **Features by stage** lists Planned, In progress, Internal testing and Shipped as rows, each a
  little narrower than the one above (a funnel), with its count. Click a stage to open it: its
  features with their owners, when they're due (late in red), a progress bar and how many tasks
  are verified. In progress starts open.
- **Going live** is the dark card: how many of the features in the works are ready ("1/4"), then
  each, closest to live first. Ready ones (every task verified) have a yellow tick and say to
  mark them as live; the rest show how many tasks are verified. Each opens the feature page,
  where **Mark as live** is. It lists five; the rest are on the Board.
- **Your card** shows your avatar, name, title and the Admin tag, with round shortcuts to
  **Invite someone**, **People**, **Team rules** and **Activity**; the line under them names the
  one you point at.
- **Team rules** lists who verifies the admins' tasks (marked "invited" or "deactivated" when
  they can't verify yet), the morning digest and log reminder times, the late window for more time and the time zone, each with a button that opens Team
  rules (the time zone has a lock: it can't be changed).
- **Window sizes:** from 1,400 pixels the queue and stages sit beside a column with Going live,
  your card and Team rules; narrower, those three sit side by side under the stages (wrapping
  when there isn't room). Below 1,000 pixels it's the phone's tab.

### Settings on a computer

On a computer, Settings, People, Team rules and Account & security share one frame, built from
the phone's own designs (the Clay Relight settings and the People grid), so they read as one
place rather than four narrow columns.

- **The frame** has the big **Settings** title, then on the left the **Dark mode** card: a little
  clay scene that is relit when you click it, from noon (a warm sky, the sun, peach hills) to night
  (a deep sky, stars, a moon gliding across, violet hills). The whole card is the switch, and the
  choice is kept on this device. Under it, the sections as the phone's rows, each with its coloured
  icon and today's value: **Reminders** (7 AM · 8 PM), **People** (how many), **Team rules** (who
  verifies the admins' tasks) and **Account & security** (your role). The column stays in view as
  you scroll. Narrower than 1,180 pixels, the sections are a row of pills with Dark mode at the end.
- **Reminders** (the Settings tab) shows the morning digest and the daily log reminder as two big
  time cards. An admin's **Change** opens the phone's grid of the day's 24 hours, as a dialog. A
  note says pushes go to the phone app, and that on a computer the sidebar's Activity count and My
  Tasks show what's waiting.
- **People** shows the team as cards (the phone's big pastel avatars, the violet Admin badge, name
  and title, "Task reviewer" on the admin task reviewer) that lift and tilt on hover; clicking one
  opens their editorial card (as on the phone) in a dialog, with an admin's actions. Admins get
  **Invite someone** and the invites waiting to be used as rows: the email, the role and when they
  were invited, the code's state (a dot: green while a code works, yellow when one is needed) and
  **Manage**, which opens the invite's code, a new code or revoke. Anyone deactivated is listed
  last.
- **Team rules** shows the admin task reviewer across the top (with the yellow note when they
  can't verify yet), then cards for the morning digest, the daily log reminder, the late window
  and the time zone (marked **Can't be changed**). Admins have **Change** on each, which opens the
  phone's card as a dialog; members read them.
- **Account & security** shows your own card in the People card's style (your pastel and initials,
  the role seal, a heart for you, "You're an ADMIN", your title circled), beside your email, time
  zone and role, how passwords work, and **Sign out**.
- **Window sizes:** below 1,000 pixels each is the phone's page.

## Logs

Everyone writes a short log each weekday; weekends are optional. Everyone can read everyone's
logs.

- **Today's log.** On a weekday: _what I did_ (required), _what's next_, _anything in my way_, and
  the tasks it was about (your open tasks and the ones you peer-review, ticked on and off). At the
  weekend: one optional line, never counted as missed. Write it from the Logs tab ("Write today's
  log"); it opens as a sheet on the phone and as a dialog on a computer. Its **Save log** button
  plays as it saves: the words roll up to "Saving", the arrow collapses and the circle fills like
  a glass of water, then "Saved" with a check, and the form closes. You can edit it until midnight
  (GMT); then that day is locked (a form left open past midnight keeps what you typed, and saving
  says the day is locked). Logs are never deleted, and there's no delete button. The tasks offered
  are your open ones, plus any verified that day.
- **Missed weekdays.** A weekday that ends without a log is recorded as missed just after
  midnight, and it can't be filled in afterwards. The day someone joined, and any day they were
  deactivated for (even part of it), never count.
- **On the phone**, the Logs tab shows the date and "logs", then **your week** as seven pills
  (green: logged; rose: missed; today ringed until you log; days to come faded), today on a
  lavender card (your log with **Edit**, or a prompt and **Write today's log**), and **the team**
  on one day: everyone's row with how their day went, the start of their log and anything
  blocking them. Tap a pill, or step back with the arrows, to see the team on an earlier day.
- **On a computer**, the Logs page follows the team's Tasktally pin, a feed of the week:
  - **At the top**, the date and "Logs", a **search** through the team's logs (what they did,
    next, what blocked them, the tasks named; matches are marked in yellow; Escape clears it), a
    **Filter** (everything, logs that mention a task, or logs edited after writing; the arrow
    keys move through it) and **Write
    today's log** (**Edit today's log** once it's written; **Add a weekend line** at the
    weekend).
  - **"Daily logs" on the left**: the team, you first, each with a dot for Monday to Friday
    (green: logged; red: missed; a ring: not yet). Tick people to narrow the feed to them
    (**Only me** / **Everyone** switch quickly; the last one ticked stays); the arrow on a row
    opens their logs. It stays in view as you scroll.
  - **Your log for today** heads the feed: whether it's written and when it locks, then a box like
    a message field ("What did you get done today?", with Did, Next, Blocked by and Tasks) that
    opens the form, or your log with **Edit your log**.
  - **Tabs** for All, Logged, Not yet and Missed, each with its count, and a **week switcher**
    (This week, Last week, then dates; not past this week, nor back past the first week anyone
    was on Cadence). In a narrow window the switcher moves up a line, above the tabs.
  - **The week's days**, newest first ("Today", "Yesterday", then dates): each log as an item
    (their avatar, "Abena Owusu logged", the time, "edited twice", then the log: Did, Next,
    Blocked by, and its tasks as tiles with their status; click one to open the task), then on one
    line each who hasn't logged yet today ("open until midnight (GMT)") and who Cadence recorded
    no log from, with their names as chips that open their logs. While searching or filtering,
    only the logs that match are shown (Not yet and Missed say so). Going back a week shows
    everyone who was on the team then, even someone who has left since.
- **A person's logs.** Tap anyone (on the Logs tab, or **Daily logs** on their card on People)
  for their week, how the last four weeks went ("12 logs and 1 missed weekday in the last 4
  weeks"), and every log and missed weekday, newest first, four weeks at a time (**Show
  earlier** goes further back, to the day they joined).
  On a computer it's the Logs page's design for one person: where you came from (Logs, or People)
  with their name, a search through their logs and the Filter (and **Write today's log** on your
  own); the team on the left with the person shown picked out (click anyone to switch to them;
  their own search and week start afresh); their card (initials, name, title, how the last four
  weeks went, "deactivated" if so); the same tabs and week switcher, back to the week they joined
  ("Abena joined Cadence on Mon 9 Nov."); and each day: their log, "hasn't logged yet", or
  "Cadence recorded no log from Abena".

## People

Settings → People is the team, after a "pick an expert" design: a dark panel of round avatars.

- **The team.** Everyone on Cadence as a round avatar (their initials on a pastel), four to a
  row, with their first name and title. Admins carry a small violet **Admin** tag; your own
  says **You**. Above it, how many people and admins there are. Admins have a round **+** button
  at the top to invite someone.
- **A person's card.** Tap anyone (members too) and their card rises from the bottom, styled like
  a magazine page: their pastel with big initials and stickers (a seal with their role, an
  envelope, a heart on your own card, a green stamp if they're the admin task reviewer), then
  "Kofi is a MEMBER" with the role underlined in pen and their title circled, when they joined,
  their email and time zone, and **Daily logs** (their logs and missed weekdays; it closes the
  card and opens them). Admins see their options beneath: **Reset password**, **Make admin** /
  **Make member**, **Deactivate** / **Reactivate**. Each asks first, inside the card, and says what
  will happen (e.g. a deactivated person is signed out everywhere; if they're the admin task
  reviewer, choose someone else in Team rules). **Reset password** then shows a one-time code
  once, with **Share code** (on the web **Copy code**): give it to them for Forgot password? on
  the sign-in screen. Only a scrambled copy is kept, so a lost code means resetting again (a new
  code replaces the old). The page never offers what the server would refuse: nobody can
  deactivate themselves or reset their own password, and the last active admin stays an admin.
- **Waiting to join** (admins only). Each pending invite as a row: the email, its code (or "No
  code yet" / "Code expired", with a yellow dot) and until when the code works. Tap one for
  **Share code** (the phone's share sheet: Messages, mail, WhatsApp; on the web **Copy invite**,
  to paste into an email or chat), **New code** (the old one
  stops working; the card stays open so the new code can be shared straight away) and **Revoke
  invite**.
- **Deactivated.** Anyone deactivated, dimmed, with "Signed out"; an admin can reactivate them
  from their card.
- **Invite someone** (the + button, admins). A ticket at the top previews the invite as you type
  ("You're invited", their email, "as COO" circled, their role underlined), then their email,
  title and role (two cards: Member or Admin, each saying what it can do). **Create invite** makes
  it and shows the one-time code on the ticket, with **Share code** and **Done**, so it can be
  sent straight away.

**Cards and sheets everywhere** (a person's card, an invite's options, the option and date
pickers) rise from the bottom over the page, which blurs and dims so the card is all you look
at. Swipe a card down to close it (the blur clears as it goes), or tap outside it. With Reduce
Motion on, cards fade instead of sliding; with Reduce Transparency, the page dims without the
blur. (On iPhone the page dims but doesn't blur yet: a known issue, waiting on a fix in the blur
library.) Forms (new feature, new task, invite) open as the phone's own sheets: swipe down to close,
and if you've typed something it asks before throwing it away. Pages slide in from the right and
swipe back; switching tabs slides the new one in gently; signing in or out fades.

## Team rules

Settings → Team rules shows the rules Cadence runs on, the same for everyone. Everyone can read
them; admins tap one to change it. Each change opens a card over the blurred page with what the
rule does, a picker and **Save**; nothing changes until Save, and swiping the card away leaves the
rule as it was.

- **Admin task reviewer.** Who verifies the tasks an admin owns and decides their requests for
  more time, so nobody approves their own work: their avatar, name and title. An admin picks
  someone from the active team. When the reviewer can't (nobody chosen yet, deactivated, not
  joined yet, or it's the reviewer's own task as an admin), the other admins decide for each
  other, and a yellow note says so.
- **Times.** The morning digest (8:00 AM) and the weekday daily log reminder (8:00 PM), each a
  whole hour picked from a grid of the day's 24 hours (on the phone and the web alike). They
  set when the pushes go out (see Pushes, below). The same times can be changed from their rows on
  Settings.
- **Time zone.** Africa/Accra (GMT), shown but not changed (the server refuses too): deadlines
  and daily logs are counted in GMT.
- **Late window.** How close to a deadline an extension request has to be to count as late,
  even once approved: 6, 12, 24 (the default), 48 or 72 hours.

Every change applies to everyone straight away and is kept in the activity log; saving a rule
without changing it records nothing.

## Who can do what

Everyone sees everything; admins plan and decide. Every rule is checked on the server, so
hiding a button is never the only protection.

| Action                                                                 | Admin                                                                          | Member                                              |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------------ | --------------------------------------------------- |
| See the Board, every feature, task and proposal                        | Yes                                                                            | Yes                                                 |
| Propose a task                                                         | Yes                                                                            | Yes                                                 |
| Create and edit features                                               | Yes                                                                            | No                                                  |
| Create and edit tasks, including owners, deadlines and criteria        | Yes                                                                            | No                                                  |
| Approve or decline proposals                                           | Yes                                                                            | No                                                  |
| Invite people, change roles, deactivate accounts                       | Yes (Settings → People)                                                        | No                                                  |
| Change team rules                                                      | Yes (Settings → Team rules)                                                    | No                                                  |
| Update, ask for more time, ask for a peer review, submit, take it back | Their own tasks (and take back a review whose peer reviewer has left)          | Their own tasks                                     |
| Approve or send back a peer review                                     | When named the task's peer reviewer                                            | When named the task's peer reviewer                 |
| Verify a task, or ask for changes                                      | Yes, except an admin's task (the admin task reviewer does) and never their own | Only as the admin task reviewer, on an admin's task |
| Mark a feature as live                                                 | Yes                                                                            | No                                                  |

- More than one admin is allowed; the last active admin can't be demoted or deactivated.
- Deactivated people can't be given work, review or verify.
- Nobody reviews or verifies their own work. When the admin task reviewer can't verify an admin's
  task (none chosen, deactivated, or it's their own), the other admins do.

## Behind the scenes

A few things work without a screen of their own.

- **Pushes** (on the iPhone app, once it's installed from TestFlight). The first time you sign in,
  the phone asks if Cadence may send notifications. Then a banner comes when:
  - you're given a task, or made the peer reviewer of one;
  - someone asks you to review their code, or your code is approved or sent back;
  - a task is ready for you to verify, or yours is verified or sent back with changes;
  - someone asks for more time on a task you decide, and when your own request is decided;
  - (admins) someone proposes a task, and when your proposal is decided.

  Tapping a banner opens the task. Nobody gets a push about something they did themselves, and
  nothing comes when a request is taken back. Signing out stops the pushes to that phone (one
  phone per person: signing in on another moves them there), and so does being deactivated. The
  website gets no pushes.

  Two more come on a schedule, at the hours set in Team rules:
  - **The morning digest** (8:00 AM), every day you have something on: "2 tasks due in the next
    48 hours · 1 overdue · waiting on you: 1 review, 1 request · yesterday's log is missing".
    Due and overdue count only tasks still in your hands; "waiting on you" counts code to review,
    tasks to verify, requests for more time you decide and (admins) proposals; the log line is for
    weekdays, and on Monday it's about Friday's log. Nothing to say, no digest. Tapping it opens
    My Tasks.
  - **The daily log reminder** (8:00 PM), on weekdays, if your log for today isn't in (not on the
    day you joined). Tapping it opens today's log.

- **Invites.** The four cofounders were invited when Cadence was set up. Each invite carries a
  role, a title and a one-time code, works once and expires after 14 days. The first codes come
  from the command that sets up the invites (or `invites:newCode`), because nobody can open the
  People page as an admin before the first admin has joined. After that, admins invite people
  and make new codes on the People page.
- **Team settings.** Team rules are stored as settings, not written into the app, so they can
  change without a new release: the admin task reviewer (the CEO, who verifies tasks the admin
  owns), the morning digest time (08:00), the daily log reminder (20:00), the team time zone
  (Africa/Accra, GMT) and the late-extension window (24 hours). Admins change them on Settings →
  Team rules.
- **Activity log.** Every change is recorded with who made it, when, and what it was before and
  after: sign-ups, invites, features, tasks, proposals, settings, daily logs, reviews and
  verifications, and each feature stage Cadence moves on. Deadlines, reviews, verifications and
  logs are never deleted.
- **Missed weekdays.** Just after midnight (GMT), Cadence notes everyone who didn't write a log
  on the weekday that just ended, and the Activity page says so ("Cadence recorded no log from
  Kofi on Thu 12 Nov"). A missed day stays missed: it can't be filled in later. Weekends never
  count, and neither does the day someone joined or a day they were deactivated. It checks
  again every hour, so a check that didn't run (a deploy or an outage) is made up.
- **Confirmations.** Every save says it worked in a short message that slides in and fades away
  (at the top on a phone, at the bottom on a computer): "Update posted", "Request sent", "Request
  approved. The deadline moved", "Sent for peer review", "Submitted for verification", "Task
  verified", "Marked as live", "Proposal declined", "Comment posted", "Feature saved", "Invite
  revoked" and so on. Screen readers read it out. Problems still show in the form or card, where
  they can be fixed.
- **Forms on a computer** open as dialogs that ease in over the page and ease out when closed
  (✕, Esc or a click outside); if there are unsaved changes and you choose to keep them,
  the dialog comes straight back.
- **Live updates.** A change made on one device appears on everyone else's within seconds;
  nobody needs to refresh.
- **Offline banner.** Cadence works online only. When the connection drops, an amber bar says
  "You're offline. Changes won't save until you reconnect." A card's Save (or Sign out) tapped offline says
  "You're offline. Try again once you reconnect." instead of spinning, and a card can always be
  closed offline. Opening the app offline shows "Waiting for a connection" under the bar, and a
  page that's still loading keeps its back button.
- **Something went wrong.** If a screen fails to load (a broken link, a lost connection, a
  permission that changed), a screen explains what happened, with **Try again** and **Back
  to the Board**, instead of a blank page. A link to a task or feature that doesn't exist shows
  "doesn't exist" with a back button.
- **An address that doesn't exist.** On a computer (from the team's "404 in space" picture) the
  page is a night sky: tiny stars twinkle, the dotted edge of a planet glows along the bottom,
  and one lost dot drifts on the left. On the right, "Oops!", a big 404 drawn in the wordmark's
  dots with that one dot missing, and "This page doesn't exist, or it has moved. Taking you back
  to the Board in 10 seconds" (to sign in, if you're signed out), counting down. **Back to the
  Board** goes now; **Stay here** stops the countdown. On a phone it's a short "Page not found"
  with a button.
- **Demo data (development only).** The development copy can be filled with sample features and
  tasks (titles start with "Demo:", sample people are marked "(demo)"), with the reviews behind
  the tasks in review (so there's something to verify), and a week of the sample people's daily
  logs, to try the Board, the reviews and the Logs tab, and
  emptied again with one command (`bunx convex run demo:seed` / `demo:clear`). A third,
  `demo:setRole`, makes an account an admin or a member, to try the app from either side. All
  three only work where demo data has been switched on, so they can't touch the live app.
  Clearing removes only what the demo created and never the activity log.

## Coming next

Phases 1 to 6 are done, daily logs and peer review and verification included (both above). One
more phase completes version 1.

| Phase                        | What it adds                                                                                                                                                                                                                                                                                                      |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 7. Notifications and release | One 8am digest: your tasks due in 48 hours, your overdue tasks, reviews waiting on you, and yesterday's missing log. Instant pushes only for assignments, review requests, verifications and decisions. An 8pm reminder on weekdays if your log isn't in. Then a TestFlight build and the web version going live. |

After version 1: a team health dashboard (features on track, overdue counts, log consistency),
GitHub links for code tasks, a contribution graph and an Android build.
