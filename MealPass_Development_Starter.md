# MealPass --- Development Starter Guide

> **Project:** MealPass\
> **Purpose:** Offline-first conference meal registration and QR-based
> meal verification\
> **Platform:** React Native with Expo and TypeScript\
> **Targets:** Android phones and tablets (responsive UI); iOS can be
> added if required\
> **Storage:** Local SQLite database\
> **Connectivity:** No internet or backend required for V1

------------------------------------------------------------------------

## 1. Product vision

MealPass helps conference organisers register participants, assign meal
packages, issue QR cards, record payments, and verify breakfast, lunch,
and dinner entitlements.

The app must continue working without internet access. For V1, one
device is the authoritative redemption device/database. Multiple
disconnected devices cannot reliably prevent the same participant from
redeeming the same meal on different devices. A future LAN-based shared
database can address multi-device operation.

### Core principles

1.  Offline-first: core workflows never depend on an API or internet
    connection.
2.  Fast verification: scanning and checking a card should take only a
    few seconds.
3.  Safe redemption: a participant can redeem an entitled meal only once
    per date.
4.  Clear feedback: approved, rejected, and exceptional states must be
    unmistakable.
5.  Responsive UI: the same screens adapt to phones and tablets.
6.  Role separation: administrators manage the conference; attendants
    focus on serving meals.
7.  Data integrity: SQLite constraints and transactions enforce critical
    rules.

------------------------------------------------------------------------

## 2. Confirmed V1 requirements

### Conference

-   Maintain one active conference at a time.
-   Store conference name, description, venue, start date, end date,
    enabled meals, serving times, and status.
-   Conference statuses: `draft`, `active`, `completed`.
-   Archive previous conference records when setting up a new
    conference. Archived records remain available for reports and
    history.

### Participants and registrations

-   Store participant name, phone, email, organisation, and optional
    photo.
-   A participant may have registrations in different conferences over
    time.
-   Each registration has a unique registration number within its
    conference.
-   Each registration has a unique card ID and QR code.
-   Registration statuses: `active`, `suspended`, `cancelled`.

### Meal packages and entitlements

-   Packages support consecutive dates or individually selected dates.
-   Packages support all enabled meals or a custom selection of meals.
-   Package price is configurable.
-   Generate individual entitlement records for each registration, date,
    and meal.
-   Example: three days with breakfast, lunch, and dinner produces nine
    entitlement records.
-   Payment and entitlement are separate concepts.

### Payments

-   Payment statuses: `pending`, `partial`, `paid`, `waived`.
-   Record amount, method, reference, date, and notes.
-   Default eligibility rule: only `paid` or `waived` registrations can
    redeem meals.
-   Make the partial-payment eligibility rule configurable in conference
    settings.

### Meal redemption

A participant can redeem each entitled meal once per registration, per
date.

Before approving a redemption, verify:

1.  The card ID exists.
2.  The registration is active.
3.  The conference is active.
4.  The requested date is within conference dates.
5.  The payment status satisfies the conference rule.
6.  An entitlement exists for the requested date and meal.
7.  No redemption already exists for that registration, date, and meal.

Use a SQLite transaction and a unique database constraint to prevent
duplicate redemptions.

### Reports

-   Participant register.
-   Individual participant card and bulk printable cards.
-   Daily breakfast, lunch, and dinner consumption.
-   Full redemption history.
-   Payment and outstanding-balance reports.
-   Conference summary.
-   Unclaimed meal entitlements.

### Security and administration

-   Administrator and attendant roles.
-   Passwords must be stored as secure password hashes, never plain
    text.
-   Attendants must not access administration screens.
-   Record important actions in audit logs.
-   Provide backup and restore.
-   Warn administrators that changing device date/time can affect
    date-based meal verification. Record authorised date corrections in
    the audit log.

------------------------------------------------------------------------

## 3. Design system

### Brand

-   Product name: **MealPass**
-   Primary identity: navy blue.
-   Appearance: light and dark themes, plus a system-default option.
-   Target devices: phones and tablets.
-   Typography: Inter.
-   Icons: Lucide.
-   Style: clean, professional, accessible, high contrast, simple
    rounded cards and controls.

