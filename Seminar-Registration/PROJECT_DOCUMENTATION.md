# Event-O: Feature and Technology Documentation

This guide explains what each feature uses, where its code lives, and how data
moves through the application. [README.md](README.md) is the user-facing feature
overview. This document describes the repository implementation; live features
also depend on the matching Supabase SQL, deployed functions, and configured secrets.

## 1. Main technologies

| Technology | What it is used for | Main reference |
| --- | --- | --- |
| React and React DOM | Components, forms, state, context, dialogs, and rendering the app | [src/main.jsx](src/main.jsx), [src/App.jsx](src/App.jsx) |
| JavaScript and JSX | Frontend behavior and component markup | [src](src) |
| Vite | Local development, production builds, and splitting large features into separate bundles | [vite.config.js](vite.config.js) |
| Tailwind CSS | Responsive layouts, colors, spacing, forms, and dashboard styling | [src/index.css](src/index.css) |
| Framer Motion | Scroll and entrance animations in How It Works, including reduced-motion support | [HowItWorks.jsx](src/components/HowItWorks.jsx) |
| Lucide React | Interface icons | [Navbar.jsx](src/components/Navbar.jsx), [OrganizerDashboard.jsx](src/components/OrganizerDashboard.jsx) |
| Supabase JavaScript client | Calls to authentication, database tables, SQL functions, and Edge Functions | [supabase.js](src/lib/supabase.js) |
| Supabase Auth | Login accounts, password authentication, sessions, and email/password changes | [AuthProvider.jsx](src/context/AuthProvider.jsx), [account.js](src/lib/account.js) |
| PostgreSQL in Supabase | Profiles, events, bookings, attendance, cancellations, and email jobs | [supabase SQL files](supabase) |
| Supabase Edge Functions and Deno | Server-only admin signup and confirmation-email processing | [supabase/functions](supabase/functions) |
| qrcode | Generates public event QR images and personal attendance QR images | [EventQrDialog.jsx](src/components/EventQrDialog.jsx), [AttendanceTicketDialog.jsx](src/components/AttendanceTicketDialog.jsx) |
| qr-scanner | Reads QR codes from the camera or an uploaded image | [JoinViaQr.jsx](src/components/JoinViaQr.jsx), [AttendanceScanner.jsx](src/components/AttendanceScanner.jsx) |
| ExcelJS | Produces real .xlsx attendee and cancellation-history workbooks | [attendance-export.js](src/lib/attendance-export.js) |
| Nodemailer and Gmail SMTP | Sends registration confirmations with personal QR attachments from a Gmail account | [registration-confirmation function](supabase/functions/registration-confirmation/index.ts) |
| ESLint and React Compiler tooling | Code checks and React build transformations | [eslint.config.js](eslint.config.js), [package.json](package.json) |

Frontend dependencies and version ranges are declared in [package.json](package.json),
with resolved versions in [package-lock.json](package-lock.json). Server-only
dependencies are pinned in each Edge Function's imports; they are not browser secrets
or additional frontend services.

## 2. How the parts connect

```mermaid
flowchart TD
  UI[React browser app] --> Auth[Supabase Auth]
  UI --> RPC[Database queries and protected SQL functions]
  RPC --> DB[PostgreSQL records]
  DB --> Jobs[Registration email jobs]
  Jobs -->|Database webhook| Mail[Confirmation Edge Function]
  UI -->|Authenticated email request| Mail
  Mail -->|Read and claim job| DB
  Mail -->|Gmail SMTP with QR attachment| Inbox[Attendee inbox]
  UI -->|Organizer scans personal QR| RPC
```

The browser handles presentation, QR image generation/reading, and Excel downloads.
PostgreSQL enforces booking and attendance rules. Edge Functions perform privileged
operations and use private credentials. The frontend does not contain Gmail or
Supabase service-role credentials. No separate Express server is used.

## 3. Public website features

