# MedScript UX improvement plan

## Context

The app looks fine but feels stuck: clicking a link leaves the old page frozen until the server finishes, saves give little feedback, and content appears abruptly. The goal is an app that responds to every click at once, loads faster, and helps staff work with fewer steps.

Work goes **stage by stage**. Each stage ends with checks, a short summary and a stop. The next stage starts only when Talha says so.

**First step after approval (Stage 0):** save this document as `docs/ux-plan.md`, with a status column that is updated as stages finish, and link it from the docs list in `CLAUDE.md`.

## Decisions

| Topic | Decision |
|---|---|
| Motion | Calm and quick, about 120–250 ms |
| Freshness | Always load fresh. Keep the Next.js client cache default (`staleTimes` untouched) |
| Extras | Unsaved-work protection, success toasts, Ctrl+K search, draft autosave |
| Further ideas | Friendlier lists, richer dashboards, faster prescribing, better on phones |
| Autosave | To the clinic database, one audit entry per editing session |
| Hosting | Add `vercel.json` with region `syd1` |
| Testing | Live database, **view only** for Claude (one approved check in Stage 5). From Stage 7, Talha builds and tests at the end |
| Libraries | No new packages. Tailwind + `tw-animate-css`, base-ui (has Toast), React `<ViewTransition>` |

## Audit findings