### Suggested colour tokens

  Token                Light theme   Dark theme
  -------------------- ------------- ------------
  `background`         `#F3F6FB`     `#0B1220`
  `surface`            `#FFFFFF`     `#111C2E`
  `surfaceSecondary`   `#E9EEF6`     `#1B2940`
  `text`               `#101F3C`     `#F8FAFC`
  `textSecondary`      `#64748B`     `#A7B4C8`
  `primary`            `#101F3C`     `#8DAEFF`
  `accent`             `#1D4ED8`     `#6F96FF`
  `success`            `#16A34A`     `#4ADE80`
  `danger`             `#DC2626`     `#F87171`
  `warning`            `#D97706`     `#FBBF24`
  `border`             `#DCE3ED`     `#2B3A52`

Do not hardcode these colours throughout screens. Reference central
theme tokens.

### Responsive behaviour

-   Below 600px: phone layout, single column, bottom navigation.
-   600--899px: compact tablet layout.
-   900px and above: tablet layout with navigation rail/sidebar, wider
    content, and two-column forms where useful.
-   Use `useWindowDimensions()` and responsive layout helpers.
-   Avoid fixed widths that break on different screen sizes.
-   Use comfortable touch targets and readable text sizes.

------------------------------------------------------------------------

## 4. Application navigation

### Administrator

-   Dashboard
-   Participants
-   Registrations and packages
-   Meal verification
-   Cards
-   Payments
-   Reports
-   Attendants
-   Conference settings
-   App settings

### Attendant

-   Verify meal
-   Recent scans
-   Profile / sign out

Use route groups and role checks. Hiding a button is not sufficient
security: protect routes and service operations too.

------------------------------------------------------------------------

## 5. Screen inventory

### Authentication and onboarding

1.  Splash / database initialization.
2.  Login.
3.  Initial setup and administrator creation.

### Administrator

4.  Dashboard: conference summary, participant totals, payment totals,
    meals served, remaining entitlements, and quick actions.
5.  Participant list: search, filters, status and participant details.
6.  Participant registration wizard:
    -   Personal details and optional photo.
    -   Package selection.
    -   Dates and meals.
    -   Payment and confirmation.
7.  Participant detail: profile, registration, entitlements, payments,
    card and redemption history.
8.  Package list and package editor.
9.  Payment list, payment entry and payment history.
10. Card preview, print, share and bulk generation.
11. Reports list, filters and export.
12. Attendant management.
13. Conference setup and settings.
14. App settings: theme, backup, restore, security and about.

### Attendant

15. Verification home: select breakfast, lunch or dinner.
16. QR scanner: camera, torch, manual lookup and scan state.
17. Verification result: approved or rejected with reason.
18. Manual participant lookup.
19. Recent scans.

### Verification UX rules

-   Do not redeem merely because a QR is detected; validate first.
-   Prevent repeated camera callbacks while a scan is being processed.
-   On approval, show participant name, registration number, meal and
    time.
-   On rejection, show a clear reason and keep it visible until
    dismissed.
-   Use haptic/audio feedback where supported.
-   Return to scanning after a successful redemption, with an option to
    disable automatic return.
-   Manual lookup must call the same verification service as QR
    scanning.

------------------------------------------------------------------------

## 6. Recommended technology

Use Expo-compatible package versions. Install native Expo packages with
`npx expo install` rather than guessing versions.

  Package                      Use
  ---------------------------- --------------------------------------------------
  `expo`                       React Native application runtime
  `expo-router`                File-based navigation
  `expo-sqlite`                Local relational database
  `expo-camera`                QR scanning
  `react-native-qrcode-svg`    QR code rendering
  `expo-print`                 Printable cards and PDF reports
  `expo-sharing`               Share exported files
  `expo-file-system`           Local file operations and backups
  `expo-secure-store`          Secure storage for secrets/session material
  `zod`                        Input and data validation
  `lucide-react-native`        Icons
  `react-native-reanimated`    Animations
  `@expo-google-fonts/inter`   Inter font
  `react-hook-form`            Form state and validation integration (optional)

For password hashing, choose a maintained implementation compatible with
the target Expo runtime. Do not substitute a fast general-purpose hash
such as SHA-256 for password hashing. Prefer Argon2id or bcrypt where a
reliable native-compatible implementation is available; document and
test the chosen implementation.