| Feature | What is used | How it works |
| --- | --- | --- |
| Homepage and navigation | [Navbar](src/components/Navbar.jsx), [Hero](src/components/Hero.jsx), [Footer](src/components/Footer.jsx), React state, Tailwind | Shows public information and a mobile menu. Signed-in users are routed to their dashboard. |
| How It Works and feature sections | [HowItWorks](src/components/HowItWorks.jsx), [Features](src/components/Features.jsx), Framer Motion and CSS | Explains booking and organizing with responsive sections and animation. |
| FAQ and calls to action | [FAQ](src/components/FAQ.jsx), [CTA](src/components/CTA.jsx) | Presents help and entry points to authentication or event browsing. |
| Public event browsing | [SeminarHub](src/components/SeminarHub.jsx), [seminars.js](src/lib/seminars.js), seminars table | Loads events and aggregate registration counts, then displays upcoming, non-cancelled events. |
| Search and categories | SeminarHub, [seminar-format.js](src/lib/seminar-format.js), JavaScript filtering | Filters the loaded public events by text and category. |
| Event details and availability | [SeminarDialog](src/components/SeminarDialog.jsx), get_seminar_availability SQL function | Displays details and remaining seats without publicly exposing attendee identities. |
| Contact | [Contact](src/components/Contact.jsx), [site.js](src/config/site.js), mailto links | Opens the visitor's email app when a valid public contact address is configured. This is separate from booking emails and is not a stored support form. |

## 4. Authentication and dashboard access

| Feature | What is used | Data and access rules |
| --- | --- | --- |
| Attendee/organizer signup | [SignUpModal](src/components/SignUpModal.jsx), [supabase.js](src/lib/supabase.js), Supabase Auth signUp | Auth creates the login; handle_new_user creates the profile. Public signup accepts attendee or organizer roles only. |
| Login | [LogInModal](src/components/LogInModal.jsx), signInWithPassword, profile lookup | The app verifies that the selected account type matches the actual active database profile before exposing the session to the dashboard. |
| Forgot password | [ForgotPasswordForm](src/components/ForgotPasswordForm.jsx), [ResetPassword](src/components/ResetPassword.jsx), Supabase Auth resetPasswordForEmail and updateUser | All three login roles can request a reset email. The verified PASSWORD_RECOVERY event opens the reset form before dashboard routing. Users choose and confirm a new password, then log in again. Missing, expired, and reused links offer another email request. No admin signup key is required. |
| Restored sessions and greeting | [AuthProvider](src/context/AuthProvider.jsx), [AuthContext](src/context/AuthContext.js), [DashboardGreeting](src/components/DashboardGreeting.jsx) | Loads the signed-in user and profile, provides shared authentication state, and displays the available name. |
| Role-specific dashboard routing | [App](src/App.jsx), [workspace-access.js](src/lib/workspace-access.js), the three routing helpers | Uses hash URLs and the profile's role to choose the dashboard. Preserves valid dashboard subpages and event links. No React Router package is used. |
| Suspended access | is_active, event_o_account_active, require_active_actor | Database checks protect mutations. The frontend periodically checks access and offers logout when access is suspended. Suspension does not delete accounts or bookings. |
| Logout | [AuthControls](src/components/AuthControls.jsx), Supabase Auth | Ends the session and returns the user to the public flow. |
| Account updates | [AccountSettings](src/components/AccountSettings.jsx), [account.js](src/lib/account.js) | Attendee/organizer SQL functions update only permitted profile fields. Supabase Auth handles email changes and password changes after current-password verification. |

Routing helpers: [attendee-routing.js](src/lib/attendee-routing.js),
[organizer-routing.js](src/lib/organizer-routing.js), and
[admin-routing.js](src/lib/admin-routing.js).

