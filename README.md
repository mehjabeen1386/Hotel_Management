# MehStay

MehStay is a hotel management dashboard for independent hotel teams. It helps manage reservations, rooms, guests, team members, and hotel settings.

## Features

- Dashboard with hotel activity and reservation summaries
- Reservation and room management
- Guest and team directories
- Search and notifications
- Customizable sidebar and website colors
- Hotel photo gallery and recycle bin

## Run locally

1. Open PowerShell in the project folder.
2. Run:

   ```powershell
   .\server.ps1
   ```

3. Visit [http://127.0.0.1:8765](http://127.0.0.1:8765) and create an account. Passwords must be at least 12 characters.

To select another port, use `.\server.ps1 -Port 8766`. Stop the local server with Ctrl+C.

Hotel data is persisted under `data\veyra-data.json`; private hotel photos are stored separately under `data\photos\<account-id>`. The data folder is excluded from Git. Passwords are stored as salted PBKDF2-HMAC-SHA256 hashes, never as plain text. A random, HttpOnly, SameSite session cookie identifies each signed-in account; the server selects and checks ownership of records for every API request. The Windows PowerShell server binds to `127.0.0.1` and uses HTTP cookies; that local setup is not intended to be exposed directly to the public internet.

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

## Copyright & Usage Notice

© 2026 Mehjabeen. All rights reserved.

**MehStay** (Hotel Management System) is proprietary and shared strictly for viewing and portfolio/evaluation purposes. Copying, redistributing, modifying, or using any part of this code, design, or documentation without is prohibited.

