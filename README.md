# Render Guardian

A small Node.js web service and live dashboard that keeps your Render services active with staggered HTTP health checks.

## Deploy on Render

1. Open Render and choose **New → Web Service**.
2. Connect the GitHub repository `ALPHA01234/render-guardian`.
3. Select the `main` branch.
4. Render can read the included `render.yaml`; alternatively use:
   - Runtime: **Node**
   - Build command: `npm install`
   - Start command: `npm start`
   - Health check path: `/health`
   - Plan: **Free**
5. Create the service. The dashboard is served at the new Render service URL.

The service uses Render's `RENDER_EXTERNAL_URL` automatically to include its own `/health` endpoint in the monitoring rotation.

## Ping schedule

- Ping one configured service immediately.
- Wait 1 minute, then ping the next service.
- Continue through every configured URL, one at a time.
- After the last service, pause 5 seconds and then 4 minutes.
- Repeat continuously.

The current list contains six configured services plus Guardian itself (seven targets). With seven targets, each full cycle is approximately 10 minutes and 5 seconds, plus network response time. Requests have a 20-second timeout and are not allowed to block the schedule indefinitely.

## Configure monitored services

Edit [sites.txt](./sites.txt), adding one full HTTP or HTTPS URL per line. Use a lightweight health endpoint where available. Guardian automatically adds itself, so do not add its URL manually.

The live dashboard reads `/api/status` and refreshes every minute. `/health` is the Render health-check endpoint.

## Important limitations

- This is a best-effort keep-awake monitor, not a guarantee of uninterrupted uptime.
- Render can restart services, suspend them for account or platform reasons, or enforce plan limits.
- The Free plan's included instance hours are shared across the workspace. Keeping multiple services active can exceed the monthly allowance.
- A successful HTTP response only confirms that the endpoint answered; it does not prove every feature is working.
