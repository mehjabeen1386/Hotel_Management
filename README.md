# MehStay

MehStay is a responsive hotel operations dashboard for independent hotel teams. Its name is inspired by Mehjabeen. Each account owns a private hotel workspace with its own rooms, reservations, guest list, staff directory, and settings.

New accounts start with a clean workspace rather than fabricated reservations or guest records. Add your own rooms, team members, and stays as you go.

## Run on Windows

1. Install a supported Windows PowerShell 5.1 or later and .NET Framework 4.7.2 or later.
2. Open PowerShell in this folder and run:

   ```powershell
   .\server.ps1
   ```

3. Visit [http://127.0.0.1:8765](http://127.0.0.1:8765) and create an account. Passwords must be at least 12 characters.

To select another port, use `.\server.ps1 -Port 8766`. Stop the local server with Ctrl+C.

Hotel data is persisted under `data\veyra-data.json`; private hotel photos are stored separately under `data\photos\<account-id>`. The data folder is excluded from Git. Passwords are stored as salted PBKDF2-HMAC-SHA256 hashes, never as plain text. A random, HttpOnly, SameSite session cookie identifies each signed-in account; the server selects and checks ownership of records for every API request. The Windows PowerShell server binds to `127.0.0.1` and uses HTTP cookies; that local setup is not intended to be exposed directly to the public internet.

## Deploy on Vercel

The Windows PowerShell server is for local use. Vercel uses the Node.js API in `api\[...path].js`, a PostgreSQL database, and a private Vercel Blob store for hotel photos.

1. Import the GitHub repository into Vercel and select Node.js 22.
2. Connect a PostgreSQL provider from the Vercel Marketplace; provide `DATABASE_URL` or `POSTGRES_URL`.
3. Create and connect a **private** Vercel Blob store. Connect it to the project so Vercel supplies its Blob store ID and short-lived OIDC credentials.
4. Deploy and create a new hotel account.

The production database and Blob store start empty. Existing local accounts, hotel records, and photos are not uploaded or included in Git.

## Included pages and workflows

- Dashboard with occupancy, room, arrivals, and revenue summaries, plus a private gallery for up to six hotel photos.
- Search across reservations, rooms, guests, and team members, with dashboard notifications for arrivals, pending reservations, and rooms needing attention.
- Reservations with confirm, check-in, check-out, cancel, guest lookup, and room conflict validation.
- Rooms with custom room types, rates, and maintenance/housekeeping status updates.
- Guests, team-member creation, reports, and account settings.
- A recycle bin for reservations, rooms, guests, team members, and hotel photos, with restore and permanent-delete actions.
- Currency display in USD, INR, EUR, GBP, AED, or a custom three-letter ISO code. Choose display-only changes or convert saved amounts using an exchange rate you provide.
- Personalize the website accent and hotel sidebar colors from Settings.
- Independent registration and sign-in for multiple hotel accounts.