| # | Finding | Where | Stage |
|---|---|---|---|
| F1 | No `loading.js`, `Suspense` or skeleton, so navigation blocks on every query | all portals | 2 |
| F2 | Layouts wait on a database query, which `loading.js` can't cover | `app/{doctor,receptionist,patient}/layout.js` | 2 |
| F3 | Database is in Sydney; no Vercel region is set in the repo (Vercel's default is Washington, D.C.) | no `vercel.json` | 1 |
| F4 | Avoidable sequential queries: count then rows; user then doctor | `loadList` in `lib/lists.js`; `requireDoctor` in `lib/actions/prescriptions.js` | 1 |
| F5 | Clicked links show no pending state | sidebar, buttons, tabs, pagination | 2 |
| F6 | Delete dialog stays open with no progress, and a failure message renders behind it | `components/admin/{medicines,lab-tests}-table.js` | 3 |
| F7 | No success message after most saves | medicines, lab tests, appointments, doctors, patients | 3 |
| F8 | Pending buttons mostly change text only; PDF, print and sign-out show nothing | `SubmitButton` callers, `account-menu.js` | 3 |
| F9 | Status and active toggles only dim while saving | `appointment-actions.js`, `doctor-status-toggle.js` | 3 |
| F10 | Errors, form rows, filters and tabs appear or vanish abruptly | `form.jsx`, `prescription-form.js`, `data-list.jsx` | 4 |
| F11 | Reduced-motion setting is ignored | `app/globals.css` | 1 |
| F12 | Unsaved form work can be lost without warning | all forms | 5 |
| F13 | Prescription form page doesn't show the patient's allergies | `app/doctor/prescriptions/{new,[id]/edit}` | 6 |
| F14 | Delete dialog code is duplicated in two tables | same as F6 | 3 |

## Stages

| Stage | Outcome | Status |
|---|---|---|
| 0 | Plan saved in `docs/ux-plan.md` | Done |
| 1 | Faster server, motion foundations | Built and reviewed; awaiting Talha's build and checks |
| 2 | Instant navigation with skeletons | Built and reviewed; awaiting Talha's build and checks |
| 3 | Clear feedback for every action | Built and reviewed; awaiting Talha's build and checks |
| 4 | Transitions and microinteractions | Built and reviewed; awaiting Talha's build and checks |
| 5 | Unsaved-work protection and autosave | Built and reviewed; awaiting Talha's build and checks |
| 6 | Faster prescribing | Built and reviewed; awaiting Talha's build and checks |
| 7 | Friendlier lists | Built and reviewed; awaiting Talha's build and checks |
| 8 | Quick search (Ctrl+K) | Built and reviewed; awaiting Talha's build and checks |
| 9 | Richer dashboards | Built and reviewed; awaiting Talha's build and checks |
| 10 | Better on phones | Built and reviewed; awaiting Talha's build and checks |
| 11 | Final review and docs | Done, except the build and on-screen checks (Talha) |

### Stage 1: Speed and foundations

- Add `vercel.json` with `"regions": ["syd1"]`. Takes effect on the next deploy; confirm no dashboard or per-function setting overrides it.
- Record before/after page timings (local production build and Vercel) so gains are measured, not guessed.
- `loadList`: fetch `LIST_CAP + 1` rows in one query and count only when the cap is exceeded. Keep the "never silently truncated" rule.
- `requireDoctor`: run the role check and doctor lookup together, returning nothing unless the role check passes (same pattern as `lib/actions/lookup.js`).
- `app/globals.css`: tokens for duration (fast 120, base 180, slow 250 ms) and easing, a skeleton shimmer, and a reduced-motion rule that removes movement but keeps short fades and spinners.
- New primitives in `components/ui/`: `skeleton.jsx` and `spinner.jsx` (replaces the repeated `Loader2` markup).

**Done when:** lists return the same rows as before, and timings are recorded.

**Results (2026-12-22).** Database time only, median of 5 read-only runs from a local machine to the Sydney database, using simplified selects:

| List | Rows | Before | After |
|---|---|---|---|
| Patients | 19 | 1954 ms | 977 ms |
| Medicines | 20 | 1951 ms | 976 ms |
| Lab tests | 15 | 1951 ms | 977 ms |
| Doctors | 7 | 2436 ms | 1421 ms |
| Appointments | 1 | 2840 ms | 1826 ms |

- The same rows came back each time. No list is over 500 rows yet, so the large-list path was not exercised.
- Even one simple query takes about 1 second from here, and loading related records adds about 0.4 s. That is distance, not database work, so `syd1` should help the deployed site most.
- Still to do: full page timings on Vercel, before and after the `syd1` deploy.

### Stage 2: Instant navigation

- `components/ui/page-skeletons.jsx`: `ListPageSkeleton`, `DetailPageSkeleton`, `FormPageSkeleton`, `DashboardSkeleton`, `DocumentSkeleton`, built on `PageShell`/`FormPage` so nothing jumps when content arrives.
- Skeletons fade in after about 120 ms to avoid a flash on fast loads. They're `aria-hidden` with one screen-reader "Loading" status.
- One `loading.js` per page. A parent's `loading.js` also wraps child routes, so list and detail pages with children go in route groups, e.g. `app/doctor/patients/(list)/{page,loading}.js`. URLs don't change.
- Layouts: render the shell immediately after `auth()` and stream the user's name through `Suspense`. Keep role redirects first, and keep the "No doctor profile" message.
- Detail pages: show the patient's details first and stream the prescription history.
- `LinkPending` (`useLinkStatus`): a fixed-size delayed indicator in sidebar links, buttons that navigate, tabs and server pagination. The sidebar highlights the clicked item at once.
- Page transitions: wrap `PageShell`/`FormPage` in `<ViewTransition>` with a short fade and rise. The sidebar stays still and clicks pass through during the animation.
- **Check first:** the installed Next.js docs say `<ViewTransition>` works in the App Router with no config, but the separate `react` 19.2.8 package doesn't export it. Prove it in dev and a production build before using it widely; otherwise use a CSS entry animation.
- **Known trade-off:** once a skeleton has streamed, a missing record shows the not-found page with HTTP 200 instead of 404. Fine for private pages. (`/verify` got an outline in Stage 11.)

**Done when:** every portal link shows a response at once, with no layout jump and no wrong skeleton flashing.

**Results (2026-12-22).** Production build in headless Chrome, using a temporary preview (since deleted) with sample data and a 1–1.2 s fake delay:

- `<ViewTransition>` works in the production build, so the CSS fallback wasn't needed. With reduced motion, pages only fade.
- The clicked link reacted within about 20 ms and the skeleton appeared in 73–329 ms, on desktop and phone sizes.
- The title and first block didn't move between skeleton and content on the list, form, prescription and profile pages. No console errors.
- Not covered by the preview: dashboards, reports, audit logs, and real data in the portals. These need a signed-in, view-only check.
- Found for Stage 10: list filter dropdowns are 32 px tall on phones. `h-11` on `SelectTrigger` loses to its built-in `data-[size=default]:h-8`.

### Stage 3: Feedback for every action

- `components/ui/toast.jsx` on base-ui Toast, mounted in `components/providers.js`. Success only, polite announcement, dismissible, pauses on hover. **Errors always stay inline.**
- Toasts for add, edit, delete, reschedule, status change, doctor activation, patient registration, draft saved, prescription finalised and report ready.
- One shared `ConfirmDeleteDialog` replaces both copies: spinner while deleting, closes on success, error inside the dialog.
- `SubmitButton` and `Button` get a built-in spinner that keeps the button width; prescription save and finalise use it too.
- Row-level progress on the appointment status and doctor switch, keeping the existing rollback on failure.
- Sign-out and PDF download show progress. PDFs keep opening in a new tab.

**Done when:** no action leaves the user wondering whether it worked.

**Results (2026-12-22).** Tested in headless Chrome (desktop and phone, light, dark and reduced motion) with the real medicines table, appointment controls and doctor switch, but with fake actions instead of the database. The preview has since been deleted.

- Buttons keep their width and focus while loading, and a double click sends one request.
- Dialogs can't be closed while saving or deleting. Server errors and lost connections show inside them.
- The status and doctor controls show progress; the status control was also checked rolling back after a server error and a lost connection.
- Toasts survive page changes, expire, and don't cover the sticky Save buttons.
- The second page load after each save (`router.refresh()` after an action that already revalidates) is gone from the medicines, lab tests, appointments, doctor switch and report screens.
- Changed from the plan: no toast for patient registration or password reset, since both already show the temporary password. On phones, toasts sit below the header so the menu button stays reachable.
- Not covered: the prescription form's own buttons, login, change and reset password, and real saves. These need the signed-in checks.

### Stage 4: Transitions and microinteractions

- Consistent enter/exit timing for dialogs, sheets, menus, selects and popovers.
- Sliding highlight on the login and appointment tabs; slide between the sidebar's active items.
- Field errors and banners expand smoothly; new medicine and lab-test rows fade in and removed rows collapse.
- Animated tick on copy, password requirements, finalise success and the verify page.
- Button press, card hover, icon nudge and badge colour change. Theme changes crossfade.
- Lists fade when a filter or page changes. **No per-row stagger, and no animation while typing in search.**
- Animate only opacity and transform where possible; print output stays unaffected.

**Done when:** motion feels quick, never delays input, and is calm with reduced motion on.

**Results (2026-12-22).** Tested in headless Chrome (desktop in light mode, phone in dark mode with reduced motion), using the real components with fake actions. The preview has since been deleted.

- Prescription form: a removed medicine or lab test is missing from the saved data even when saving mid-animation, and the other rows keep their values. Focus moves to the Add button.
- Menus and selects take 120 ms, dialogs 180/120 ms, and the phone menu 250/180 ms. Selects didn't animate at all before (a shadcn default switched it off).
- Highlights move on click, before the page arrives, and end on the right item after a change of mind.
- Typing in search starts no animation. Filtering fades the rows without rebuilding them.
- With reduced motion, errors and rows snap to their size and only fades remain.
- The Stage 3 checks were rerun and pass.
- Changed from the plan: no new button press, card hover or icon nudge effects. Buttons already press and rows already highlight.
- Not covered: the verify page's tick on a real prescription, the copy buttons, the password screens, and real data in the portals. Safari and Firefox weren't tested.

### Stage 5: Protecting work

**Unsaved-work guard**
- `Form` tracks whether anything changed. A guard warns on in-app links (`onNavigate`), Cancel buttons, quick search and tab close.
- Limit: Next.js has no reliable way to block the browser Back button. Autosave covers this for prescriptions; other forms can't be fully protected.

**Draft autosave**
- Route `PUT /api/prescriptions/[id]/draft` (changed from a server action: actions run one at a time, so a slow autosave could hold up Save or Finalise). It shares `readPrescription` and `writeChildren` through `lib/prescriptions.js`, can only write drafts and never finalises.
- Runs about 3 seconds after typing stops (at most 15 seconds after the first change), only after a real edit, one save at a time, and when the tab is hidden or closed. Finalise and Save draft wait for a save in progress.
- The browser picks the draft's id, so retries can't create duplicates. The first save switches the URL to the edit page without reloading.
- Each save names the version it started from (a hash of the content). If the draft changed, was finalised or was discarded elsewhere, autosave stops and says so.
- Status beside the buttons: "Saving…", "Saved 2:31 pm", "Not saved: fix 1 field", "Saved 2:31 pm, except 1 unfinished row", "Offline. Will retry". Save draft now asks for the missing medicine or test instead of dropping the row.
- **Discard draft** (added): on the form and in the Drafts list. Own drafts only, permanent, audited.
- Audit: one entry per editing session (none if the same doctor's draft entry is under 30 minutes old), decided on the server.
- No schema change.

**Done when:** closing the tab mid-prescription loses at most a few seconds of saved-able work, and no duplicate drafts appear.

**Results (2026-12-22).** Tested in headless Chrome (desktop and phone sizes) on a temporary local PostgreSQL database with the real migrations and made-up records, using the real sign-in, actions and route.

- Route: 32 checks pass, including six simultaneous first saves (one draft), lost replies, other roles and doctors, other sites, and a late save on a finalised prescription.
- Autosave: typing isn't interrupted and the caret stays put when the address changes. Lost replies, offline, signed out, two tabs, closing the tab and finalising mid-save all keep the right content, with one draft each.
- Leave warnings: links, Cancel, Change password, Sign out and refresh ask only when something would be lost. Undoing a change counts as nothing to lose.
- Back can show an older copy of the form after autosaving, so the page reloads itself in that case.
- Changed from the plan: on phones, Save draft and Finalise sit side by side with the status above them.
- Limits: browser Back never asks, and iPhones may skip the question when closing a tab. Not tested in Safari or Firefox.
- Live check (2026-12-22, Chrome on desktop, local server with the Sydney database): autosave, address change, second edit, reload, Drafts and discard all work. Each save took 6 to 7.5 seconds from the local machine; not yet measured on Vercel. The made-up patient PT-0020 stays in the database, since patients can't be deleted.

### Stage 6: Faster prescribing

- **Allergy notice** at the top of the form and in the finalise check (F13). Amber for a recorded allergy; plain text for "None known" and for nothing recorded. The patient page and prescription view use the same rule (`lib/allergies.js`). It isn't a safety check: medicines aren't compared with allergies.
- Sticky button bar with the save status on all screen sizes; focused fields stay clear of it.
- **Repeat last prescription:** adds the medicines of this doctor's latest finalised prescription for the patient as editable rows. Never replaces rows, skips exact copies, never finalises.
- **Duplicate** a medicine row, medicine included (Talha's decision), with the cursor in the copy's dosage. A medicine listed more than once is noted on the row and in the finalise check.
- **Ctrl+S** saves the draft and stays on the page.
- The finalise dialog lists the patient, allergies, every medicine with its dose, and the lab tests.
- **Quicker autosave:** half the trips to the database.

**Results (2026-12-22).** Tested like Stage 5: headless Chrome on desktop and phone sizes, a temporary local database with made-up records, real sign-in and actions.

- 47 new browser checks pass on both sizes (light, and dark on phone), and all Stage 5 suites were rerun on the changed form.
- Autosave of a text edit: from 32-33 trips to the database to 16. With an added 240 ms per trip, imitating the distance to Sydney, from about 7.9 s to 3.9 s. Not yet measured on the live database.
- Changed from the plan: the row lock stays a separate query from the read, because one statement doing both can return outdated medicine rows after waiting for another save.
- Also fixed: an empty suggestion box under a field when nothing matches.
- Not tested in Safari or Firefox, or on the live database.

### Stage 7: Friendlier lists

- **Clickable rows and cards:** a click does what the row's main link or button does. Buttons, menus, switches and text selection are ignored. Ctrl+click and middle-click open a new tab. Reports, the audit log and other doctors' prescriptions aren't clickable.
- **Sorting:** click a heading for up, down, then the usual order; "Sort by" menu on phones. Kept in the URL (`?sort=name-of-column`, `-` for descending). Lists over 500 rows sort on the database by an allowed set of columns. Phone, CNIC and strength aren't sortable, and neither is diagnosis in a doctor's view of a history over 500 rows (it would hint at other doctors' hidden diagnoses).
- **Highlighted matches** with the search's own rules, also in the audit log.
- **Headings stay visible** on tablets and desktops, unless the table is too wide and scrolls sideways.
- **Compact rows**, remembered per device.

**Results (2026-12-23).** At Talha's request there was no build and no browser test: only lint, and checks of the plain sorting and matching functions on made-up values, which pass. Nothing on screen has been checked, and the database sorts (lists over 500 rows) have never run.

### Stage 8: Quick search (Ctrl+K)

- `components/portal/command-palette.jsx`: Ctrl+K / ⌘K, a Search button in the sidebar and one in the phone header. Staff only.
- Finds the role's pages and actions at once, and people from the database: patients for doctors and reception, doctors for admins.
- Enter opens a patient; Ctrl+Enter or the row's button starts a prescription or a booking (Talha's decision).
- The last 5 patients opened from quick search show before typing, in that tab only and until sign-out (Talha's decision).
- `POST /api/search`, not GET as first planned, so names, phones and CNICs stay out of server logs.
- Big lists (over 500 rows) now match every word in any order, like small lists.

**Results (2026-12-23).** Lint passes, and so do checks of the word matching and recent-patient functions on made-up values. No build, no browser test, and the search has not run against a real database.

### Stage 9: Richer dashboards

- **Doctor:** today as a timeline with a "Now" line and the next patient highlighted. A patient counts as seen once the doctor finalises a prescription for them today; the appointment's status isn't changed (Talha's decision). A draft started today offers "Continue draft".
- **Admin:** new patients, finalised prescriptions and appointments (not cancelled) with seven daily bars and the week before in words. "Awaiting confirmation" replaces "Pending appointments" and counts upcoming ones only.
- **Reception:** today's figures and the next appointment above the list, with a link to past appointments still open.
- Quick actions per role. Panels load and fail on their own.
- Doctor and reception views refresh every 2 minutes and on returning to the tab (Talha's decision).

**Results (2026-12-23).** Lint passes, and so do checks of the day counting and next-patient functions on made-up values. No build, no browser test, and the new queries have not run against a real database.

### Stage 10: Better on phones

- **Bottom bar for staff** (admin: four pages plus "More"). Hidden on form pages, where the save bar sits. The account button replaces the menu button in the phone header (Talha's decision), so the side menu is gone.
- **Dialogs open as bottom sheets** under 640 px and stay above the keyboard. Quick search stays at the top.
- **Offline message** on every page, and "Back online" for 3 seconds.
- **Touch targets of at least 44 px** under 768 px, set in the shared controls. Also fixes dropdowns that ignored the height given to them (found in Stage 2).
- **Screen edges:** bars and sheets stay clear of the home indicator and camera cut-out.
- Not included: installing the app, working offline, a bottom bar for patients, swipe gestures.

**Results (2026-12-23).** Lint passes. The stylesheet was compiled on its own to check that the phone rules win over the general ones. No build and no browser or phone test.

### Stage 11: Final review

- Three separate reviewers read all stages: saving and patient data, screens and navigation, phones and accessibility. Every finding was checked in the code before anything was changed.
- One merged test list replaces the checklists of each stage: `docs/ux-test-checklist.md`.

**Results (2026-12-23).** No missing imports and no route to another doctor's draft or a change to a finalised prescription were found. What was fixed is in `docs/known-issues.md` under "UX stage 11". Two decisions by Talha: an out-of-date tab can't finalise and must press Save draft twice, and nothing is saved when a different doctor is signed in.

- Lint passes. The draft saver was run against a fake server (lost replies, leaving mid-save, a link clicked during Finalise, real conflicts) and passes.
- Correction: `/verify` never returned a 404 for unknown codes, so it now has a neutral "Checking…" outline.
- **Still open:** the build, everything on screen, the new queries and transactions on a real database, and timings on Vercel.

## Verification for each stage

**Changed on 2026-12-22:** Talha builds and tests at the end, with `docs/ux-test-checklist.md`. Stages 7 to 11 were only linted, with small scripts for plain functions. The steps below were followed up to Stage 6.

1. `npm run lint` and `npm run build`.
2. Run the production build locally as well as `npm run dev`. Dev doesn't prefetch links and compiles on demand, so it always feels slower.
3. View-only check in the browser on a slow-network setting. Talha signs in; signing in writes one normal audit entry.
4. Saving, deleting, finalising and autosave are **not** run by Claude on live data. Pending, success and error states are checked on a temporary local page with fake actions, which is removed before the stage ends.
5. Talha gets a short click-through checklist for the parts that write data, and the stage isn't marked done until those pass. Use a test patient: **finalised prescriptions can't be edited afterwards**.
6. From Stage 5, Claude doesn't type in the prescription form on live data, because typing triggers autosave.

Stages 5 and 6 carry the most risk, since they change how prescriptions are written. A separate test database is recommended before starting them.

## Rules for all stages

- Read the matching guide in `node_modules/next/dist/docs/` before writing Next.js code.
- Follow `CLAUDE.md`: npm only, base-ui `render` prop, `safely()`, `requireRole`, lean selects.
- No database schema changes are planned. No commits or deploys unless asked.

## Sources

- [NN/g: Skeleton screens](https://www.nngroup.com/articles/skeleton-screens/) and [response time limits](https://www.nngroup.com/articles/response-times-3-important-limits/)
- [Next.js: Linking and navigating](https://nextjs.org/docs/app/getting-started/linking-and-navigating) and [view transitions](https://nextjs.org/docs/app/guides/view-transitions)
- [Vercel: Configuring function regions](https://vercel.com/docs/functions/configuring-functions/region)
- [ICDS: Toast guidance](https://design.sis.gov.uk/components/toast) and [Primer: Accessible notifications](https://primer.style/accessibility/toasts/)
- [AAFP: Reducing EHR usability burden](https://www.aafp.org/practice-operations/administrative-simplification/ehr-usability/techniques-ehr-usability-burden)
- [Smashing Magazine: Accessible UI animations](https://smashingmagazine.com/2023/11/creating-accessible-ui-animations)
