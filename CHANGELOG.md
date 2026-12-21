# Changelog

All notable changes to KitaDesk360 are listed here.

## Unreleased (v1.0.0)

- Project set up with Expo Router and TypeScript.
- Feature flags for each release.
- KitaDesk360 theme: navy and royal blue palette, Barlow typography, spacing and shapes, with a test that every text colour pair meets WCAG AA contrast.
- KitaDesk monogram logo (square mark and horizontal lockup) used for the app icon, Android adaptive icon, splash screen, web favicon and sign-in screen.
- Shared components: header, cards, buttons, text field, chips, progress bar, empty state.
- A clear "Firebase is not configured" screen when settings are missing.
- Accounts: sign up with email, password, full name, unique username and job title; sign in; reset password by email; email verification with a reminder and resend.
- Signed-in sessions stay signed in on phones and in the browser.
- Screens are protected by sign-in state, so each person only sees the screens meant for them.
- Organisations: an Owner creates the team and gets a join code like KD-7F3K9Q, which they can copy or replace.
- Join with a code: people confirm the team name and send a join request, then see a "Waiting for approval" screen that updates by itself.
- Owners and Managers approve or reject join requests; everyone sees the team list with each person's role.
- App tabs: Home, Calendar, Items and More.
- Profile: edit full name, username and job title (your team sees the change straight away), and change your password.
- Optional profile photo: pick one from your phone or computer, change or remove it any time. Without one, your initials show.
- Organisation settings: the Owner changes the name, time zone, currency and working hours (picked from a list of times, no typing); everyone else sees a summary.
- Team members: the Owner makes people Managers or Members; the Owner removes anyone, and Managers remove Members. A removed person can join another team.
- Items: create appointments (client, phone, location), meetings (attendees, location) and tasks (due date), with priority, status, notes and reminder choices. Dates come from a calendar picker and times from a list.
- Item details: change status in one tap, Call or WhatsApp the client, duplicate, edit, and delete with a few seconds to undo.
- Items can be assigned to several people. Owners and Managers assign anyone; Members assign themselves.
- Each item can be seen by the whole team (default), by chosen people, or only by its creator.
- Only the people involved (the creator and the assignees) can edit an item. Only the creator deletes it or changes who is assigned and who can see it.
- Someone assigned by mistake can decline with a reason. The item goes back to the creator, who gets a notice, and the reason shows in the item's comments.
- Comments on items, with a "For your attention" card on Home for new assignments, declines and comments.
- Items tab redesigned: a compact filter bar (Mine or Team, Open or Done), a filter panel (people, type, when, priority, status), grouping by person, date or type with collapsible groups, and tidy rows with a one-tap done button.
- Every meeting and task has one PIC (person in charge) plus optional people involved. Only the PIC changes the status; everyone else sees who the PIC is.
- People involved tick their own part done, which updates their own list. The PIC and the creator see who has ticked.
- Reminders are personal: everyone involved sets their own, and only they see them.
- Comments are a compact chat inside each item, visible only to the people involved. Type @ to mention someone; only mentioned people are notified. You can edit or delete your own messages, and the change stays visible.
- Headers stay fixed at the top of every screen. On an item's page, "Waiting for you" and the item summary stay fixed below the header (the summary shrinks to its title while you scroll), Status and My reminders are side-by-side dropdowns, the client tile is smaller, and comments take at most 60% of the screen.
- My tasks is a single priority list you drag to reorder; the layout switch and board view are gone. Filters are two small dropdowns, Type and When, instead of the filter panel.
- The KitaDesk360 mark sits next to the title in the headers.
- Notifications panel: tap the bell on More to see your notifications, open the task from each one, or clear them all.
- Links in notes can be tapped.
- Job title is a short dropdown that also lists titles your teammates typed; type your own with "Other".
- The item page no longer has a Duplicate button, and the summary tile reopens smoothly when you scroll back up.
- The Manager role is now called Leader, so anyone who leads a group can have it whatever their job title.
- Fields stay above the phone keyboard while you type, and editing a comment puts the cursor straight in the box.
- Calendar with day, week and month views, colours by type, a filter for everyone, only mine or one teammate, and a small popup when you tap a date, a time or an item: add new, reschedule, edit or delete.
- Exact times: type any hour and minutes, or pick a 30-minute suggestion.
- Drag items in the day and week calendar to change their time or day, or swap items that share an hour. The change shows in My tasks too, and can be undone.
- Home dashboards: "My Day" (today, overdue, your priorities, your recent activity) and "Team" (this week at a glance, workload and overdue per person, upcoming meetings, recent activity).
- Change history page (More, or "History" on the dashboards): the whole team's changes or just yours, grouped by day, with filters by person, type and date.
- Separate pages for "My tasks" and "Team tasks".
- Assignments now wait for the person to accept them. They appear under "Waiting for you", where you can read the details, send feedback without accepting, accept, or decline. Items you assign to yourself need no acceptance.
- Priority order is personal: only people who accepted an item can place it in their own priority list.
- Notices for assignment requests, acceptances, declines, feedback, @mentions and changes to the date or time.
- Three layouts in My tasks: List (grouped), Priority list and Board.
- Priority list: sorted by your own order, then priority, then due date. Drag the handle to reorder; each move saves only the item you moved and is recorded in the history. Items you ranked by hand show a pin, and "Sort automatically again" undoes it.
- Board with To do, In progress and Done columns: drag a card by its handle to change its status.
- Long-press any item (or tap its ⋮ button) for quick actions: open, edit, change status, move up, down or to the top, and delete (creator only).
- Existing items are converted automatically: each keeps its one assignee and becomes visible to the whole team.
- Appearance settings: light, dark or match the device; royal blue, teal or gold accent; and a subtle background (plain, mist, waves, orbs or dot grid). Every colour combination is tested for WCAG AA contrast.
- Every create, edit, status change, reassignment and delete is recorded in the team's change history.
