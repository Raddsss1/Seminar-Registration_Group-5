# Event-O seminar registration

The app now includes public seminar browsing, search and category filters,
seminar details, seat reservations, My registrations, and cancellation before
the seminar starts. Organizer and admin accounts can publish free seminars and
view their own seminars with aggregate registration counts.

## Admin dashboard

Admin login opens `#/admin/database`. The dashboard includes:

- **Database:** view registered attendees and event organizers, search by name,
  email, or organization, and filter by account type or access status.
- **List of events:** review events across all organizers, including schedules,
  venues, capacity, registration counts, and published or cancelled status.
- **Manage accounts:** view and edit attendee and organizer profiles, suspend app
  access, and restore access. Accounts, events, and bookings are retained.

**Number of admins:** the database supports multiple admin accounts; there is no
fixed maximum. Each new admin can sign up using an unused email address and a
valid private admin key, even when other admins already exist. The key is checked
on the server. Ordinary signup cannot grant admin access, and the dashboard does
not provide a feature to change account roles.

**Signup requirements:** first name, last name, unused email, a password of at
least 12 characters, password confirmation, and the private admin key. The admin
key is needed for signup only, not for subsequent logins.

**Access requirements:** a registered Supabase login account with a matching
`public.profiles` row, `role = 'admin'`, and `is_active = true`. Log in with that
account's email and password and select **Admin**. Selecting Admin alone does not
grant permission. Admin-only operations also check the account's role and active
status in the database. Successful login opens the admin dashboard automatically.

## Separate organizer dashboard

Organizer login opens `#/organizer/events`. Its own workspace has My events,
Create event, Registered attendees, and Event QR codes. Admin accounts can use
the same workspace for events they own; this does not grant cross-organizer access.
The landing page is for signed-out visitors only. Existing signed-in sessions
go directly to their role's dashboard, including when opening the root URL,
`#/home`, public section links, or the other role's workspace. Correct dashboard
subpages and event QR links are retained. Log out to view the homepage.

**Existing Supabase projects:** run `supabase/organizer-dashboard.sql` once in
the SQL Editor, after `schema.sql` and `seminars.sql`. It adds the event status
and the owner-scoped edit, cancellation, and attendee-list functions, and updates
registration to reject cancelled events. Existing events remain published.
Do not rerun the older table-creation scripts. No existing accounts or bookings
are removed. This migration is independent of the attendee profile-edit migration.

Organizers can:

- Create and immediately publish a free event with a Philippine-time schedule.
- Edit their own upcoming published events. Capacity cannot fall below the current
  registration count; the check and registrations share an event-row lock.
- Cancel an upcoming event after confirmation. New registrations close, while
  existing bookings and attendee lists remain. Cancelled events cannot be edited
  or reopened in this version. Past/in-progress events are read-only.
- See registered attendees' names, current sign-in emails, employment status,
  and registration times, searchable by name or email. Another organizer or an
  attendee cannot call the roster function for that event.
- Select an event, generate its QR image, and download the PNG. The QR links to
  the attendee registration flow; it is not an attendance or access pass.

Event updates and cancellations do not send emails. Organizers should tell
registered attendees about changes themselves. Cancellation is shown in attendee
bookings, and old QR links display the cancelled state without a booking button.
Events are retained rather than deleted.

To verify live, create an event as one organizer, register as an attendee, then
return to Registered attendees in the organizer workspace. Try editing the event,
downloading its QR, and cancelling it. Use another organizer account to confirm
that it cannot manage that event or view its attendee list. The automated checks
use isolated data and cannot apply the migration to your Supabase project.

## Separate attendee dashboard

Attendee login opens `#/attendee/events`, separate from the public landing page
and organizer tools. The workspace has Available events, My registrations,
Join via QR, and My account. Private routes require a signed-in attendee profile.
Signed-in attendees stay in the dashboard; the homepage becomes available after
logout. Reloads preserve the current dashboard page through the URL. The app waits
for session and profile loading before choosing a page, so an existing account does
not briefly see the homepage. A failed profile lookup shows retry/logout actions
instead of the public landing page.

**Existing Supabase projects:** run `supabase/attendee-dashboard.sql` once in the
SQL Editor, after the earlier `schema.sql` and `seminars.sql` setup. This adds a
profile-editing function; it does not change existing bookings, accounts or roles.
Do not rerun the older table-creation scripts. Browsing and booking use the existing
seminar setup; profile saving needs this new function.

My account supports first/last name and employment status, sign-in email changes,
and password changes after verifying the current password. Only the current
attendee's editable profile fields can be updated; the role cannot be changed.
Email changes use Supabase's confirmation settings and email rate limits. Add your
app origin/path to the Supabase redirect allowlist; confirmation returns to that
address. The live email-delivery flow still needs testing in your Supabase project.

### Join via QR

1. Open an event's details and choose Show event QR. Organizers can download the
   code and share it with attendees. QR links contain only the event ID and app URL.
2. In the attendee workspace, choose Join via QR. Start the camera, upload a QR
   image (up to 10 MB), or paste the event link/ID.
3. Review the event, then choose Reserve my seat. Scanning never books automatically;
   the same seat-limit, duplicate-booking and start-time rules still apply.

Opening a shared QR link while signed out prompts for attendee login and retains
the event in the URL. Unrelated/external QR links are rejected. Unknown events
show a not-found message. QR scanning is for registration, not attendance check-in.