Password reset emails are sent by **Supabase Auth's email service**, separately
from the Gmail booking-confirmation Edge Function. Supabase Authentication URL
Configuration must allow `https://event-o-eta.vercel.app/?password-reset=1`
(and `http://localhost:5173/?password-reset=1` for local use). The Site URL should
be the production website. Auth email delivery depends on Supabase's email/SMTP
configuration and rate limits; Gmail credentials in Edge Function secrets do not
configure Auth SMTP. Recovery state stores only the user ID and a one-hour expiry
in session storage, never an additional copy of the email link or tokens. A
restored recovery state is accepted only for the same authenticated user.

**Gmail-only signup:** [signup-email.js](src/lib/signup-email.js) validates and
normalizes new signup emails. Both signup forms and their client helpers use it;
the admin Edge Function also checks the exact gmail.com domain.
[gmail-signup.sql](supabase/gmail-signup.sql) adds a BEFORE INSERT trigger on
auth.users to enforce the rule even for direct Auth API calls. The rule applies
to new accounts; it does not delete existing users or change their login/email-update flows.
Uppercase domain names are accepted, while other providers, subdomains, and
lookalike suffixes such as gmail.com.example are rejected. This domain check does
not replace email ownership verification by Supabase Auth.

## 5. Attendee features

| Feature | What is used | How it works |
| --- | --- | --- |
| Available events and My registrations | [AttendeeDashboard](src/components/AttendeeDashboard.jsx), SeminarHub, listMyRegistrations | Combines events with the current attendee's bookings. Other attendees' bookings remain private. |
| Reserve a seat | register_for_seminar SQL function, profiles and registrations tables | Requires an attendee account, locks the event row, checks capacity and duplicate registration, and rejects cancelled or started events. |
| Cancel a registration | cancel_seminar_registration SQL function | Before the start time, saves a cancellation-history row and removes the active booking, releasing its seat. |
| Join via QR | JoinViaQr, qr-scanner, [event-qr.js](src/lib/event-qr.js) | Reads a public event code from camera/image/pasted input, validates the link or ID, and opens details. Booking still requires attendee confirmation. |
| Personal attendance ticket | AttendanceTicketDialog, [attendance-ticket.js](src/lib/attendance-ticket.js), get_my_attendance_ticket | Loads the caller's active booking and creates a downloadable QR. The code contains an event ID and private random ticket token, not a name or email. |
| Existing-booking email request | AttendanceTicketDialog, registration-confirmation Edge Function | Requests the confirmation for the current attendee's booking. Already-sent jobs are not normally resent. |

Cancelling invalidates the old ticket because its active registration is removed.
Rebooking generates a new token. A public event QR and a personal attendance QR
are different formats and cannot be used interchangeably.

## 6. Organizer event management

| Feature | What is used | How it works |
| --- | --- | --- |
| Organizer navigation and event list | [OrganizerDashboard](src/components/OrganizerDashboard.jsx), [organizer.js](src/lib/organizer.js) | Loads owned events and aggregate booking counts; provides event selection, search, and status filters. |
| Create an event | [CreateSeminarForm](src/components/CreateSeminarForm.jsx), seminarPayload, seminars insert policy | Validates title, description, venue, capacity and schedule. The database verifies the organizer and ownership. Events publish immediately and are free. |
| Edit an event | update_organizer_event SQL function | Locks the owned event, permits only upcoming published events, and prevents reducing capacity below active bookings. |
| Cancel an event | cancel_organizer_event SQL function, confirmation dialog | Marks an owned upcoming event cancelled without deleting registrations. New bookings and QR check-in close. |
| Public event QR | EventQrDialog, qrcode, eventJoinLink | Creates a PNG linking to attendee event registration. QR images are generated locally in the browser. |
| Organizer account | AccountSettings, update_organizer_profile | Updates organization and representative details without granting role changes. |

Date inputs explicitly use UTC+8 before conversion to ISO timestamps.
formatSeminarDate displays dates using Intl.DateTimeFormat and Asia/Manila.
This avoids treating an organizer's schedule as the viewer's local timezone.

## 7. Event status and attendance

