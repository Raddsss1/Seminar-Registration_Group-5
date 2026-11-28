# Event-O Seminar Registration

Event-O is a seminar registration and attendance app with separate attendee,
organizer, and admin dashboards. It uses React, Vite, Tailwind CSS, and Supabase.

New attendee, organizer, and admin accounts must use an address ending in
**@gmail.com**. Signup forms and server-side validation enforce the restriction.

## Public website

- Browse upcoming free events and view descriptions, schedules, venues, organizers,
  capacity, and available seats.
- Search by event title, description, location, and organizer; filter by category.
- Access FAQs, contact information, registration, and login.
- Reset a forgotten password by email from attendee, organizer, or admin login.
- Use responsive pages and keyboard-accessible navigation and dialogs.
- The homepage is for signed-out visitors. Signed-in users open their own dashboard.

## Attendee dashboard

- Browse available events and reserve a seat with an attendee account.
- View upcoming and past bookings in **My registrations**.
- Cancel a booking before the event starts, releasing its seat for another attendee.
- Join via a public event QR using a camera, uploaded image, or pasted event link/ID.
  The attendee reviews the event and confirms the booking; scanning alone does not book.
- View and download a personal attendance QR for each active booking.
- Request the booking confirmation email from **Attendance QR / confirmation**.
- Manage first and last names, employment status, sign-in email, and password in
  **My account**. Password changes require the current password; email changes use
  Supabase confirmation settings.

Capacity limits, duplicate-booking checks, and registration deadlines are enforced
in the database. New registrations and cancellations close when an event starts.

## Organizer dashboard

- **My events:** view and search owned events with registration counts and filters
  for Upcoming, In progress, Done, and Cancelled.
- **Create event:** publish free events with category, venue/platform, capacity,
  description, and a schedule entered in Philippine time (UTC+8).
- **Manage events:** edit or cancel upcoming published events. Capacity cannot be
  reduced below active registrations. Event cancellation closes bookings and
  retains existing registrations; cancelled events cannot be reopened in this version.
- **Registered attendees:** view names, emails, employment status, registration dates,
  attendance status, and cancellation history for an owned event.
- **Attendance check-in:** scan attendees' personal QR codes before or during the
  event, using a camera, uploaded QR image, or pasted ticket code.
- **Manual attendance:** mark attendance after the event starts and correct records
  during or after the event.
- **Event QR codes:** generate and download public registration QR images to share
  on invitations or event posters.
- **My account:** manage organization and representative details, sign-in email,
  and password.

Only the active organizer who owns an event can access its attendee report or
record attendance. Another organizer cannot manage that event or see its roster.

## Admin dashboard

- **Database:** view registered attendees and event organizers, search by name,
  email, or organization, and filter by account type or active/suspended access.
- **List of events:** review events across organizers, including event details,
  schedules, venues, organizer information, capacity, and registration counts.
- **Manage accounts:** edit attendee and organizer profile details, suspend app
  access, and restore access. Suspension retains accounts, events, and bookings.

**Number of admins:** multiple admin accounts are supported, with no fixed maximum.
Each new admin signs up with an unused email and the valid private admin key.
The key is checked on the server and is required only for signup, not later logins.
Admin signup requires first and last names, an unused email, a password of at least
12 characters, password confirmation, and the admin key. Ordinary registration
cannot create admin accounts. The dashboard does not change account roles.

**Admin access:** requires a valid Supabase login, a matching profile with the
admin role and active access, and **Admin** selected at login. Choosing Admin alone
does not grant permissions. Database operations independently verify admin access.
Admins automatically open their own dashboard after login.

## Event completion and attendance reports

- Event labels automatically change from **Upcoming** to **In progress** to
  **Done** using the start and end times. Cancelled events stay **Cancelled**.
- Organizers see totals and filtered lists for Registered, Attended, Cancelled,
  and **Didn't come** (no-show), plus unmarked or Not recorded attendance.
- Registered counts active bookings, including attendees and no-shows; cancelled
  bookings are counted separately and do not occupy seats.
- A no-show is an active registration with no attendance recorded after the event
  ends. Cancelled events do not generate no-shows.
- Cancellation history includes dates and previous cancellations even when a
  person later rebooks. The current Cancelled count excludes people who rebooked.
- Events that ended before tracking was enabled show **Not recorded** until
  reviewed, rather than guessing attendance. Previously deleted cancellations
  cannot be recovered.

Event labels and open attendance reports refresh every 30 seconds. Attendance
mutations also refresh the report; other lists have refresh controls. This is not
live synchronization between all devices.

## Personal QR tickets and Gmail confirmation emails

- When Gmail delivery is configured, a successful booking requests a confirmation
  email with event details, Philippine-time dates, and a personal QR image.
- Existing bookings can request their first confirmation from My registrations.
- The QR remains available in the app even when email delivery fails. A failed
  email never reverses a successful booking.
- Public event QR codes open registration. Personal attendance QR codes identify
  a specific booking and are used only for organizer check-in.
- Early QR check-in opens before the event starts and closes at its end. Manual
  attendance corrections remain available afterward.
- A successful scan immediately records attendance. Repeat scans preserve the
  original check-in time and do not count the attendee twice.
- Cancelled bookings invalidate their old tickets; rebooking creates a new ticket.
  The server rejects unrelated tickets, another event's tickets, suspended
  accounts, and cancelled or finished events.
- Gmail SMTP sends as **Event-O <your Gmail address>** using a Google App Password.
  A purchased sending domain is not required. Credentials stay in server secrets.
- Email jobs and processing locks prevent normal duplicate sends. Uncertain SMTP
  results require review before retrying. Gmail sending limits and security checks apply.

The organizer should compare the attendee's name with the person presenting the
QR: a static code can be forwarded and is not identity verification. Camera
scanning needs HTTPS or localhost and permission. Use the hosted HTTPS app on
phones; another device cannot open your computer's localhost URL.

## Excel exports

- **Export attendees (Excel):** download a real .xlsx workbook containing the people
  shown by the current search and attendance filter. Clear filters to export everyone.
- Includes event details, attendee names, emails, employment and attendance status,
  and registration, attendance-marking, and cancellation dates in Philippine time.
- **Export cancellation history (Excel):** download the complete cancellation
  history, including people who booked again.
- Workbooks have formatted headers, column filters, readable widths, real Excel
  date cells, and a frozen header row. User-entered values are stored as text.

## Current scope

All events are free and published immediately. Payments, attendance certificates,
event deletion, and automatic event-update/cancellation emails are not included.
Event editing closes at the start time; completed events retain their records.
Gmail acceptance does not guarantee inbox delivery. App suspension controls access
within Event-O; it does not delete the Supabase login account.

## Project documentation

- [Feature-by-feature technology and implementation guide](PROJECT_DOCUMENTATION.md)
- [Admin signup and access implementation](PROJECT_DOCUMENTATION.md#10-admin-features)
- [Gmail confirmation and personal ticket flow](PROJECT_DOCUMENTATION.md#8-gmail-registration-confirmations)

The technical guide explains the tools, code, database, and configuration used by each feature.
