# UX test checklist

One list for all stages of `docs/ux-plan.md`. Work from top to bottom. If something fails, note the step number, the role, the device and what you saw.

**Before you start**

- The app is connected to the **live clinic database**. Steps marked ✍️ write to it.
- Use a made-up test patient for every ✍️ step, for example PT-0020 ("Test Patient").
- **Typing in the prescription form saves a draft by itself.**
- **A finalised prescription can't be edited or deleted.** Do those steps once, on the test patient.
- To avoid all of this, use a separate test database.

## 1. Build

- [ ] 1.1 `npm run lint` passes
- [ ] 1.2 `npm run build` finishes without errors
- [ ] 1.3 `npm run start` opens the sign-in page, with no errors in the browser console

Use this build for the rest, not `npm run dev`, which is always slower.

## 2. Every role

- [ ] 2.1 Click each page in the sidebar: the link reacts at once, a grey outline shows, then the page, without a jump
- [ ] 2.2 Switch between light and dark in the account menu
- [ ] 2.3 Sign in with a wrong password: the error shows on the form
- [ ] 2.4 Ctrl+K opens quick search, and Esc closes it (staff only)
- [ ] 2.5 Sign out. Sign in again: quick search no longer lists the patients opened before
- [ ] 2.6 ✍️ Change a test account's password: the ticks appear as each rule is met
- [ ] 2.7 Sign-in, Staff: after `name@gmail.com` or `name@clinic.pk` no more characters go in, and a note says why. Backspace still works
- [ ] 2.8 Sign-in, Patient: a 12th digit doesn't go in. Pasting `+92 300 1234567` shows `0300-1234567`
- [ ] 2.9 Sign in with a login saved in the browser, on both tabs

## 3. Doctor

Dashboard
- [ ] 3.1 Today's appointments, the "Now" line and the next patient are right
- [ ] 3.2 "Continue draft" shows for a patient with a draft started today

Lists
- [ ] 3.3 Patients: search by name, phone and code. Matches are marked
- [ ] 3.4 Click a heading: up, down, then the usual order. Reload: the order stays
- [ ] 3.5 Click anywhere on a row to open it. Ctrl+click opens a new tab. Browser Back returns to the same search and order
- [ ] 3.6 Turn on compact rows and reload: they stay compact

Prescription, on the test patient
- [ ] 3.7 The allergy notice at the top matches the patient's record
- [ ] 3.8 ✍️ Type a diagnosis and wait: "Saving…", then "Saved" with the time. Reload: the text is still there
- [ ] 3.9 ✍️ Add, duplicate and remove medicines. Reload: the rows are right
- [ ] 3.10 ✍️ "Repeat last prescription" adds the earlier medicines and replaces nothing
- [ ] 3.11 ✍️ Ctrl+S saves and stays on the page
- [ ] 3.12 ✍️ Open the same draft in two tabs. Edit it in the first and wait for "Saved". In the second, without typing, click Finalise and confirm: it's refused, with a link to the latest version. Save draft there is refused once too
- [ ] 3.12b ✍️ Open a new prescription, then sign in as another test doctor in a second tab. Save draft in the first tab is refused
- [ ] 3.13 ✍️ Go offline, type, go online: the draft saves by itself
- [ ] 3.13b ✍️ With three medicines, tap "Add medicine": the new row comes into view
- [ ] 3.14 ✍️ Discard a draft: it disappears from Drafts
- [ ] 3.15 ✍️ Finalise: the summary lists the patient, allergies, medicines and tests. Afterwards the prescription can't be edited
- [ ] 3.16 The appointment for that patient today now counts as seen
- [ ] 3.17 Open the PDF and print the page: no sidebar or buttons on paper

Quick search
- [ ] 3.18 Enter opens a patient, and Ctrl+Enter starts a prescription **for the highlighted patient**

## 4. Reception

- [ ] 4.1 Today's figures and the next appointment are right
- [ ] 4.2 Use a filter once, then leave the page open for over 2 minutes while an appointment changes elsewhere: it updates by itself
- [ ] 4.3 ✍️ Start a patient with an existing phone number: the form shows who it belongs to
- [ ] 4.4 ✍️ Fill in part of a new patient and click another page: it asks before leaving
- [ ] 4.5 ✍️ Book an appointment, change its status, then reschedule it: a message confirms each
- [ ] 4.6 Quick search: Ctrl+Enter starts a booking for the highlighted patient

## 5. Admin

- [ ] 5.1 The dashboard figures look right, and the seven bars match them
- [ ] 5.2 ✍️ Add, edit and delete a test medicine and a test lab test: a message confirms each
- [ ] 5.3 ✍️ Switch a test doctor off and on
- [ ] 5.4 ✍️ Create a report and download it as PDF and CSV
- [ ] 5.5 Audit log: filters, search and paging work, and "Clear all" clears everything

## 6. Patient, and the public page

- [ ] 6.1 A patient sees only their own finalised prescriptions, and the PDF opens
- [ ] 6.2 Scan the QR code of a prescription: the verification page shows it as genuine
- [ ] 6.3 Change a letter in that address: the page says it can't be verified

## 7. Phone (iPhone and Android if possible)

- [ ] 7.1 The bottom bar works in each role. Admin: "More" opens Lab tests and Audit logs
- [ ] 7.2 Open a form: the bottom bar is gone, and the save bar is fully visible
- [ ] 7.3 Scroll a long list to the end: the last row isn't covered
- [ ] 7.4 Open "Add medicine" and type in each field: the field stays above the keyboard
- [ ] 7.5 The finalise summary scrolls, and its buttons stay reachable (cancel instead of finalising)
- [ ] 7.6 Airplane mode on: the offline message. Off: "Back online"
- [ ] 7.7 Turn the phone sideways: nothing hides behind the camera cut-out, and "Sign out" in the account menu can be reached
- [ ] 7.8 Tapping a field doesn't zoom the page

## 8. Accessibility

- [ ] 8.1 Without a mouse, sign in, find a patient, sort a list, and open and close a dialog. The focused item is always visible. On "Leave without saving?", Enter keeps you on the page
- [ ] 8.2 Turn on "reduce motion" in the system settings: things fade but don't move
- [ ] 8.3 Repeat 3.1, 3.3 and 4.1 in dark mode: everything is readable

## 9. Other browsers and speed

- [ ] 9.1 Repeat 2.1, 3.8 and 4.5 in Safari and Firefox
- [ ] 9.2 After deploying, check on Vercel that functions run in `syd1`
- [ ] 9.3 On the deployed site, note the time from click to content for Patients, Medicines and the doctor dashboard. From a local computer the database alone took 977 ms (patients) and 976 ms (medicines) in Stage 1, so the deployed site should be faster
- [ ] 9.4 On the deployed site, note how long a draft takes to save. It took 6 to 7.5 seconds from a local computer before Stage 6 halved the database trips