| Feature | What is used | How it works |
| --- | --- | --- |
| Upcoming, In progress, Done | [event-status.js](src/lib/event-status.js), starts_at and ends_at | Derives the label from the schedule. Done is calculated, not a cron job or a stored replacement for published status. Cancelled takes priority. |
| Attendance report | [EventAttendees](src/components/EventAttendees.jsx), get_event_attendance_report | Returns attendee rows, status counts, and cancellation history only for the active organizer who owns the event. |
| Manual marking and corrections | mark_event_attendance SQL function | Sets or clears attended_at, records who made the change and when, and supports corrections after the event. Manual marking opens at the start time. |
| Early QR check-in | [AttendanceScanner](src/components/AttendanceScanner.jsx), qr-scanner, parseAttendanceQr, scan_event_attendance | Reads a personal code, matches the selected event, and lets its active organizer record attendance before or during the event. Scanning stops at the end time. |
| Duplicate scan handling | scan_event_attendance, event/registration row locks | Returns already_checked_in for a previously marked booking, preserving the original check-in time. |
| No-shows | Report SQL, event end time and attendance fields | After the end, an active booking without attendance is classified as Didn't come. Cancelled events do not create no-shows. |
| Historical records | attendance_tracking_from and attendance_recorded_at | Old finished events show Not recorded until reviewed when attendance was not tracked at the time. |
| Cancellation history | registration_cancellations table, report SQL | Keeps cancellation times even after rebooking. Latest cancelled participants appear in the current status list only when they have no active rebooking. |

Registered counts active bookings, including people who attended or did not come.
Cancelled bookings are separate. Reports and event labels update approximately
every 30 seconds while open; mutation actions also refresh affected data. This is
polling, not a Supabase Realtime subscription.

Camera access uses browser media APIs through qr-scanner. The camera is requested
only after Start camera and is stopped on scan completion, stop, or component
cleanup. HTTPS or localhost is required for camera access; image upload and pasted
codes provide alternatives. The organizer should check the attendee's identity:
a forwarded static QR still represents the same booking.

## 8. Gmail registration confirmations

**Main files:** [registration-confirmations.sql](supabase/registration-confirmations.sql),
[registration-confirmation/index.ts](supabase/functions/registration-confirmation/index.ts),
[attendance-ticket.js](src/lib/attendance-ticket.js), and [seminars.js](src/lib/seminars.js).

1. Inserting a booking also creates an email job through the queue_registration_email trigger.
2. The app immediately requests confirmation delivery. A configured Database Webhook
   also invokes the function after an email-job INSERT, even if the browser closes.
3. The function verifies the attendee's JWT or a private webhook secret. It looks up
   the recipient from the database, ignoring attendee-supplied recipient addresses.
4. claim_registration_email acquires a job lease and retrieves a verified recipient
   and stable event/ticket data. Cancelled, expired or otherwise ineligible bookings
   are not sent confirmations through this flow.
5. The function generates a personal QR PNG using qrcode and builds plain-text and
   escaped HTML email content with the event details and Philippine-time schedule.
6. Nodemailer sends through smtp.gmail.com on port 465 with implicit TLS, using
   GMAIL_USER and GMAIL_APP_PASSWORD from server secrets. The QR is an inline PNG
   attachment and is not fetched from an external QR-generation website.
7. begin_registration_email_smtp and finish_registration_email track the handoff
   and result. Completed jobs are not sent again. Definite failures can be retried;
   ambiguous results require owner review rather than risking a blind duplicate.
   The delivery_uncertain flag preserves that review requirement after a lease expires.

SMTP does not guarantee exactly-once delivery, and Gmail acceptance does not
guarantee inbox delivery. The in-app QR remains available if email fails. Gmail
account limits apply. Booking emails are separate from Supabase Auth's account
verification and email-change messages. Event-update and event-cancellation emails
are not implemented.

## 9. Excel spreadsheet exports

