@AGENTS.md

# Project: MedScript

A multi-role clinic e-prescription app (admin, doctor, receptionist, patient). Built on Next.js 16 App Router (plain JS), NextAuth v5 (credentials, JWT), Prisma 6 on Supabase Postgres, Tailwind 4 and shadcn base-nova (@base-ui/react). PDFs (prescriptions, reports) are rendered in-process with `@react-pdf/renderer`; layouts live in `lib/pdf/`.

Docs (read the relevant one before working in an area):
- `docs/architecture.md`: layout, request flow, server-action pattern, PDF/report pipelines
- `docs/database.md`: schema, domain rules, migrations, Supabase notes
- `docs/auth-and-roles.md`: auth, route protection, permission matrix
- `docs/features.md`: route map and workflows
- `docs/known-issues.md`: audit findings. Update it when you fix or find something
- `docs/ux-plan.md`: staged UX improvement plan and its status
- `docs/ux-test-checklist.md`: what still has to be built and tested by hand

## Commands

- Use **npm**, not pnpm (`packageManager` pins it). Swapping managers rewrites `node_modules` under a running dev server and causes an endless reload loop
- `npm run dev`, `npm run lint`, `npm run build`
- `npx prisma generate` (also runs on postinstall)
- `npx prisma db seed`: **wipes every table**. It refuses unless `ALLOW_SEED_WIPE=true`. Never set that against the live database (`.env` currently points at the live one)
- `node --env-file=.env scripts/secure-demo-accounts.js [--apply]`: rotates or deactivates seeded accounts with public passwords
- No test suite exists.

## Conventions

