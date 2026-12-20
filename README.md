# MSG Attendance: web app

Next.js 15 (App Router) + Supabase + Tailwind 4. Frontend for the MSG_Attendance database (project `curgjmihqtgshbzuombn`).

## Run
```
npm install
cp .env.example .env.local   # anon key + SERVICE_ROLE key (server only)
npm run dev
```
`SUPABASE_SERVICE_ROLE_KEY` is read only in server actions for the Users & roles page (invite links, disable accounts). Never prefix it with NEXT_PUBLIC_.

## Users and roles
Needs `SUPABASE_SERVICE_ROLE_KEY` (Supabase > Project Settings > API Keys > service_role). Without it the /users page shows setup steps and cannot create accounts.

On /users the System Admin adds an HR, Supervisor or Gatekeeper (gate) account in one of two ways:
- **Temporary password** (default): full name, job title, email, role and a temporary password (Generate button). The account exists immediately. On first sign-in the person is sent to /setup-account to choose their own password and confirm their profile.
- **One-time link**: email and role; the admin sends the link (expires after about an hour).

The admin can change roles, disable or enable accounts, issue new setup or password-reset links, and assign teams to supervisors (a supervisor sees nothing until a team is assigned). The gate does not need a real mailbox: any unique email works because no email is sent, for example gate1@yourcompany.com.
Name and job title live in auth user metadata; roles live in `user_roles`.

## Overtime
Paid overtime = overtime hours x rate (1.5 normal days, 2 Fridays), from `overtime_rate_multiplier`.

## HR card lookup
The header search box and a catch-all keyboard-scanner listener open /employees/CODE.

## Pages and roles
| Route | system_admin | hr_admin | supervisor | gatekeeper |
|---|---|---|---|---|
| /dashboard | yes | yes | yes (no gate data) | yes |
| /scan | yes (Auto IN/OUT) | no | no | yes (Auto IN/OUT) |
| /attendance | yes + corrections | yes + corrections | own teams, read only | no |
| /employees, /employees/CODE | manage + profile | manage + profile | own teams, profile without gate records | no |
| /leave | annual + sick leave, review | annual + sick leave, review | request annual leave | no |
| /corrections | review + apply | review + apply | request | no |
| /reports, /reports/overtime | yes | yes | own teams | no |
| /users | yes | no | no | no |
| /system | yes | no | no | no |

The UI hides what a role cannot use; RLS and the `app.*` functions enforce it.

## Database access
Writes go through `public.gate_scan`, `public.hr_correct_attendance` and `public.hr_review_holiday_request` (thin SECURITY INVOKER wrappers over `app.*`). Direct table writes: employees, team_members, employee_leaves (sick), holiday_requests (insert).

## Scan station
<<<<<<< HEAD
The app sends only the card code. The database decides IN or OUT (`app.record_gate_scan` via `public.gate_scan_auto`): previous scan IN -> OUT, otherwise IN. Every scan is saved to IndexedDB first, then sent in order (FIFO) with a `client_id`. Offline scans keep their original timestamp. The database rejects scans older than 7 days or more than 5 minutes in the future. Works with USB/keyboard-wedge scanners and the device camera (button "Scan QR with camera": uses the browser's built-in detector or the `jsqr` library; needs HTTPS or localhost and camera permission). A card is read once and must leave the camera view before it can be read again.
=======
The app sends only the card code. The database decides IN or OUT (`app.record_gate_scan` via `public.gate_scan_auto`): previous scan IN -> OUT, otherwise IN. Every scan is saved to IndexedDB first, then sent in order (FIFO) with a `client_id`. Offline scans keep their original timestamp. The database rejects scans older than 7 days or more than 5 minutes in the future. Works with USB/keyboard-wedge scanners.
>>>>>>> d328ae022601ce40b31a090d1ad3ceff9f517666

### Night shifts, double shifts and forgotten sign-outs
A scan belongs to the work date of the IN that opened its session (database function `app.scan_work_dates`). A session lasts up to 30 hours (`app.max_session_length()`), so a 19:00 night shift that ends at 07:00, or a double shift that ends the next morning, is one attendance row on the day it started. A step-out and return within 2 hours stays in the same session.

At the gate, for employees whose last record is an IN:
- up to 14 hours ago: automatic OUT;
- 14 to 30 hours ago: the screen asks "OUT (long or double shift)" or "IN (forgot to sign out)". Choosing IN flags the old day incomplete for HR;
- over 30 hours ago: automatic new IN; the old day shows incomplete.

An IN older than 30 hours with no OUT appears under "No sign-out recorded". The System Admin closes it on /scan by entering the date and time the person left.

## Cancel leave
/leave > Recorded leave > Cancel (HR / System Admin, reason required) calls `public.hr_cancel_leave`: removes the leave and the daily rows it generated, never a day with scans or HR corrections.

## Not yet built
Camera scanning, overnight-shift handling, annual leave balances, PWA install, Arabic UI.

## Supervisor correction requests
A supervisor asks HR to fix a sign-in or sign-out (/corrections, or "Request correction" on an attendance row): employee in their team, shift date, correct date and time, reason. HR approves or rejects. Approval calls the existing audited `public.hr_correct_attendance`; the request itself is stored in `attendance_correction_requests`. For a night shift the shift date is the day it started and the sign-out time is on the next calendar day.
<<<<<<< HEAD

## Charts
Dependency-free SVG charts in `components/charts.tsx` (StackedBars, HBars, Donut). Dashboard: attendance by status for the last 7 days, today's status donut, paid overtime top employees. Reports: attendance by day and working hours by employee. Overtime report: paid overtime per employee and overtime per day. Employee profile: regular and overtime hours per day against the 8 h standard. Hover a bar for exact numbers.
=======
>>>>>>> d328ae022601ce40b31a090d1ad3ceff9f517666