------------------------------------------------------------------------

## 7. Project setup

Create the project:

``` bash
npx create-expo-app@latest mealpass
cd mealpass
```

Install the core dependencies:

``` bash
npx expo install expo-router expo-sqlite expo-camera expo-print \
  expo-sharing expo-file-system expo-secure-store \
  react-native-reanimated react-native-safe-area-context \
  react-native-screens react-native-qrcode-svg
```

Install JavaScript dependencies:

``` bash
npm install zod lucide-react-native
npm install @expo-google-fonts/inter
```

If forms use React Hook Form:

``` bash
npm install react-hook-form @hookform/resolvers
```

Start the development server:

``` bash
npx expo start
```

Check Expo compatibility and native dependency health:

``` bash
npx expo-doctor
```

> Review the generated Expo Router setup and `package.json` before
> changing configuration. Keep the Expo SDK and all native packages on
> compatible versions.

------------------------------------------------------------------------

## 8. Recommended directory and file structure

This structure separates routes, reusable UI, business features,
database access, and platform services.

``` text
mealpass/
├── app/
│   ├── _layout.tsx
│   ├── index.tsx
│   │
│   ├── (auth)/
│   │   ├── _layout.tsx
│   │   ├── login.tsx
│   │   └── setup.tsx
│   │
│   ├── (admin)/
│   │   ├── _layout.tsx
│   │   ├── dashboard.tsx
│   │   ├── participants/
│   │   │   ├── index.tsx
│   │   │   ├── register.tsx
│   │   │   └── [registrationId].tsx
│   │   ├── packages/
│   │   │   ├── index.tsx
│   │   │   └── [packageId].tsx
│   │   ├── payments/
│   │   │   ├── index.tsx
│   │   │   └── [registrationId].tsx
│   │   ├── cards/
│   │   │   ├── index.tsx
│   │   │   └── [registrationId].tsx
│   │   ├── reports/
│   │   │   ├── index.tsx
│   │   │   └── [reportType].tsx
│   │   ├── attendants/
│   │   │   ├── index.tsx
│   │   │   └── [attendantId].tsx
│   │   ├── conference/
│   │   │   └── index.tsx
│   │   └── settings/
│   │       └── index.tsx
│   │
│   └── (attendant)/
│       ├── _layout.tsx
│       ├── verify.tsx
│       ├── scanner.tsx
│       ├── manual-search.tsx
│       ├── result.tsx
│       └── recent-scans.tsx
│
├── src/
│   ├── components/
│   │   ├── common/
│   │   │   ├── AppButton.tsx
│   │   │   ├── AppHeader.tsx
│   │   │   ├── AppInput.tsx
│   │   │   ├── AppCard.tsx
│   │   │   ├── AppModal.tsx
│   │   │   ├── AppBadge.tsx
│   │   │   ├── EmptyState.tsx
│   │   │   ├── LoadingView.tsx
│   │   │   └── ConfirmDialog.tsx
│   │   ├── navigation/
│   │   │   ├── AdminSidebar.tsx
│   │   │   ├── AttendantNavigation.tsx
│   │   │   └── BottomNavigation.tsx
│   │   ├── dashboard/
│   │   │   └── StatCard.tsx
│   │   ├── participants/
│   │   │   ├── ParticipantListItem.tsx
│   │   │   └── ParticipantForm.tsx
│   │   ├── meals/
│   │   │   └── MealSelector.tsx
│   │   ├── cards/
│   │   │   └── ParticipantQRCodeCard.tsx
│   │   └── verification/
│   │       ├── ScannerView.tsx
│   │       ├── VerificationResult.tsx
│   │       └── VerificationStatus.tsx
│   │
│   ├── database/
│   │   ├── connection.ts
│   │   ├── initialize.ts
│   │   ├── schema.ts
│   │   ├── migrations/
│   │   │   ├── index.ts
│   │   │   └── 001_initial_schema.ts
│   │   ├── repositories/
│   │   │   ├── conference.repository.ts
│   │   │   ├── participant.repository.ts
│   │   │   ├── package.repository.ts
│   │   │   ├── registration.repository.ts
│   │   │   ├── entitlement.repository.ts
│   │   │   ├── payment.repository.ts
│   │   │   ├── redemption.repository.ts
│   │   │   ├── attendant.repository.ts
│   │   │   └── audit.repository.ts
│   │   └── seed.ts
│   │
│   ├── features/
│   │   ├── auth/
│   │   │   ├── auth.service.ts
│   │   │   └── auth.types.ts
│   │   ├── conferences/
│   │   │   ├── conference.service.ts
│   │   │   └── conference.types.ts
│   │   ├── participants/
│   │   │   ├── participant.service.ts
│   │   │   └── participant.schema.ts
│   │   ├── packages/
│   │   │   ├── package.service.ts
│   │   │   └── package.schema.ts
│   │   ├── registrations/
│   │   │   ├── registration.service.ts
│   │   │   └── registration.schema.ts
│   │   ├── payments/
│   │   │   └── payment.service.ts
│   │   ├── entitlements/
│   │   │   └── entitlement.service.ts
│   │   ├── verification/
│   │   │   ├── verification.service.ts
│   │   │   ├── verification.types.ts
│   │   │   └── qr-payload.ts
│   │   ├── cards/
│   │   │   └── card.service.ts
│   │   └── reports/
│   │       └── report.service.ts
│   │
│   ├── hooks/
│   │   ├── useAuth.ts
│   │   ├── useTheme.ts
│   │   ├── useResponsive.ts
│   │   └── useConference.ts
│   │
│   ├── theme/
│   │   ├── colors.ts
│   │   ├── light.ts
│   │   ├── dark.ts
│   │   ├── ThemeProvider.tsx
│   │   └── typography.ts
│   │
│   ├── services/
│   │   ├── backup.service.ts
│   │   ├── export.service.ts
│   │   ├── print.service.ts
│   │   ├── haptics.service.ts
│   │   ├── sound.service.ts
│   │   └── file.service.ts
│   │
│   ├── types/
│   │   ├── common.types.ts
│   │   ├── database.types.ts
│   │   └── navigation.types.ts
│   │
│   ├── constants/
│   │   ├── meals.ts
│   │   ├── roles.ts
│   │   └── app.ts
│   │
│   └── utils/
│       ├── date.ts
│       ├── currency.ts
│       ├── ids.ts
│       └── validation.ts
│
├── assets/
│   ├── images/
│   ├── icons/
│   └── fonts/
│
├── docs/
│   ├── DATABASE.md
│   ├── VERIFICATION-FLOW.md
│   └── TEST-PLAN.md
│
├── .gitignore
├── app.json
├── package.json
├── tsconfig.json
└── README.md
```

