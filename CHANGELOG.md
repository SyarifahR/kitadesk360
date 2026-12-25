# Changelog

All notable changes to KitaDesk360 are listed here.

## 1.4.0

### Ask about the team
- A new Ask page, from Home or More, answers eight ready-made questions, such as "Who is behind on KPI?" or "What's overdue?"
- Choose one person, and a month for KPI and revenue questions. Tap an answer to open it.
- The answers are worked out inside the app from the same numbers as the other pages. Nothing is sent to an AI service.

### Appearance
- Royal blue, Teal and Gold now each change the header, background and wallpaper, not only the buttons.
- New wallpapers with clear shapes: Plain, Mist, Waves, Orbs, Dots and Triangles.
- Changing the look is smooth, with no freezing.

### Fixes from a full test of the app
- When two people work on the same item, deal, target or setting, both people's changes are kept.
- A claim that was changed a moment ago has to be checked again before it can be approved.
- Pages close as soon as someone loses the right to see them.
- A deleted item is really gone after a page refresh or signing out, and its page says it was deleted.
- The calendar shows finished work in past months, and moves on by itself after midnight.
- Pages say when a list is cut off or still loading, instead of showing a wrong zero.
- A reminder no longer covers the page while the app is open.
- Long names are shown in full on their own page, and popups are centred on wide screens.
- Better keyboard and screen reader support on the web.

### Update together
- Everyone in a team should use the same version. Older Android versions still work, but items deleted there can't be told apart from items you can't open.

## 1.3.0

### Ask an AI assistant about the team
- A small MCP server in `mcp-server/` lets an AI assistant, such as Claude, answer questions about the demo team: "Who is behind on KPI this month?" or "What is overdue?"
- Six tools: team summary, overdue items, upcoming meetings, workload, KPI status and deal pipeline. They use the same counting rules as the app, so the numbers match.
- Read-only: it can't add, change or delete anything. It signs in with a demo account, and the database rules still apply.
- It runs on your own computer and is free. The app itself does not change.

## 1.2.0

### Sales
- A new Sales button in the bottom bar, with KPIs, Deals, Claims and Clients.
- The Owner chooses who can see sales numbers: everyone in the team (the default), or only the person and Leaders.

### KPIs
- Monthly targets for revenue, deals won, new leads, meetings held and follow-ups, with progress rings and an Achieved, On track or Behind label.
- Progress is counted from deals and finished work, so nothing is entered twice.
- Leaders set targets. Members can propose their own, and a Leader or the Owner agrees or turns them down.
- An optional leaderboard, off until the Owner turns it on.

### Deals
- A board with six stages, from Lead to Won or Lost. Drag a deal to move it, or change the stage on its page.
- Revenue won per month and per person, and a commission estimate that only the person, Leaders and the Owner can see.

### Expense claims
- Send a claim for petrol, toll, parking, meals or something else. Leaders and the Owner approve it, or reject it with a reason.
- Scan a receipt to fill in the amount, date and shop. The photo is read on the device and never saved or uploaded.
- Monthly totals for each person, and phone notifications for new claims and decisions.

### Clients
- A shared clients list with call and WhatsApp buttons, linked to appointments, tasks and deals.
- Client names from older appointments can be added to the list in one go.

### Improvements
- My tasks and Team tasks are now one Tasks page with a switch.
- Switching between tabs inside a page is much faster, especially on phones.
- Save buttons stay visible at the bottom of every form.
- The demo team now has sample clients, deals, targets and claims.

## 1.1.0

### Team chat
- A Chat tab with a team channel for everyone and private direct messages between two people. Text only.
- @mentions, unread counts, and "Seen" in direct messages.
- Edit or delete your own messages. The chat shows that a message was edited or deleted.
- Direct messages can be read only by the two people in them, not even by the Owner.

### Announcements
- The Owner and Leaders post news for the whole team.
- Home shows the latest announcements one at a time. The card flips by itself, or you can swipe, drag or press the dots.
- A "New" label and a count on the Home tab until you open the board.

### Notifications
- Android notifications for direct messages, the team channel and announcements. Tapping one opens the right page, and the chat you have open stays silent.
- Direct messages and the team channel each have their own choice: all messages (the default), only mentions, or none. Announcements have a switch.

### Improvements
- The message box moves smoothly together with the phone keyboard.
- The labels in the bottom bar no longer overlap the icons on tablets and wide screens.
- The demo team now has sample chats and announcements.

## 1.0.1

### Notifications
- Android notifications for comments, mentions, new requests, answers, and date or time changes, even when the app is closed.
- A Notifications page under More. Choose all comments (the default), only mentions, or none, and switch each kind of work update on or off.
- Quiet hours, and an option to hide names and messages in notifications.
- Every new comment now also shows under the bell, unless you choose only mentions or none. Opening an item marks its notices as read.
- Opening a comment notification takes you straight to that message and outlines it for a moment.
- A comments button beside an item's name shows how many comments are new and jumps to the first of them.

## 1.0.0

The first release: accounts, organisations, shared work, calendar, dashboards, history, reminders and a demo team.

### Accounts and organisations
- Sign up with email, password, full name, a unique username and a job title. Email verification and password reset by email.
- Profile page to change your details, password and optional photo.
- An Owner creates the organisation and shares a join code. The Owner and Leaders approve or reject requests to join.
- Three roles: Owner, Leader and Member. The Owner sets the organisation's name, time zone, currency and working hours.

### Appointments, meetings and tasks
- Each item has one person in charge (the PIC), optional people involved (up to 50 in total), a priority, a status, notes and exact times.
- Work given to someone else waits until they accept it. They can send feedback first.
- Each item is visible to the whole team, to chosen people, or only to its creator.
- Only the creator and the PIC edit the details, and only the PIC changes the status. Everyone involved ticks their own part done.
- Only the creator deletes an item, with a few seconds to undo. The Owner can delete items left behind by someone who is no longer in the team.
- Comments for the people involved, with @mentions, editing and deleting.
- Call or WhatsApp a client from the appointment, and open links in notes.
- My tasks: a personal priority list you drag into order. Team tasks: everyone's visible work, grouped by person. Both filter by type and time.

### Calendar
- Day, week and month views, coloured by type, for everyone, only you, or one teammate.
- Tap a date, a time or an item to add, open, reschedule, edit or delete.
- Drag items to another time or day, or swap items that overlap, with undo.

### Dashboards, history and notices
- "My Day" shows today, overdue items, your priorities and your recent activity. "Team" shows the week, the workload and overdue items per person, and upcoming meetings.
- Change history for the whole team or just you, with filters. Entries can't be changed or deleted.
- Notices for assignments, answers, feedback, mentions and time changes, on Home and in a panel under More.

### Reminders
- Personal phone notifications, from the start time up to 1 day before, that follow changes to the item. On the web, a banner shows while the app is open.

### Look and feel
- Light and dark themes, three accent colours and five backgrounds. Every text colour pair passes WCAG AA contrast.
- The KitaDesk360 logo, app icon and splash screen.

### Demo and safety
- "Try as Head" and "Try as Sales Executive" open a sample sales team without an account. `npm run seed` resets it.
- Firestore security rules check every read and write, with automatic tests on the Firebase emulator.
- Firebase App Check support on the web.
