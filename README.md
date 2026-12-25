# KitaDesk360

One shared workspace for a sales team. Everyone installs the app, joins their organisation with a code, and works from the same place: calendar, tasks, reminders, team chat, KPIs, deals, expense claims, clients and dashboards.

Built with React Native, Expo and Firebase for Android, the web (including iPhone Safari) and iOS from one TypeScript codebase.

**[Try the live demo](https://kitadesk360.norsyarifah.my)** · Android app available on request

No account needed for the demo: tap **Try as Head** to see the team as its Owner, or **Try as Sales Executive** to see it as a team member. You can change anything; the demo data is reset regularly.

## Screenshots

**As the Head of Sales**

| Team dashboard | Calendar | Team tasks | Change history |
| :---: | :---: | :---: | :---: |
| <img src="docs/screenshots/web-head-team-dashboard.png" width="200" alt="Team dashboard with the latest announcement, number tiles, open items per day this week and workload per person"> | <img src="docs/screenshots/web-head-calendar-week.png" width="200" alt="Week calendar with an hour grid and coloured appointments, meetings and tasks"> | <img src="docs/screenshots/web-head-team-tasks.png" width="200" alt="The whole team's open items grouped by person"> | <img src="docs/screenshots/web-head-history.png" width="200" alt="Change history showing who changed what and when"> |

**Sales**

| KPIs | Deals | Claims to approve | A scanned receipt | Ask about the team |
| :---: | :---: | :---: | :---: | :---: |
| <img src="docs/screenshots/web-sales-kpis.png" width="200" alt="A person's monthly KPIs with progress rings and status labels"> | <img src="docs/screenshots/web-head-deals.png" width="200" alt="Team revenue for the month above a deals board with stages"> | <img src="docs/screenshots/web-head-claims.png" width="200" alt="Expense claims waiting for the Head's approval, with monthly totals below"> | <img src="docs/screenshots/web-sales-claim-scan.png" width="200" alt="New claim form filled in from a sample receipt"> | <img src="docs/screenshots/web-head-ask.png" width="200" alt="Ask page answering who is behind on KPI this month"> |

**As a Sales Executive**

| My Day | My tasks | An appointment | Team chat |
| :---: | :---: | :---: | :---: |
| <img src="docs/screenshots/web-sales-my-day.png" width="200" alt="My Day with the latest announcement and notices that need attention"> | <img src="docs/screenshots/web-sales-my-tasks.png" width="200" alt="My tasks with items waiting to be accepted and a priority list with drag handles"> | <img src="docs/screenshots/web-sales-item.png" width="200" alt="Appointment page with people involved, status, reminders and call and WhatsApp buttons"> | <img src="docs/screenshots/web-sales-chat.png" width="200" alt="Team channel with messages from four people, a new messages line and a mention"> |

**Dark theme**

| Sign in | My Day | Month calendar | Appearance |
| :---: | :---: | :---: | :---: |
| <img src="docs/screenshots/web-dark-sign-in.png" width="200" alt="Sign-in screen with two demo buttons in the dark theme"> | <img src="docs/screenshots/web-dark-my-day.png" width="200" alt="My Day in the dark theme"> | <img src="docs/screenshots/web-dark-calendar-month.png" width="200" alt="Month calendar in the dark theme with the chosen day's items below"> | <img src="docs/screenshots/web-dark-appearance.png" width="200" alt="Appearance page with themes, three colours and wallpapers"> |

## Features in v1.4.0

### Team
- **Accounts.** Sign up with a unique username, email verification, password reset and an optional profile photo.
- **Organisation.** The Owner creates the team and shares a join code. People ask to join, and the Owner or a Leader approves them.
- **Three roles.** Owner, Leader and Member. Nobody can change their own role.

### Work
- **Appointments, meetings and tasks.** Each has one person in charge (the PIC), optional people involved, a priority, a status, notes and exact times.
- **Accept first.** Work given to someone else waits until they accept it. They can read it and send feedback before accepting.
- **Who can see it.** The whole team, chosen people, or only you.
- **My tasks.** A personal priority list you drag into order. Nobody else's order changes.
- **Team tasks.** Everyone's visible work, grouped by person.
- **Comments.** A small chat on each item for the people involved, with @mentions. A button beside the item's name shows new comments and jumps to them.
- **Client shortcuts.** Tap to call or open WhatsApp from an appointment.

### Sales
- **KPIs.** Monthly targets for revenue, deals won, new leads, meetings and follow-ups. The app counts progress from deals and finished work. Leaders set the targets, and members can propose their own.
- **Deals.** A board from Lead to Won or Lost, with drag between stages, revenue per person and a private commission estimate.
- **Expense claims.** Scan a receipt to fill in the amount and date, then send the claim for approval. Photos are read on the device and never uploaded.
- **Clients.** A shared list linked to appointments, tasks and deals, with call and WhatsApp buttons.
- **Privacy.** The Owner decides whether the whole team sees the sales numbers. Commission and claims are always private to the person, Leaders and the Owner.

### Talk
- **Team channel.** One chat for the whole team, with @mentions and unread counts.
- **Direct messages.** Private chats between two people, with "Seen". Nobody else can read them, not even the Owner.
- **Announcements.** The Owner and Leaders post news. Home shows the latest ones in a card that flips by itself or by swiping.

### Time
- **Calendar.** Day, week and month views. Tap a time to add something, or drag an item to move it, with undo.
- **Reminders.** Personal phone notifications from the start time up to 1 day before. They follow every change to the item.
- **Notifications.** Chat messages, announcements, comments, mentions, requests, answers, claims and time changes reach your phone. Each person chooses what they get, sets quiet hours, and can hide names and messages. Tapping a notification opens the right chat, announcement or comment.

### Ask
- **Ask page.** Eight ready-made questions, such as "Who is behind on KPI?", for the whole team or one person. The app works out the answers itself, so nothing is sent to an AI service.
- **MCP server.** Ask an AI assistant such as Claude "Who is behind on KPI this month?" and it reads the answer from the demo team. Read-only, free and on your own computer. See [Ask an AI assistant](#ask-an-ai-assistant-mcp-server).

### Overview
- **Dashboards.** "My Day" for your own work, and "Team" for workload, overdue items and what is coming up.
- **Change history.** Who changed what and when. Entries can't be edited or deleted.
- **Themes.** Light or dark, three colours and six wallpapers. Every text colour pair passes WCAG AA contrast.

Chat is text only, so the app can stay on free services.

## Tech stack

| Area | Choice |
| --- | --- |
| Framework | React Native 0.88 with Expo SDK 58, TypeScript (strict) |
| Navigation | Expo Router (file-based, with guarded routes) |
| Backend | Firebase Authentication and Cloud Firestore, on the free plan with no server code |
| State | Zustand, with live Firestore listeners |
| Dates | date-fns with time zone support |
| Drag and animation | React Native Gesture Handler, Reanimated and Keyboard Controller |
| Notifications | expo-notifications (local and push) with the free Expo Push Service |
| Receipt reading | Tesseract.js, on the device |
| AI assistant | Model Context Protocol (MCP) server in TypeScript, over stdio |
| Design | Own design system: colour tokens, Barlow font, no UI kit |
| Testing | Jest with React Native Testing Library, and Firestore rules tests on the Firebase emulator |
| Quality | ESLint (Expo config) and `tsc --noEmit`, both with no errors |
| Platforms | Android (APK built with EAS Build), web (Vercel), iOS (supported in code) |

## How it works

- **Rules live in small, tested functions.** Who may edit, how lists are sorted and when reminders fire are plain functions in `src/features/*/logic.ts`, apart from the screens.
- **The database enforces the same rules.** There is no server, so the [Firestore security rules](rules-tests/kitadesk.rules) check every read and write: who is asking, what they may change, and the type and length of every field.
- **History is saved with the change.** The app writes both in one step, so they succeed or fail together. The database only accepts an entry from the person who made the change, and nobody can edit or delete it later.
- **Reminders sync by comparison.** The app works out which reminders should exist, compares them with what the phone has scheduled, and fixes the difference.
- **Personal order is cheap.** Dragging a row saves one number on one item, not the whole list.
- **Unread counts without reading messages.** Each chat keeps a running total, and each person keeps the number they have read. The difference is the unread count.
- **KPIs have no totals to keep in step.** Progress is worked out from the month's deals and finished items each time, so it can't drift from the real work.
- **Receipts stay on the device.** The text reader runs in the browser or inside a hidden web page on phones, and small tested functions find the total, date and shop.
- **The assistant uses the app's own rules.** The MCP server imports the same counting functions as the screens, so both always give the same numbers.
- **Few database reads.** Screens listen only to what they show, and history loads in pages.

### Firestore structure

```
kitadesk_users/{uid}                     profile
  reminders/{itemId}                     my reminders, private to me
kitadesk_usernames/{username}            keeps usernames unique
kitadesk_joinCodes/{code}                finds an organisation from its code
kitadesk_orgs/{orgId}                    name, time zone, currency, working hours, sales settings
  members/{uid}                          name, job title and role
  joinRequests/{uid}                     pending, approved or rejected
  items/{itemId}                         appointments, meetings and tasks
    comments/{commentId}                 chat between the people involved
  deletedItems/{itemId}                  ids of deleted items, so they can't be used again
  notices/{noticeId}                     in-app notices for one person
  notifySettings/{uid}                   what each person wants on their phone
  clients/{clientId}                     shared clients list
  deals/{dealId}                         deals with value, stage and person in charge
  kpiTargets/{uid}_{month}               monthly targets and proposals
  claims/{claimId}                       expense claims, private to the person and Leaders
  channels/{channelId}                   team channel and direct messages, with a running total
    messages/{messageId}                 chat messages
    reads/{uid}                          how far each person has read the team channel
  announcements/{announcementId}         news from the Owner and Leaders
  announcementReads/{uid}                when each person last opened the board
  activity/{activityId}                  change history, add only
```

## Run it locally

You need [Node.js](https://nodejs.org) (LTS) and a free [Firebase](https://firebase.google.com) project.

1. In Firebase, turn on **Authentication** with Email/Password, create a **Firestore** database, and publish [`rules-tests/kitadesk.rules`](rules-tests/kitadesk.rules) as its rules.
2. In **Firestore → Indexes**, add a composite index on the collection `items` with `status`, `visibility` and `startAt`, all ascending. The KPIs page needs it.
3. Add a web app in the Firebase project settings to get its configuration values.
4. Install the project and fill in your values:

```bash
git clone https://github.com/SyarifahR/kitadesk360.git
cd kitadesk360
npm install
cp .env.example .env
npx expo start
```

Press **w** to open it in the browser, or scan the QR code with [Expo Go](https://expo.dev/go) on an Android phone. Without the Firebase values, the app shows a "Firebase is not configured" screen.

### Demo data

```bash
npm run seed
```

Creates the demo organisation, or resets it: one Owner, one Leader, three Members, about two weeks of work, and sample chats, announcements, clients, deals, targets and claims. It fills in any empty demo logins in `.env`, and only ever uses made-up email addresses. The two demo logins are part of the app on purpose, so anyone can try it.

### Tests and checks

```bash
npm test
npm run lint
npm run typecheck
npm run test:rules
npm run test:mcp
```

`test:rules` starts the Firebase emulator by itself and needs Java 21 or later. `test:mcp` needs `npm install` in `mcp-server/` first.

### Ask an AI assistant (MCP server)

[MCP](https://modelcontextprotocol.io) is an open standard that lets an AI assistant use outside tools. The server in [`mcp-server/`](mcp-server) gives an assistant six read-only tools for the demo team.

| Tool | Example question |
| --- | --- |
| `team_summary` | "How is the team doing today?" |
| `list_overdue_items` | "What is overdue, and who is in charge?" |
| `upcoming_meetings` | "Which client meetings does Aisyah have this week?" |
| `member_workload` | "Who has the most open work?" |
| `kpi_status` | "Who is behind on KPI this month?" |
| `pipeline_summary` | "Which deals are late, and how much are they worth?" |

**A real answer from Claude**, using the demo team:

> **Who is behind on KPI this month?**
>
> | Behind in December 2026 | Targets met | Revenue | New leads | Meetings held | Follow-ups |
> | --- | --- | --- | --- | --- | --- |
> | Daniel Lim | 0% | RM 0 of RM 10,000 | 0 of 2 | 0 of 4 | 0 of 2 |
> | Aisyah Karim | 50% | RM 8,200 of RM 20,000 | 6 of 5 (achieved) | 2 of 6 | 1 of 4 |
>
> Daniel has nothing counted yet with 78% of the month's working days gone, while Aisyah has beaten the leads target but is behind on revenue, meetings and follow-ups.

**Set it up** (after `npm install` and `npm run seed` in the main folder):

```bash
cd mcp-server
npm install
npm run setup
npm run build
```

`setup` copies the Firebase values and the demo Leader's login from the app's `.env` to `mcp-server/.env`, which stays on your computer.

**Connect Claude Code:** open this folder in Claude Code. It finds [`.mcp.json`](.mcp.json) and asks whether to use the `kitadesk360` server.

**Connect Claude Desktop:** add this to `claude_desktop_config.json` with the full path to the file, then restart Claude Desktop:

```json
{
  "mcpServers": {
    "kitadesk360": {
      "command": "node",
      "args": ["C:/path/to/kitadesk360/mcp-server/dist/server.js"]
    }
  }
}
```

**How it stays safe**

- It contains no code that writes to the database, and a test checks this.
- It uses the normal Firebase client with a demo account, never an admin key, so the security rules decide what it can read.
- It refuses any account that isn't a demo account, so real team data is never sent to an assistant.
- Text typed by users is marked as data, so an assistant is told not to follow instructions hidden in a title or name.

### Build

**Web** (output in `dist`):

```bash
npx expo export --platform web
```

The web app is deployed on Vercel. [`vercel.json`](vercel.json) sends every page to `index.html`, so refreshing any screen works.

**Android APK** with [EAS Build](https://docs.expo.dev/build/introduction/) (needs a free Expo account):

```bash
npx eas-cli build --platform android --profile preview
```

## Known limits

- **iOS** is supported in the code but untested: installing it on an iPhone needs a paid Apple Developer account.
- **Web reminders** show as a banner while the app is open. Browsers can't schedule them for closed tabs.
- **Phone reminders** pick up a change made by a teammate the next time you open the app, even though the notification about the change arrives straight away.
- **Receipt reading** needs the internet the first time, to download the reader. Faded or creased receipts may need correcting by hand.
- **One organisation per person** in this version.

## Project structure

```
app/              screens and layouts (Expo Router)
src/
  components/     shared UI: header, cards, buttons, fields, lists
  config/         feature flags and settings
  features/       one folder per feature, with its logic, screens and tests
  lib/            Firebase setup and helpers
  store/          Zustand stores
  theme/          colours, typography and spacing
scripts/          demo data, icons and rules test runner
rules-tests/      security rules and their tests
mcp-server/       read-only connection for AI assistants
docs/screenshots/ README screenshots
```

## Author

Built by **Syarifah Radzi**, Web & Mobile App Developer. See also [Planner](https://planner.norsyarifah.my) (React Native) and [Work Style Quizzes](https://disc.norsyarifah.my) (Flutter).

## Copyright

© 2026 Syarifah Radzi. All rights reserved.

The code is public so you can read it, and run it on your own computer to try it, as part of my portfolio. Please ask before using it for anything else. See [LICENSE](LICENSE).
