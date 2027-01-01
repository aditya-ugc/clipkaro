# clipkaro launch setup (owner steps)

Set these environment variables on Render (clipkaro-zzxr + clipkaro-eu), then redeploy/restart.

## Required
- `ADMIN_TOKEN` — long random secret. Admin panel: https://clipkaro-zzxr.onrender.com/admin
- `OTP_SECRET` — long random secret (different from ADMIN_TOKEN).

## Email OTP (free options)
Providers are tried as a chain — Brevo first, then Resend, then SMTP —
so configure more than one for fallback. `/health` shows
`emailProviders` (which are configured, no values).

Option A — Brevo (free tier, recommended first): brevo.com, verify a
sender (your own email works as a verified sender) or a domain, create
an API key.
- `BREVO_API_KEY=xkeysib-...`
- `OTP_FROM_EMAIL=<the verified sender email>` (required — Brevo
  rejects unverified senders)

Option B — Resend (free tier): create account at resend.com, verify a domain, create API key.
- `RESEND_API_KEY=re_...`
- `OTP_FROM_EMAIL=clipkaro <login@yourdomain.com>`
- WARNING: without a verified domain Resend sends from
  `onboarding@resend.dev`, which can ONLY email the Resend account
  owner — every other user gets 403. Never rely on Resend alone for
  public login until a domain is verified.

Option C — Gmail SMTP (app password): Google account → App passwords.
- `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=465`, `SMTP_USER=you@gmail.com`, `SMTP_PASS=<app password>`, `OTP_FROM_EMAIL=you@gmail.com`
  Note: Gmail sending limits + deliverability; fine for start, domain provider better for launch.

## Phone SMS OTP (paid per message)
India: MSG91 — create account, DLT registration + OTP template (required in India).
- `MSG91_AUTH_KEY=...`, `MSG91_TEMPLATE_ID=...`
Or Twilio: `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM`.
Until set, phone login shows an honest "not configured" message; email login works.

## Testing before provider setup
- `AUTH_DEV_OTP=1` shows the OTP inside the app. ONLY for owner testing. Remove before public launch.

## Update releases
When a new APK is published, set:
- `LATEST_VERSION_CODE=21`, `LATEST_VERSION_NAME=5.1`, `LATEST_APK_URL=<release link>`, `LATEST_UPDATE_NOTES=...`
Old apps then show "Update Now" in Account tab; current apps show nothing.

## Permanent data (important)
Render free disk is ephemeral: restart/deploy can wipe the SQLite DB (accounts, jobs) and server clip files.
Phone-gallery clips + account clip history sync help, but true permanent accounts need one of:
1. Render paid persistent disk, or
2. External Postgres (Neon/Supabase free) — DATABASE_URL adapter is NOT yet wired for the whole app (health reports persistence state); this is the next backend step before public launch, or
3. Paid hosting with disk.
Do not launch publicly on free ephemeral storage alone.