### File responsibilities

-   `app/`: Expo Router screens and route layouts. Keep business logic
    out of route files.
-   `components/`: reusable visual components.
-   `database/`: SQLite connection, migrations, schema and repository
    queries.
-   `features/`: business rules and feature-specific services/types.
-   `hooks/`: reusable React hooks.
-   `theme/`: central light/dark design tokens.
-   `services/`: device capabilities such as printing, sharing, backup,
    sound and haptics.
-   `types/`: shared TypeScript types.
-   `constants/`: fixed application values.
-   `utils/`: small pure helper functions.
-   `docs/`: technical documentation and test plans.

------------------------------------------------------------------------

## 9. SQLite data model

Use SQLite with foreign keys enabled. Store timestamps in a consistent
ISO-8601 format and conference/meal dates as local calendar dates in
`YYYY-MM-DD` format.

### Tables

  -----------------------------------------------------------------------
  Table                               Purpose
  ----------------------------------- -----------------------------------
  `conferences`                       Conference details, dates, enabled
                                      meals, serving times and status

  `participants`                      Reusable personal/contact details

  `meal_packages`                     Reusable package definitions and
                                      pricing

  `registrations`                     A participant's registration for a
                                      conference

  `entitlements`                      Each meal a registration may claim
                                      on a date

  `payments`                          Payment transactions

  `meal_redemptions`                  Successful meal claims

  `attendants`                        Local administrator and attendant
                                      accounts

  `audit_logs`                        Important actions and
                                      administrative changes
  -----------------------------------------------------------------------