Camera scanning needs HTTPS or localhost and camera permission. For a real phone,
deploy on an HTTPS URL and generate the QR from that URL: another device cannot
open your computer's localhost URL. QR-image upload and pasting links remain
available when a camera is absent or denied. Image decoding happens in the browser;
images are not uploaded to Supabase. The camera is released when stopped or when
leaving the scanner.

## Activate the seminar flow

For the Supabase project already used for login:

1. Open the project's SQL Editor.
2. Open `supabase/seminars.sql` from this project, copy its contents into a new
   SQL query, and run it once. It adds two tables, access policies and booking
   functions without changing existing profiles. Do not rerun `schema.sql` on
   an existing project.
3. Return to the app and select Seminars > Refresh (or reload the page).

For a brand-new Supabase project, first run `supabase/schema.sql`, then
`supabase/seminars.sql`, `supabase/attendee-dashboard.sql`, and
`supabase/organizer-dashboard.sql` before signing up. Put your project URL and publishable
key into `.env.local` beside `package.json`:

```dotenv
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
```

Use a publishable/legacy anon key, never a secret/service-role key. Restart
`npm run dev` after changing this file. Configure your app URL in Supabase's
Authentication URL Configuration for email confirmation redirects.

## Test the complete flow

1. Log in as an organizer. In the organizer dashboard, select Create event.
2. Fill in the title, description, organization, category, location, dates and
   capacity. Dates are explicitly Philippine time (UTC+8), regardless of your
   device timezone. Use tomorrow's date and one seat for a quick capacity test.
3. Publish. The event appears in My events and in the public seminar list.
4. Log out and log in as an attendee. In the attendee dashboard, open the seminar's details and choose
   Reserve my seat. It should appear in My registrations, including after a reload.
5. Another attendee should see that the seminar is fully booked.
6. Back in the first attendee account, open My registrations, select Cancel
   registration and confirm. The seat becomes available again.
7. Refresh in the second attendee account and reserve that seat.
8. Try search and category filters, plus the layout on a narrow screen.

Only attendee accounts can reserve seats. Organizers/admins publish seminars.
Existing accounts retain the role in `public.profiles`; selecting another role
on the login form does not change account permissions. No attendees' names or
email addresses are exposed in public availability counts.

All seminars in this version are free and published immediately. Deleting events,
payment collection, certificates, and booking/update emails are not included.
Attendee registration and cancellation stop at the
seminar's start time. Counts update after mutations or Refresh; they are not
realtime subscriptions. Public browsing only shows upcoming seminars, while
My registrations and My events retain past sessions. Cancelled events are hidden
from public/upcoming browsing but remain in existing registrations.

## Public contact address

The Contact links in the header, footer, and final invitation lead to the Contact
section. To show your real public email address, set `VITE_CONTACT_EMAIL` in
`.env.local` and restart the development server. Set the same variable before
building a deployment. An empty/invalid value shows an honest help/FAQ fallback
instead of a fake address or a form that does not deliver messages.

The email link opens the visitor's email app; Event-O does not send or store
support inquiries. This address is public, so use a team inbox intended for visitors.

## Navigation and dialog checks

Mobile navigation uses a disclosure menu below 1024px. Login/logout stays
available in the header. Escape closes the menu and returns focus to its toggle;
links, outside clicks and switching to desktop also close it.

All dialogs use native modal dialogs with background interaction blocked, a
keyboard Tab loop, focus return, and shared scroll locking for nested dialogs.
Only the top dialog handles Escape. While a request is being submitted, dismissal
is disabled to avoid closing an unfinished operation. Dialog headers stay visible
while long forms scroll within the available viewport. Role/status choices use
native radio buttons with arrow-key support, and keyboard focus has a visible outline.

```text
npm test
npm run lint
npm run build
npm run test:ui
```

The tests use an isolated in-memory PostgreSQL database (PGlite). They exercise
the actual SQL migration, user isolation, role restrictions, capacity, duplicate
bookings, cancellation, and closed sessions. Form tests verify Philippine-time
conversion and input validation. They do not contact your Supabase project or
send emails. Row locks serialize registration/cancellation for each seminar;
the local tests check seat limits sequentially, not multi-connection load.
Verify the live flow after applying the SQL in your Supabase project.

The browser tests start a separate app on port 4175 with fake Supabase settings
and intercepted responses; they do not use your `.env.local` account or send
emails. They check navigation at 320/768/1024/1440px, nested focus/scroll handling,
short screens, validation, keyboard role selection and busy dialogs. Attendee
tests also cover dashboard access, profile/email/password updates, QR-image
decoding, login return links, and camera release using a simulated device. No real
camera is activated and no live account changes or emails are sent by the tests. Windows
uses the installed Microsoft Edge browser. On other platforms, install Playwright's
Chromium with `npx playwright install chromium`, or set
`PLAYWRIGHT_BROWSER_CHANNEL` to an installed browser channel.

Organizer browser checks cover creation, editing, cancellation, roster search,
owner-filtered event loading, role access and QR downloads at phone/desktop sizes.
Database tests exercise the actual organizer migration, cross-organizer denial,
roster privacy, capacity validation, and cancelled-event booking protection.

Routing checks cover restored sessions, guest-only homepage access, redirects
from the other role's URLs, preserved QR event links, profile-loading failures,
and wrong-account-type login errors. The role is read from the database profile;
a sign-in is exposed to the page only after its account-type check succeeds.

## Original starter notes

# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is enabled on this template. See [this documentation](https://react.dev/learn/react-compiler) for more information.

Note: This will impact Vite dev & build performances.
You can also try [the experimental native React Compiler support in plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react/README.md#rust-react-compiler) by using `compiler: true` in the plugin options instead of using the Babel plugin.

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
