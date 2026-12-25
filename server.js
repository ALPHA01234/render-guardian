const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const PORT = Number(process.env.PORT || 10000);
const HOST = "0.0.0.0";
const REQUEST_TIMEOUT_MS = 20_000;
const BETWEEN_TARGETS_MS = 60_000;
const SHORT_PAUSE_MS = 5_000;
const CYCLE_COOLDOWN_MS = 4 * 60_000;
const ROOT = __dirname;

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
let status = {
  started_at: new Date().toISOString(),
  checked_at: null,
  next_target: null,
  cycle: 0,
  interval_note: "Targets are checked one minute apart; after each round: 5-second pause + 4-minute cooldown.",
  sites: []
};

function readTargets() {
  const file = path.join(ROOT, "sites.txt");
  const lines = fs.existsSync(file) ? fs.readFileSync(file, "utf8").split(/\r?\n/) : [];
  const urls = [];
  for (const line of lines) {
    const value = line.trim();
    if (!value || value.startsWith("#")) continue;
    try {
      const parsed = new URL(value);
      if (!["http:", "https:"].includes(parsed.protocol)) continue;
      if (!urls.includes(parsed.href)) urls.push(parsed.href);
    } catch {
      console.warn("[guardian] Skipping invalid URL:", value);
    }
  }

  // Render supplies this automatically for deployed web services.
  // Including the Guardian itself keeps its own free web service active.
  if (process.env.RENDER_EXTERNAL_URL) {
    const selfUrl = new URL("/health", process.env.RENDER_EXTERNAL_URL).href;
    if (!urls.some(value => new URL(value).host === new URL(selfUrl).host)) {
      urls.push(selfUrl);
    }
  }
  return urls;
}

async function ping(url) {
  const started = Date.now();
  let result;
  try {
    const response = await fetch(url, {
      method: "GET",
      headers: {
        "User-Agent": "RenderGuardian/4.0 keep-alive",
        "Accept": "application/json,text/html,*/*",
        "Cache-Control": "no-cache",
        "Connection": "close"
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      redirect: "follow"
    });
    result = {
      url,
      name: new URL(url).host,
      ok: response.status >= 200 && response.status < 400,
      reachable: true,
      status: response.status,
      ms: Date.now() - started,
      checked_at: new Date().toISOString(),
      message: `HTTP ${response.status}`
    };
    // Consume a small response body so the connection can close cleanly.
    await response.body?.cancel().catch(() => {});
  } catch (error) {
    result = {
      url,
      name: new URL(url).host,
      ok: false,
      reachable: false,
      status: null,
      ms: Date.now() - started,
      checked_at: new Date().toISOString(),
      message: String(error?.message || error).slice(0, 180)
    };
  }
  console.log(`[guardian] ${result.ok ? "ONLINE" : result.reachable ? "HTTP_ERROR" : "NO_RESPONSE"} ${url} — ${result.message} (${result.ms}ms)`);
  return result;
}

async function runMonitor() {
  while (true) {
    const targets = readTargets();
    status.cycle += 1;
    console.log(`[guardian] Starting cycle ${status.cycle}; ${targets.length} target(s)`);

    for (let i = 0; i < targets.length; i += 1) {
      const url = targets[i];
      status.next_target = url;
      const result = await ping(url);
      const previousIndex = status.sites.findIndex(item => item.url === url);
      if (previousIndex >= 0) status.sites[previousIndex] = result;
      else status.sites.push(result);
      status.checked_at = result.checked_at;

      if (i < targets.length - 1) {
        await sleep(BETWEEN_TARGETS_MS);
      }
    }

    status.next_target = null;
    console.log(`[guardian] Cycle ${status.cycle} complete. Pausing 5 seconds, then 4 minutes.`);
    await sleep(SHORT_PAUSE_MS);
    await sleep(CYCLE_COOLDOWN_MS);
  }
}

const server = http.createServer((req, res) => {
  const pathname = new URL(req.url, `http://${req.headers.host || "localhost"}`).pathname;

  if (pathname === "/health" || pathname === "/healthz") {
    res.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" });
    res.end(JSON.stringify({ ok: true, service: "render-guardian", time: new Date().toISOString() }));
    return;
  }

  if (pathname === "/api/status") {
    res.writeHead(200, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "access-control-allow-origin": "*" });
    const targets = readTargets();
    const sites = targets.map(url => status.sites.find(item => item.url === url) || ({ url, name: new URL(url).host, ok: false, reachable: false, pending: true, ms: null, message: "Waiting for first ping" }));
    res.end(JSON.stringify({ ...status, sites, targets }));
    return;
  }

  if (pathname === "/" || pathname === "/index.html") {
    const html = fs.readFileSync(path.join(ROOT, "index.html"));
    res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
    res.end(html);
    return;
  }

  res.writeHead(404, { "content-type": "application/json" });
  res.end(JSON.stringify({ error: "Not found" }));
});

server.listen(PORT, HOST, () => {
  console.log(`[guardian] Dashboard listening on ${HOST}:${PORT}`);
  console.log("[guardian] Starting staggered keep-alive monitor.");
  runMonitor().catch(error => console.error("[guardian] Monitor stopped unexpectedly:", error));
});