### Important constraints

-   Unique registration number per conference:
    `UNIQUE(conference_id, registration_number)`.
-   Unique card ID: `UNIQUE(card_id)`.
-   Unique entitlement: `UNIQUE(registration_id, meal_date, meal_type)`.
-   Unique redemption: `UNIQUE(registration_id, meal_date, meal_type)`.
-   Enable SQLite foreign keys on every database connection.
-   Add indexes for card ID, registration number, conference ID, meal
    date and redemption lookups.
-   Do not delete historical redemption records when a participant is
    suspended or a conference is archived.

### Suggested QR payload

The QR code should contain only a non-sensitive identifier and format
version, not personal information or meal entitlements.

``` json
{
  "v": 1,
  "cardId": "unique-random-card-id"
}
```

Validate the payload structure and version before querying SQLite.
Generate card IDs using a cryptographically secure random source. Do not
use sequential registration numbers as card secrets.

------------------------------------------------------------------------

## 10. Verification service contract

Both QR scanning and manual lookup must call the same service.

``` ts
export type MealType = "breakfast" | "lunch" | "dinner";

export type RejectionReason =
  | "CARD_NOT_FOUND"
  | "REGISTRATION_INACTIVE"
  | "CONFERENCE_INACTIVE"
  | "OUTSIDE_CONFERENCE_DATES"
  | "PAYMENT_INELIGIBLE"
  | "MEAL_NOT_ENTITLED"
  | "ALREADY_REDEEMED";

export type VerificationResult =
  | {
      approved: true;
      participantName: string;
      registrationNumber: string;
      meal: MealType;
      mealDate: string;
      redeemedAt: string;
    }
  | {
      approved: false;
      reason: RejectionReason;
      message: string;
    };

export interface VerificationInput {
  cardId: string;
  meal: MealType;
  mealDate: string;
  attendantId: number;
}
```

Implementation requirements:

1.  Validate the card ID and input.
2.  Start a SQLite transaction.
3.  Retrieve the registration, participant and conference.
4.  Validate registration and conference statuses.
5.  Validate conference date range.
6.  Apply the configured payment eligibility rule.
7.  Confirm the entitlement.
8.  Insert redemption.
9.  If the unique redemption constraint fails, return
    `ALREADY_REDEEMED`.
10. Commit only a successful redemption.
11. Write an audit event for successful redemption and relevant
    administrative actions.

Do not trust the UI to enforce these rules. The service and database are
authoritative.

------------------------------------------------------------------------

## 11. Development milestones

### Milestone 1 --- Foundation and UI

-   [ ] Create Expo TypeScript project.
-   [ ] Configure Expo Router.
-   [ ] Configure Inter typography.
-   [ ] Implement light and dark theme provider.
-   [ ] Implement responsive helpers.
-   [ ] Build common buttons, inputs, cards and badges.
-   [ ] Build splash, setup and login screens.
-   [ ] Build administrator dashboard shell.
-   [ ] Build attendant verification home shell.

**Acceptance:** the app launches on a phone and tablet, theme switching
works, and navigation is functional.

### Milestone 2 --- Database and authentication

-   [ ] Create SQLite connection and initialization.
-   [ ] Create initial schema and migration runner.
-   [ ] Enable foreign keys.
-   [ ] Implement repositories.
-   [ ] Create initial administrator account.
-   [ ] Implement secure password verification.
-   [ ] Implement role-based route guards.

**Acceptance:** app data persists after restart and attendants cannot
access admin routes.

### Milestone 3 --- Conference and registrations

-   [ ] Create/edit conference.
-   [ ] Create participants.
-   [ ] Create packages.
-   [ ] Select dates and meals.
-   [ ] Generate entitlements.
-   [ ] Create registrations and unique card IDs.
-   [ ] Record payments and calculate balances.

**Acceptance:** a participant can be registered with exactly the
selected dates and meals.

### Milestone 4 --- Cards and printing

-   [ ] Generate QR payloads.
-   [ ] Render participant QR cards.
-   [ ] Print an individual card.
-   [ ] Generate bulk cards.
-   [ ] Replace lost cards and invalidate old IDs.