**Main files:** [attendance-export.js](src/lib/attendance-export.js) and EventAttendees.

- ExcelJS is imported when an export is requested, rather than with the initial page.
- The attendee export uses the currently searched/filtered rows. Cancellation-history
  export uses all history entries returned for the selected event.
- Separate Attendees and Cancellations exports are real .xlsx workbooks, not renamed CSV files.
- Headers, column widths, alternating row backgrounds, a frozen header and Excel
  filters make the workbook readable and searchable.
- Dates are encoded as Excel date cells using Philippine wall-clock time, with
  UTC+8 stated in the column headings. Names and other user values are text cells,
  including strings that resemble formulas.
- A browser Blob, object URL and temporary download link save the file locally.
  Exporting does not upload attendee records to another spreadsheet service.

## 10. Admin features

| Feature | What is used | How it works |
| --- | --- | --- |
| Admin signup with key | [AdminSignUp](src/components/AdminSignUp.jsx), [admin-signup.js](src/lib/admin-signup.js), [admin-signup Edge Function](supabase/functions/admin-signup/index.ts) | The server checks the private admin key, creates a new Auth account and verifies its admin profile before reporting success. Multiple admins are supported. |
| Automatic admin role assignment | [admin-key-signup.sql](supabase/admin-key-signup.sql), trusted Auth app_metadata | Database triggers recognize a server-only marker during profile creation or the later Auth metadata update. User-editable signup metadata cannot grant admin access. |
| Dashboard and navigation | [AdminDashboard](src/components/AdminDashboard.jsx), admin-routing.js | Opens the Database, List of events, and Manage accounts screens for authenticated admins. |
| Account directory | [AdminAccounts](src/components/AdminAccounts.jsx), admin_list_accounts | Searches, filters, counts and pages through attendee/organizer profiles. |
| View all events | [AdminEvents](src/components/AdminEvents.jsx), admin_list_events | Reviews events across organizers, with search, status filtering, and pagination. |
| Edit account details | [AdminAccountEditor](src/components/AdminAccountEditor.jsx), admin_update_account | Updates allowed attendee/organizer profile fields; it is not a role-promotion or password-edit tool. |
| Suspend and restore access | admin_set_account_active, profiles.is_active | Changes application access while retaining user records, events, and bookings. Admin-only functions call require_admin. |

An admin key is required for admin signup, not later login. Admin access requires
an active admin profile and a matching Auth account. The account-management
directory targets attendees and organizers, not additional admin-role management.

## 11. Database storage and SQL files

| Storage | What it contains |
| --- | --- |
| auth.users | Supabase-managed login identities and Auth metadata. Password processing is handled by Supabase Auth. |
| public.profiles | Role, names/organization details, employment status, and active/suspended access. |
| public.seminars | Owner, description, schedule, venue, capacity, published/cancelled state, and tracking start time. |
| public.registrations | Active event/user bookings, private ticket token, attendance time and recording details. |
| public.registration_cancellations | Retained records of cancelled bookings and their timestamps. |
| public.registration_email_jobs | Email-job identity, private ticket association, saved payload, lease, send status and uncertain-delivery flag. |
| event_o_private schema | Internal helper/trigger functions unavailable to ordinary browser callers. |

| SQL file | Main responsibility |
| --- | --- |
| [schema.sql](supabase/schema.sql) | Profiles, own-profile read policy and Auth-user profile creation trigger. |
| [gmail-signup.sql](supabase/gmail-signup.sql) | Exact gmail.com domain restriction on creation of new Auth accounts. Run after schema.sql, including on existing projects. |
| [seminars.sql](supabase/seminars.sql) | Events, active bookings, public seat counts and initial booking functions. |
| [attendee-dashboard.sql](supabase/attendee-dashboard.sql) | Attendee profile updates. |
| [organizer-dashboard.sql](supabase/organizer-dashboard.sql) | Organizer event management, cancellation rules, roster and booking updates. |
| [organizer-account.sql](supabase/organizer-account.sql) | Organizer account-detail updates. |
| [admin-dashboard.sql](supabase/admin-dashboard.sql) | Admin directory/event tools and active-account enforcement. |
| [admin-key-signup.sql](supabase/admin-key-signup.sql) | Admin-key signup triggers and server verification functions. |
| [event-attendance.sql](supabase/event-attendance.sql) | Attendance fields, cancellation history, manual marking and reports. |
| [registration-confirmations.sql](supabase/registration-confirmations.sql) | Personal tickets, QR check-in, email jobs and SMTP handoff tracking. |

