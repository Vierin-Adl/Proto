# RTB Protocol Generator

A small private web app that produces the monthly *Protokół z wykonania usługi* as a PDF and sends it from your own Gmail account.

Next.js (App Router) · TypeScript · Tailwind · shadcn/ui · React Hook Form · Zod · pdf-lib · Gmail API. No database.

> **Sending by Gmail is currently switched off** (company policy). The app only generates and downloads protocols. Everything below about Gmail applies after setting `NEXT_PUBLIC_GMAIL_SENDING=on` and rebuilding.

## Using it

1. Create your profile (or import a backup file) — one per computer. It is stored only in your browser. Pick the company (RTB House or Adlook) in the header. Their details and your contract date with each live in **Settings → Company**; your monthly amounts are in your profile.
2. Click **Connect Gmail** and sign in. You connect it once.
3. Pick the month. Dates, amount in words and file name are filled in automatically.
4. Check the preview, then press **Generate & Send** and confirm.

On the 1st–10th of a month the app preselects the previous month.

## Local development

Requires Node.js 22 or newer.

```bash
npm install
cp .env.example .env.local   # then fill it in, see below
npm run dev                  # http://localhost:3000
```

Without Google credentials everything except sending works.

| Command | What it does |
|---|---|
| `npm test` | Unit tests: calendar, amounts in words, profiles, PDF output, email encoding, send route |
| `npm run typecheck` / `npm run lint` | Static checks |
| `npm run build` | Production build |
| `npm run build-template` | Rebuilds both PDF templates from `private/original.pdf` and `private/original-adlook.pdf` |

## Environment variables

| Name | Required | Purpose |
|---|---|---|
| `GOOGLE_CLIENT_ID` | yes | OAuth client ID |
| `GOOGLE_CLIENT_SECRET` | yes | OAuth client secret |
| `SESSION_SECRET` | yes | 32+ random characters (`openssl rand -base64 32`). Changing it signs everyone out |
| `APP_URL` | recommended | Public URL without trailing slash; used for the OAuth redirect |
| `ALLOWED_EMAIL_DOMAINS` | recommended | Comma-separated domains allowed to connect, e.g. your company's |

## Google OAuth setup

1. In [Google Cloud Console](https://console.cloud.google.com/) create or pick a project.
2. **APIs & Services → Library →** enable **Gmail API**.
3. **Google Auth Platform → Branding:** app name and support email.
4. **Audience:**
   - **Internal** (best if everyone is in one Google Workspace organisation, and the project belongs to it): no verification, no expiry.
   - **External:** add each colleague as a test user. In *Testing* status the connection **expires after 7 days**. Publishing to production removes that, but `gmail.send` is a sensitive scope, so Google shows an "unverified app" warning (user cap applies) until the app is verified.
5. **Data access:** add `openid`, `.../auth/userinfo.email` and `https://www.googleapis.com/auth/gmail.send`.
6. **Clients → Create client → Web application.** Authorised redirect URIs:
   - `http://localhost:3000/api/auth/google/callback`
   - `https://YOUR-DOMAIN/api/auth/google/callback`
7. Copy the client ID and secret into the environment variables.

A Workspace administrator may need to allow the app before colleagues can grant Gmail access.

## Deploying to Vercel

```bash
npm i -g vercel
vercel login
vercel link

vercel env add GOOGLE_CLIENT_ID production
vercel env add GOOGLE_CLIENT_SECRET production
vercel env add SESSION_SECRET production
vercel env add APP_URL production              # https://your-project.vercel.app
vercel env add ALLOWED_EMAIL_DOMAINS production

vercel deploy --prod
```

Then add the production redirect URI in Google Cloud. Sign-in works only on the `APP_URL` address, not on preview URLs. Vercel's Hobby plan is meant for non-commercial use; check which plan fits.

## Privacy and security

- Profiles, settings and history live in your browser (`localStorage`; sent PDFs in IndexedDB).
- The PDF is generated in the browser. The server sees it only while relaying it to Gmail, and stores and logs nothing.
- The only permission requested is *send email*; the app cannot read your mailbox.
- Google tokens are kept in AES-256-GCM encrypted, `httpOnly`, `SameSite=Lax` cookies never in `localStorage`. Clearing cookies means connecting again.
- The committed PDF template contains only the fixed wording: all names, addresses, numbers and dates were removed from the file, not covered up.
- Never commit profile backups or filled protocols. `private/` is ignored by Git and Vercel.

## Limitations

- Data is per browser and device. It does not sync; clearing site data deletes it. Use **Settings → Export profile** for backups. Backups do not include history or settings.
- Anyone using the same browser profile can see the stored data and send from the connected account.
- The duplicate-send guard only knows what this browser sent.
- If Gmail gives no clear answer, the entry is marked *Unconfirmed*. Check your Sent folder before resending.
- Without a database, a copied cookie can't be invalidated individually. **Disconnect** revokes the Google grant (on all your devices); changing `SESSION_SECRET` signs everyone out.
- The holiday rules reflect current Polish law; a new public holiday needs a change in `src/lib/dates/holidays.ts`.
- New text uses Liberation Sans (same metrics as Arial, see `public/fonts/LICENSE_LIBERATION`); the fixed wording keeps the original Arial.
- One page, fixed layout: very long names are shrunk to fit on one line.

## Layout

```
src/lib/dates      Polish holidays and working-day periods
src/lib/money      amount formatting and Polish words
src/lib/profiles   profile schema, editing, import/export
src/lib/history    send records and stored PDFs
src/lib/pdf        template filling
src/lib/email      placeholders and MIME
src/lib/gmail      OAuth, encrypted session, Gmail calls (server)
src/components/app dashboard UI
scripts            template builder
```