**Acceptance:** printed cards scan correctly and invalidated cards are
rejected.

### Milestone 5 --- Meal verification

-   [ ] Integrate Expo Camera.
-   [ ] Implement QR parsing and validation.
-   [ ] Implement shared verification service.
-   [ ] Add atomic SQLite redemption.
-   [ ] Add duplicate prevention.
-   [ ] Add manual lookup.
-   [ ] Add approval/rejection feedback.
-   [ ] Add recent scans.

**Acceptance:** a valid meal is redeemed once; a second attempt is
rejected, including after app restart.

### Milestone 6 --- Reports and operations

-   [ ] Implement dashboard aggregates.
-   [ ] Implement participant and meal reports.
-   [ ] Implement payment reports.
-   [ ] Implement attendant audit history.
-   [ ] Export CSV and PDF.
-   [ ] Implement backup and restore.
-   [ ] Test database recovery.

**Acceptance:** reports reconcile with stored registrations, payments,
entitlements and redemptions.

### Milestone 7 --- Release readiness

-   [ ] Test small and large Android screens.
-   [ ] Test light and dark themes.
-   [ ] Test camera permissions and denied-permission states.
-   [ ] Test low-storage and interrupted-export scenarios.
-   [ ] Test incorrect device date/time.
-   [ ] Test backup restoration.
-   [ ] Test concurrent/repeated scan callbacks.
-   [ ] Run `npx expo-doctor`.
-   [ ] Build and test installable app.

------------------------------------------------------------------------

## 12. Required test scenarios

-   Register a participant for three days with all meals.
-   Register a participant for selected dates and selected meals.
-   Redeem breakfast successfully.
-   Attempt breakfast again and verify rejection.
-   Redeem lunch after breakfast and verify it succeeds if entitled.
-   Scan a card with no entitlement for the selected meal.
-   Scan an unknown or invalid card.
-   Scan a suspended registration.
-   Scan a cancelled registration.
-   Scan while the conference is a draft or completed.
-   Scan outside conference dates.
-   Scan with pending or partial payment under the default rule.
-   Scan after the device is restarted.
-   Scan with the camera permission denied and use manual lookup.
-   Verify an attendant cannot open admin pages or invoke admin
    services.
-   Restore a backup and verify redemption uniqueness remains intact.

------------------------------------------------------------------------

## 13. Engineering rules

1.  Use TypeScript strict mode.
2.  Keep screens focused on rendering and interaction; put business
    rules in feature services.
3.  Use repositories for database access; do not scatter raw SQL across
    screens.
4.  Use migrations for every schema change after the initial release.
5.  Use transactions for multi-table registration creation and meal
    redemption.
6.  Never store passwords in plain text.
7.  Never put participant personal information in QR codes.
8.  Never silently delete registrations, payments or redemption history.
9.  Validate form input with Zod or equivalent schemas.
10. Use a single shared verification service for camera and manual
    lookup.
11. Keep theme colours and typography centralized.
12. Keep the app functional with airplane mode enabled.
13. Test database constraints, not only UI validation.
14. Avoid adding cloud services to V1.

------------------------------------------------------------------------

## 14. First task for the developer

Start with **Milestone 1** only. Do not build all screens and business
logic at once.

The first pull request or development checkpoint should contain:

-   A working Expo Router project.
-   Theme provider with light, dark and system modes.
-   Responsive phone/tablet navigation.
-   Reusable design components.
-   Splash, login and initial setup screens.
-   Administrator dashboard layout.
-   Attendant verification home layout.

Use mock display data only for the first UI checkpoint. Clearly separate
mock data from production database services so it can be replaced
without rewriting the screens.

After Milestone 1 is reviewed, implement the SQLite schema and
repositories before connecting the registration and verification
screens.

------------------------------------------------------------------------

## 15. Product boundary for V1

**Included:** one active conference, local participant registration,
flexible meal packages, local payments, QR cards, offline verification,
attendant roles, reports, audit logs and backup/restore.

**Not included in V1:** cloud sync, online account login, remote
dashboards, payment gateway integration, cross-device synchronisation,
or guaranteed duplicate prevention across disconnected devices.

These can be considered in a later release without compromising the
offline-first foundation.