- Reads: query Prisma directly in async server pages. Writes: `"use server"` actions in `lib/actions/<domain>.js`. Each action starts with `requireRole(...)` from `lib/auth-guards.js` (never hand-roll a guard), then validation returning `{ error }`, then the write (a `$transaction` when touching multiple rows), then **an `auditLog.create`**, then `revalidatePath`, and returns `{ success, ... }`.
- Doctor pages get the doctor via `getCurrentDoctor()` and must scope prescription queries with `doctorId: doctor.id`.
- Verification links come from `verifyPath` / `buildVerifyUrl` in `lib/verify.js` (HMAC-signed). Never build `/verify/...` URLs by hand. Patient/prescription codes come from `lib/codes.js`.
- Validation: rules live only in `lib/rules.js` (pure, shared by browser and server). Actions read input with `createReader(formData)` from `lib/validate.js` and call `r.done()`, so every field's error comes back at once as `fieldErrors`; duplicates and other DB-backed checks throw `FieldErrors({ field: msg })`. Actions wrap their body in `safely()`, return `{ error }` and never throw. Route handlers use `apiRoute()` from `lib/api.js`.
- Forms: wrap every form in `<Form>` (`components/ui/form.jsx`) and every control in `<Field name=…>`; use `SubmitButton`/`FormStatus` instead of hand-rolled loading/error state. All controls must register via `useFormField` (the ones in `components/ui/` already do). See `docs/architecture.md#validation-one-set-of-rules-inline-errors-everywhere`.
- Layout: wrap form pages in `FormPage` and group fields with `FormSection`/`Field` (`components/ui/form-layout.jsx`). Date inputs use `DatePicker`/`DateTimePicker` (`components/ui/date-picker.jsx`), never native `type="date"`/`datetime-local`. Patient age is derived from the date of birth with `formatAge`/`ageFromDob`; never read `patient.age` for display.
- Loading: every new page needs a `loading.js` built from `components/ui/page-skeletons.jsx`; a page with child routes goes in a route group so its skeleton doesn't cover them. Never await the database in a layout. In-app button links use `LinkButton` (`components/ui/link-button.jsx`), not `Button` with `render={<Link/>}`. See `docs/architecture.md`.
- Feedback: confirm success with `toastSuccess()` (`components/ui/toast.jsx`, no patient names); keep errors inline. Use `loading` on `Button`, `useFormDialog()` for dialogs with a form, `ConfirmDeleteDialog` for deletes and `DownloadLink` for files. No `router.refresh()` after an action that calls `revalidatePath`. See `docs/architecture.md`.
- Unsaved work: long forms use `<Form guard>`; navigate away in code through `confirmLeave()` (`components/ui/leave-guard.jsx`). Prescriptions autosave through `PUT /api/prescriptions/[id]/draft`, the only write outside server actions and the only one with grouped audit entries. Shared prescription reading and writing lives in `lib/prescriptions.js`. Manual saves must keep sending `doctorId` and `known`, which stop an old tab or another doctor from overwriting a draft. **Typing in the prescription form writes to the database.**
- Motion: use the `--motion-*` durations, never `transition-all`, and nothing that animates while typing. Reuse `Collapse`, `AnimatedCheck`, `CopyValue` and `LinkTabs` from `components/ui/`. See `docs/architecture.md#look-and-feel`.
- Phones: staff pages show in the bottom bar from the sidebar `links` (`more: true` puts one behind "More"); form pages must use `FormPage`, which hides the bar. Dialogs are bottom sheets under 640 px, so give them only an `sm:max-w-…`. Keep touch targets at 44 px under `md`, and use `--safe-*`/`--phone-header` for anything fixed. See `docs/architecture.md#look-and-feel`.
- Dates: always use `lib/datetime.js` (clinic timezone). Never `toLocaleString()` or `new Date("YYYY-MM-DDTHH:mm")` directly. Format on the server and pass strings to client components.
- Selects: pass an `items` value-to-label map to every base-ui `<Select>`, or it displays the raw value. For long lists (medicines, tests, doctors) use the searchable `Combobox` (`components/ui/combobox.jsx`).
- Lists: load rows with a loader in `lib/lists.js` (lean `select`, server-formatted strings, `searchText`, whole list with `count`; never a silent `take`, never `include: true`) and render them with `DataList` through a wrapper in `components/lists/`. Search, filters, sorting and pagination run in the browser; sortable columns need a raw `…Sort` value for dates and numbers, custom cells use `<Highlight>`, and the row's main link carries `data-row-open`; only the audit log pages on the server. See `docs/architecture.md#lists-everything-shown-searched-and-paged-in-the-browser`.
- Dashboards: one loader per panel in `lib/dashboard.js`, started with `startLoading()` and shown through `AsyncPanel`; add `<AutoRefresh />` to pages about today.
- Quick search (Ctrl+K): a new staff page belongs in its role's sidebar `links`, or in `quickSearch.actions` if it isn't in the menu. Keep `/api/search` a POST with only the fields shown.
- Never pass Prisma rows that include `user` to client components; `select` only the fields you need.
- `params` and `searchParams` are Promises; always `await` them, and use `firstParam()` (from `@/lib/utils`) for search params, since they can be arrays. Interception lives in `proxy.js`, not `middleware.js`.
- Wrap Prisma `Decimal` data (patient height/weight, vitals) in `serialize()` from `@/lib/utils` before passing it to client components. Never pass `User` rows (they include `passwordHash`) to client components.
- base-ui components use the `render` prop; there is **no `asChild`**. To style a trigger as a button, pass `className={cn(buttonVariants(...))}`. Use `cn` from `@/lib/utils`. Icons come from `lucide-react`.
- Page-level ownership checks are your responsibility. The layout only checks the role.
- Patients log in with their phone number, stored in `users.email`.
- Finalized prescriptions are immutable; only drafts can be edited.
- Schema changes: migrations are baselined (see `docs/database.md`). Review with `prisma migrate diff` first, deploy with `prisma migrate deploy`, and never run `migrate dev`, `db push` or `migrate reset` against production.
- Inputs: every new field uses the sanitising inputs in `components/ui/form-inputs.jsx` (name, email, Pakistani phone, CNIC, code, BP) in the browser, and the matching `createReader` method on the server (validity rules in `lib/rules.js`, keystroke filters in `lib/sanitize.js`). Phones are stored as `+923XXXXXXXXX`.
- Numbers (height, weight, vitals, age): `MeasureInput measure="…"` in the browser and `r.measure(name, { measure })` on the server, both driven by `MEASURES` in `lib/sanitize.js` (range, decimals, "double-check" band). Never use `type="number"`. Free-text clinical fields (dosage, frequency, duration, instructions) use `SuggestInput` with vocabularies from `lib/clinical-vocab.js`; long text fields can add `QuickChips`.
- Never commit `.env` or print its values.
- Brand: MedScript. The logo (stethoscope-S mark + path-drawn wordmark, sage palette) is defined once in `components/brand/logo-geometry.js`. Use `<Logo>`/`<LogoMark>`/`<Wordmark>` from `components/brand/logo.js` in the UI and `PdfLogoMark`/`PdfWordmark` (`lib/pdf/logo.js`) in PDFs; never use a generic icon as the brand mark. `app/icon.svg` is generated from the geometry, so regenerate it if the geometry changes (see `docs/architecture.md#brand`).
