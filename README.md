# Tournament app

A simple web application for managing tournaments and players. It is designed to run lightly on small servers (for example 2 GB RAM, 30 GB disk).

![App preview](assets/preview.png)

## Tech stack

- **Frontend**: Vue 3 (CDN, no bundler)
- **Backend**: Node.js + Express
- **Database**: SQLite (file `tournament.db` in the `backend` directory)

## Directory structure

- `backend` – API server (Express + SQLite)
- `frontend` – static frontend (Vue 3 + HTML/CSS)
- `assets` – additional assets (e.g. screenshots)

## Local development

1. Go to the backend directory:

   ```bash
   cd backend
   npm install
   npm start
   ```

2. Open the browser and go to:

   ```text
   http://localhost:3000
   ```

The frontend is served statically by the backend, so there is no separate frontend dev server or build step required.

## Security and secret key (ADMIN_TOKEN)

The application is designed so that **nobody from the outside can write anything to the database** without knowing the secret key.

- All API endpoints (`/api/tournaments`, `/api/players`, assignments) are protected by the header:
  - `x-admin-token: <YOUR_SECRET_KEY>`
- The backend reads this key from the environment variable:
  - `ADMIN_TOKEN`
- In production mode (`NODE_ENV=production`), if `ADMIN_TOKEN` is not set, the API server returns `SERVER_MISCONFIGURED` – this is intentional to **avoid accidentally starting an unsecured instance**.

### How to set the secret key on a remote Linux server

Example for a simple server (systemd + Node started in the `backend` directory):

1. SSH into the server and go to the backend directory:

   ```bash
   cd /ścieżka/do/tournament-app/backend
   ```

2. Set environment variables for the current session:

   ```bash
   export NODE_ENV=production
   export ADMIN_TOKEN="$(openssl rand -hex 32)"   # generates a long random key

   npm install
   npm start
   ```

   Or choose your own key, for example:

   ```bash
   export ADMIN_TOKEN='your-very-long-random_secret_key_123'
   ```

3. If you use `systemd`, you can add this to the service file (for example `/etc/systemd/system/tournament.service`):

   ```ini
   [Service]
   Environment=NODE_ENV=production
   Environment=ADMIN_TOKEN=your-very-long-random_secret_key_123
   WorkingDirectory=/path/to/tournament-app/backend
   ExecStart=/usr/bin/node index.js
   ```

   After editing:

   ```bash
   sudo systemctl daemon-reload
   sudo systemctl restart tournament.service
   ```

### How to enter the admin password in the browser

1. Open `http://your-domain.com` (or `http://localhost:3000`).
2. On the first visit, the frontend will show a simple `prompt` asking for the **admin password (secret key)**.
3. Enter exactly the same secret that you set in `ADMIN_TOKEN` on the server.
4. The token will be stored in the browser `localStorage` under the key:
   - `tournament_admin_token`
5. Subsequent page loads will automatically send this token in the `x-admin-token` header.

## Features (basic version)

- **Tournaments**
  - Add tournament (name, optional start date and description)
  - List tournaments
- **Players**
  - Add player (nickname/name, optional e‑mail)
  - List players
- **Assignments**
  - Assign players to selected tournaments

## Possible future improvements

- Tournament formats (bracket, round robin, group stage, etc.)
- Automatic pairing / match generation
- Match history and results
- Proper admin login page instead of a prompt