Later SQL files replace some earlier function definitions. The current behavior
depends on the complete applicable migrations, not just the original schema file.
Do not treat historical SQL files as unused application code or rerun initial
table-creation scripts on an existing project.

## 12. Security and shared interface behavior

- Row Level Security (RLS) limits direct reads, including an attendee's own bookings.
  Browser roles do not get unrestricted table-write access.
- Protected SQL functions (RPCs) enforce identity, role, ownership, active access,
  capacity and timing rules on the server. UI hiding is not the access-control boundary.
- Privileged SECURITY DEFINER functions use an empty search_path and explicitly
  qualified table names. Internal and service-only functions have restricted grants.
- The event row is locked for booking, cancellation, event edits and QR check-in
  so conflicting operations share a consistent locking point.
- Private admin and Gmail credentials are stored in Supabase Edge Function Secrets.
  Both Edge Functions have gateway JWT verification disabled in config.toml but
  perform their own applicable key, JWT or webhook-secret checks in their handlers.
- [ModalDialog](src/components/ModalDialog.jsx) uses native dialog elements,
  React portals, focus handling, Escape/cancel handling and busy-state controls.
  [scroll-lock.js](src/lib/scroll-lock.js) coordinates page scrolling across nested dialogs.
- [SeminarDialog](src/components/SeminarDialog.jsx) reuses the shared dialog behavior.
  Form validation combines input constraints and JavaScript checks with database enforcement.

## 13. Configuration ownership

This table explains where values are used, not their private contents. Private
values belong in server-side secrets rather than frontend files or this document.

| Setting | Location | Feature |
| --- | --- | --- |
| VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY | Frontend build environment | Public Supabase connection settings; access is still governed by authentication and database policies. |
| VITE_CONTACT_EMAIL | Frontend build environment | Optional public contact mailto address. |
| ADMIN_SIGNUP_KEY and ADMIN_SIGNUP_ORIGIN | Edge Function Secrets | Private-key admin registration and allowed frontend origin. |
| GMAIL_USER and GMAIL_APP_PASSWORD | Edge Function Secrets | Gmail sender login; the App Password is separate from the account's normal password. |
| APP_ORIGIN | Edge Function Secrets | Confirmation request origin and email links back to the app. |
| REGISTRATION_WEBHOOK_SECRET | Edge Function Secrets and database webhook header | Authorizes background registration-email requests. |
| SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY | Hosted function environment | Privileged server-side Supabase client; never browser configuration. |

See [admin features](#10-admin-features) and
[Gmail confirmations](#8-gmail-registration-confirmations) for the associated flows.

## 14. Development checks and current limits

The available scripts are npm run dev, npm run build, npm run preview, and
npm run lint. No permanent automated test suite or npm test script is included.
Build/lint checks do not validate live Gmail credentials, inbox delivery, camera
hardware or whether a Supabase deployment has its latest SQL and secrets.

Events are free. Payments, certificates, event deletion, background event-status
cron jobs, automatic update/cancellation emails, realtime subscriptions and
identity verification from QR alone are outside the current implementation.

**Terms:** RPC means calling a database function; RLS means database row-access
policies; JWT is the authentication token checked by the server; SMTP is the mail
protocol used to submit the confirmation message to Gmail; TLS encrypts that connection.
