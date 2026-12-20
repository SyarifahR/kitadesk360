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
