# IntervueAI

IntervueAI pairs the existing Next.js practice workspace with Supabase Auth, PostgreSQL, private Storage, and Gemini. Candidates can upload a resume, practice with questions tailored to their role, and review generated feedback and performance history.

## Run locally

Use Node.js 22 LTS or newer.

~~~powershell
npm ci
Copy-Item .env.example .env.local
~~~

Set the following values in `.env.local`.

| Variable | Value |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon or publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service role key. Server only. |
| `GEMINI_API_KEY` | Gemini API key. Server only. |
| `GEMINI_MODEL` | A text model with structured output available to your account. The template starts with `gemini-3.8-flash`. |
| `APP_URL` | Canonical app origin. Match the URL in your browser and Supabase Auth settings. |
| `GOOGLE_AUTH_ENABLED` | Set to `true` after configuring the Google provider. |

Apply the SQL files in `supabase/migrations/` in filename order using the Supabase SQL Editor, or deploy them to a linked Supabase project with `supabase db push`. They create the data tables, profile trigger, private bucket, ownership policies, and transactional operations.

~~~powershell
npm run dev
npm run typecheck
npm run build
~~~

Open [localhost:3000](http://localhost:3000). The site displays setup instructions when required credentials are missing. The webpack build option accommodates environments that restrict Turbopack's loopback workers.

## Configure Supabase Auth

1. Enable the Email provider. Set the Site URL to `APP_URL` under **Authentication → URL Configuration**.
2. Add `<APP_URL>/auth/callback` and `<APP_URL>/auth/callback?flow=recovery` to the redirect allow list. Add development URLs separately if needed.
3. For a first test, keep the default email templates. With Supabase's built-in sender, use a Supabase organization member's email address and open each link in the same browser profile that started the request. IntervueAI's callback exchanges the code from the default links. See [Supabase's hosted Auth testing limits](https://supabase.com/docs/guides/auth/testing-auth-flows).
4. Configure an SMTP sender for public account emails. If you customize the templates, use `{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=email` for **Confirm signup** and `{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=recovery` for **Reset password**. For Google sign-in, set the provider credentials and Google's redirect URL in Supabase before enabling the button.

Follow the [Supabase Next.js Auth guide](https://supabase.com/docs/guides/auth/server-side/creating-a-client), [email template guide](https://supabase.com/docs/guides/auth/auth-email-templates), and [Google sign-in guide](https://supabase.com/docs/guides/auth/social-sign-in/auth-google).

Gemini uses the [official Google Gen AI SDK](https://googleapis.github.io/js-genai/) and [structured output](https://aistudio.google.com/docs/structured-output). Check that the configured model is available to your API account.

## Data and processing

- **Resume**. Upload a PDF or DOCX up to 4 MiB. The server extracts text before storing the file privately. It reads up to 30 PDF pages and sends up to 30,000 characters to Gemini. Scanned PDFs without selectable text need a text-based copy. File previews use 90-second signed URLs issued after ownership checks.
- **Interviews**. The server stores configuration, questions, answers, evaluations, and reports. Candidates can review submitted answers and resume the active question from history. Hands-free voice plays each question at 1.5×, starts listening after playback, and submits the recognized answer after about 3.5 seconds of silence. Voice depends on browser support and microphone permission. Candidates can pause voice and type instead.
- **Usage**. Each account can start 20 interviews and request 10 resume analyses per UTC calendar month. Provider attempts consume quota once reserved, including failed attempts. Failed resume analyses and incomplete reports can be retried.
- **Access and privacy**. The server derives ownership from the verified session. Direct authenticated database access is read-only and filtered by row-level security. The service role is used for server writes. Resume text and submitted answers are sent to Gemini for processing. Notification preferences persist, while notification delivery and paid checkout remain unavailable.
- **Storage cleanup**. Removing or replacing a resume queues its previous file for deletion. The app attempts cleanup immediately and retries on subsequent resume mutations. Operators can monitor `public.intervue_resume_cleanup` after a storage outage and remove pending objects through the Storage API. Deletion also clears retained resume context from interviews and preserves already generated questions and reports.

## API

| Endpoint | Purpose |
| --- | --- |
| `POST /api/auth` | Signup, login, logout, password recovery and reset, Google OAuth |
| `GET /auth/callback` | Verify an email token or exchange an OAuth code |
| `GET, PATCH /api/profile` | Read or update the signed-in user's profile |
| `GET, POST /api/resumes` | Retrieve or upload and analyze the current resume |
| `GET, POST, DELETE /api/resumes/[id]` | Create a signed file URL, retry analysis, or remove a resume |
| `GET, POST /api/interviews` | List sessions or start an interview |
| `GET, POST /api/interviews/session?id=<uuid>` | Read a session or submit its active turn |
| `GET, POST /api/interviews/report?id=<uuid>` | Read or generate an interview report |

Use `npm start` to serve a production build. With a configured project, verify signup confirmation and password recovery, upload a non-sensitive resume, complete an interview, and revisit the report after signing out and back in. A second test account should only see its own records.

## Deploy to Vercel

Use the [Vercel CLI](https://vercel.com/docs/projects/deploy-from-cli) from the project directory. Sign in with `vercel login` and link a Next.js project with `vercel link`. A Git repository is optional.

Add the working Supabase and Gemini values and the Google Auth setting to the project's **Production** environment variables. Store `SUPABASE_SERVICE_ROLE_KEY` and `GEMINI_API_KEY` as secrets. IntervueAI uses Vercel's assigned production domain by default. Set `APP_URL` to a production HTTPS origin to choose a specific domain. Vercel excludes local environment files from the source upload.

Run `vercel deploy --prod`. In **Supabase → Authentication → URL Configuration**, set **Site URL** to the production origin. Keep the existing localhost callbacks and add the production origin followed by `/auth/callback` and `/auth/callback?flow=recovery`. Redeploy after adding or changing Vercel environment variables. See [Supabase's redirect URL guide](https://supabase.com/docs/guides/auth/redirect-urls) and [Vercel's environment variable guide](https://vercel.com/docs/environment-variables).

Open the production signup page, complete email confirmation, then upload a test resume and finish an interview. Voice input requires a supported browser and microphone permission.
