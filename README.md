# Spotify Stats

A React and Flask web app for exploring personal Spotify listening data stored in
PostgreSQL.

## Setup

Install Python 3, PostgreSQL, Node.js 20, and npm 10, then run:

```bash
git clone git@github.com:jbrown1618/spotify-stats.git
cd spotify-stats
script/setup
source venv/bin/activate
createdb spotifystats
python -m script.init_postgres
cd client && npm install && cd ..
```

Update `.env` with the local PostgreSQL credentials and Spotify API credentials.
For an existing database, run `script/db-migrate`; the Flask app also applies
outstanding migrations when it starts.

## Development

Run the backend and frontend in separate shells:

```bash
script/dev-server
```

```bash
script/dev-client
```

Open `http://localhost:5173`. Vite proxies API requests to Flask on port 5000.

For populated UI screenshots without Spotify credentials or production data, use
the disposable mock database setup and before/after PR workflow in
[`AGENTS.md`](AGENTS.md).

## Animated rankings

The Tracks and Artists sections each have an **Animated rankings** tab showing
the top 10 by streams within a moving lookback window. Min/max dates are the
first and last allowed **window end dates**, inclusive. Lookback and step accept
positive whole numbers of days, weeks, months, or years. Months and years use
calendar arithmetic (clamping to the last day of shorter months without drifting
subsequent steps). Each window includes its start date and excludes its end date.
Ties are ordered by Spotify URI for stable placement.

For example, min `2020-01-01`, max `2022-01-01`, lookback `1 year`, and step
`1 month` produce 25 windows, from `2019-01-01`–`2020-01-01` through
`2021-01-01`–`2022-01-01`. If a step does not land exactly on max, playback stops
at the last window end before max.

Step buttons move in either direction when paused. Play disables stepping,
advances every two seconds after the current window has loaded, and loops.
Switching tabs, changing the controls or entity filters, or backgrounding the
browser stops playback. These controls replace the global listening-date filter;
other entity filters still apply. Windows load on demand and are cached rather
than downloading all streams or precomputing the entire timeline.

## Jobs

Run the database-backed worker in one shell:

```bash
script/job-agent
```

Queue a job from another shell, optionally passing a JSON object as its second
argument:

```bash
python -m script.queue save_spotify_data
python -m script.queue save_listening_data
python -m script.queue save_musicbrainz_data '{"max_tracks": 1000}'
python -m script.queue save_discogs_data '{"max_tracks": 1000}'
```

MusicBrainz and Discogs use their default track limits when `max_tracks` is
omitted. An explicit `max_tracks` value overrides the default.

Spotify imports automatically queue record-label standardization and orphan-track
repair jobs.

## Spotify authorization cache

Set `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`, and `SPOTIFY_REDIRECT_URI` in
`.env`, then generate or refresh the Spotipy cache:

```bash
script/spotify-cache > spotify-cache.json
```

If prompted, approve the Spotify authorization URL and paste the complete
redirected loopback URL containing `?code=...`. The redirect URI must exactly
match the URI configured in the Spotify Developer Dashboard. For deployment,
copy the generated JSON into the `SPOTIFY_CACHE` environment variable; the app
uses it to initialize the local `.cache` file.

## Mirror the production database

Pass a production PostgreSQL connection string to:

```bash
script/mirror-production-database "$PRODUCTION_DATABASE_URL"
```

The script archives the current local `spotifystats` database, recreates it, and
imports the production backup. It requires `psql`, `pg_dump`, and `pg_restore`.
