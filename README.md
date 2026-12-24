# Render Guardian

A lightweight GitHub Pages dashboard and scheduled HTTP checker for your deployed Render projects.

## Setup

1. Open [sites.txt](./sites.txt).
2. Add one full deployed URL per line, for example `https://your-project.onrender.com`.
3. Commit the changes.
4. Open the **Actions** tab and select **Keep Render services awake**.
5. Choose **Run workflow** once to test immediately. Scheduled checks then request each service every 5 minutes.
6. Enable GitHub Pages in **Settings → Pages**, selecting **Deploy from a branch**, branch `main`, folder `/ (root)`. Your dashboard will be published at `https://alpha01234.github.io/render-guardian/`.

The dashboard reads `status.json`, which the workflow updates after each run. It refreshes the display every minute.

## How the keep-alive check works

- GitHub Actions is scheduled every five minutes, offset by two minutes past the hour to avoid the busiest top-of-hour scheduling window.
- Each URL is requested with a short timeout and a no-cache header.
- Temporary connection errors and HTTP 5xx responses are retried up to three times, with an eight-second pause.
- BUBBLY is monitored through its `/health` endpoint.
- The workflow prints the result, response time, and attempt count for each service.

## Important limitations

- GitHub Pages is static hosting and does not sleep like a free Render web service.
- GitHub Actions scheduled workflows are best-effort: GitHub may delay or drop scheduled runs during periods of high load. A five-minute cron does not guarantee a request exactly every five minutes.
- This can reduce cold starts, but it cannot guarantee that a Render Free service stays awake 24/7 or override Render's free-plan limits, restarts, or suspension.
- A successful health response confirms the endpoint answered; it does not guarantee every feature of the app is working.
- For guaranteed always-on availability, use a hosting plan or provider that offers an always-on service.
- Only add websites you own or are authorized to monitor. Avoid more frequent checks than necessary.

## Configuration

Edit `sites.txt` to add or remove URLs. One URL per line; lines beginning with `#` are comments. The workflow also has a manual trigger for immediate checks.
