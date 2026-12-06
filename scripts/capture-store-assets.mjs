import { spawn } from "node:child_process"
import http from "node:http"
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { fileURLToPath } from "node:url"

const projectRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
)
const extensionPath = path.join(projectRoot, "dist/chrome")
const outputDirectory = path.join(projectRoot, "store/assets")
const screenshotWidth = 1280
const screenshotHeight = 800
const fixedTimestamp = Date.parse("2026-12-06T12:00:00Z")

const chromeCandidates = [
  process.env.CHROME_PATH || "",
  `${process.env.HOME}/Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing`,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
]

const chromePath = chromeCandidates.find(
  (candidate) => candidate.length > 0 && existsSync(candidate),
)

if (!chromePath) {
  throw new Error("Chrome for Testing was not found. Set CHROME_PATH.")
}

if (!existsSync(extensionPath)) {
  throw new Error("dist/chrome does not exist. Run npm run build first.")
}

mkdirSync(outputDirectory, { recursive: true })

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".json": "application/json; charset=utf-8",
}

function writeHtml(response, html) {
  response.writeHead(200, { "content-type": "text/html; charset=utf-8" })
  response.end(html)
}

function readBuiltFile(requestPath) {
  const decodedPath = decodeURIComponent(requestPath)
  const filePath = path.normalize(path.join(extensionPath, decodedPath))

  if (!filePath.startsWith(extensionPath) || !existsSync(filePath)) {
    return undefined
  }

  return readFileSync(filePath)
}

function popupStageHtml() {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Correct Page Language popup screenshot</title>
<style>
  * { box-sizing: border-box; }
  body {
    margin: 0;
    width: 1280px;
    height: 800px;
    overflow: hidden;
    color: #172033;
    background: #dbe7f5;
    font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  }
  .window {
    width: 1180px;
    height: 730px;
    margin: 35px auto;
    overflow: hidden;
    border: 1px solid #bfccdd;
    border-radius: 18px;
    background: #ffffff;
    box-shadow: 0 24px 70px rgb(15 23 42 / 24%);
  }
  .browser-bar {
    display: flex;
    align-items: center;
    gap: 10px;
    height: 48px;
    padding: 0 18px;
    border-bottom: 1px solid #d9e1ec;
    background: #f3f6fa;
  }
  .dot { width: 11px; height: 11px; border-radius: 50%; }
  .red { background: #ff5f57; }
  .yellow { background: #febc2e; }
  .green { background: #28c840; }
  .address {
    width: 500px;
    margin-left: 16px;
    border-radius: 999px;
    padding: 7px 14px;
    color: #526075;
    background: #ffffff;
    font-size: 13px;
  }
  .page {
    position: relative;
    height: 682px;
    padding: 42px 470px 42px 54px;
    background: linear-gradient(135deg, #f8fbff 0%, #edf4fb 100%);
  }
  .article {
    max-width: 620px;
    border: 1px solid #dbe3ee;
    border-radius: 18px;
    padding: 34px;
    background: #ffffff;
    box-shadow: 0 10px 28px rgb(15 23 42 / 8%);
  }
  .eyebrow {
    margin: 0 0 10px;
    color: #2563eb;
    font-size: 12px;
    font-weight: 800;
    letter-spacing: .12em;
    text-transform: uppercase;
  }
  h1 { margin: 0 0 18px; font-size: 34px; line-height: 1.12; }
  .article p { color: #3c4a60; font-size: 17px; line-height: 1.68; }
  .meta { color: #718096; font-size: 13px; }
  .language-note {
    position: absolute;
    left: 54px;
    bottom: 34px;
    max-width: 570px;
    border-left: 4px solid #2563eb;
    border-radius: 10px;
    padding: 13px 16px;
    color: #1d4ed8;
    background: #eff6ff;
    font-weight: 700;
  }
  .popup-frame {
    position: absolute;
    top: 64px;
    right: 38px;
    width: 408px;
    height: 620px;
    border: 0;
    border-radius: 14px;
    background: #ffffff;
    box-shadow: 0 18px 50px rgb(15 23 42 / 30%);
  }
</style>
</head>
<body>
  <div class="window">
    <div class="browser-bar">
      <span class="dot red"></span><span class="dot yellow"></span><span class="dot green"></span>
      <span class="address">https://example.fr/recettes/soupe-oignon</span>
    </div>
    <div class="page">
      <article class="article">
        <p class="eyebrow">Cuisine française</p>
        <h1>La soupe à l'oignon, un classique de la cuisine française</h1>
        <p class="meta">Publié le 6 décembre 2026 · Cuisine · 6 minutes</p>
        <p>La soupe à l'oignon est un plat traditionnel qui réunit des oignons dorés, un bouillon parfumé et du pain gratiné. Sa préparation demande de la patience, mais le résultat est simple et généreux.</p>
        <p>Pendant longtemps, les voyageurs et les familles ont transmis leurs propres versions de cette recette. Chaque région ajoute une petite variation qui donne au plat une saveur différente.</p>
      </article>
      <div class="language-note">The page declared English, but its visible text is French. The extension corrected the document language to French.</div>
      <iframe class="popup-frame" src="/popup-frame" title="Correct Page Language popup"></iframe>
    </div>
  </div>
</body>
</html>`
}

function mockScript() {
  const snapshot = {
    supportedPage: true,
    hostname: "example.fr",
    url: "https://example.fr/recettes/soupe-oignon",
    originalDeclaredLanguage: "en",
    currentHtmlLanguage: "fr",
    manualOverrideLanguage: "",
    rememberedLanguage: "fr",
    detection: {
      status: "detected",
      language: "fr",
      percentage: 96,
      reliable: true,
    },
    correction: {
      action: "apply",
      language: "fr",
      reason: "detected-language",
      percentage: 96,
    },
    settings: {
      enabled: true,
      automaticDetection: true,
      rememberDetected: true,
      minimumPercentage: 70,
    },
    textSampleLength: 1480,
    lastDetectionAt: fixedTimestamp,
  }

  const storageValues = {
    settings: {
      enabled: true,
      automaticDetection: true,
      rememberDetected: true,
      minimumPercentage: 70,
    },
    manualOverrides: {
      "example.fr": { language: "fr", updatedAt: fixedTimestamp },
    },
    detectedMemory: {
      "blog.example.es": {
        language: "es",
        declaredLanguage: "en",
        updatedAt: fixedTimestamp - 3600000,
      },
      "example.fr": {
        language: "fr",
        declaredLanguage: "en",
        updatedAt: fixedTimestamp,
      },
    },
  }

  return `(() => {
    const snapshot = ${JSON.stringify(snapshot)};
    const storageValues = ${JSON.stringify(storageValues)};
    const localStorageArea = {
      get: async (keys) => {
        if (Array.isArray(keys)) {
          return Object.fromEntries(keys.map((key) => [key, storageValues[key]]));
        }
        return storageValues;
      },
      set: async (values) => {
        Object.assign(storageValues, values);
      },
    };
    window.chrome = {
      tabs: {
        query: async () => [{ id: 1, url: snapshot.url, active: true }],
        sendMessage: async () => snapshot,
      },
      runtime: {
        openOptionsPage: async () => undefined,
      },
      storage: {
        local: localStorageArea,
      },
    };
  })();`
}

const server = http.createServer((request, response) => {
  const requestUrl = new URL(request.url || "/", "http://127.0.0.1")

  if (requestUrl.pathname === "/shot-popup") {
    writeHtml(response, popupStageHtml())
    return
  }

  if (requestUrl.pathname === "/popup-frame") {
    writeHtml(
      response,
      readFileSync(
        path.join(extensionPath, "src/ui/action-popup/index.html"),
        "utf8",
      ),
    )
    return
  }

  if (requestUrl.pathname === "/options-frame") {
    writeHtml(
      response,
      readFileSync(
        path.join(extensionPath, "src/ui/options-page/index.html"),
        "utf8",
      ),
    )
    return
  }

  const builtFile = readBuiltFile(requestUrl.pathname)

  if (builtFile) {
    const extension = path.extname(requestUrl.pathname)
    response.writeHead(200, {
      "content-type": mimeTypes[extension] || "application/octet-stream",
    })
    response.end(builtFile)
    return
  }

  response.writeHead(404, { "content-type": "text/plain; charset=utf-8" })
  response.end("not found")
})

await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve))
const pagePort = server.address().port
const debugPort = 20_000 + Math.floor(Math.random() * 20_000)
const profileDirectory = mkdtempSync(
  path.join(tmpdir(), "correct-page-language-shots-"),
)

const chrome = spawn(
  chromePath,
  [
    "--headless=new",
    "--disable-gpu",
    "--no-first-run",
    "--no-default-browser-check",
    "--disable-sync",
    "--hide-scrollbars",
    `--window-size=${screenshotWidth},${screenshotHeight}`,
    `--user-data-dir=${profileDirectory}`,
    `--remote-debugging-port=${debugPort}`,
    `--disable-extensions-except=${extensionPath}`,
    `--load-extension=${extensionPath}`,
  ],
  { stdio: ["ignore", "ignore", "pipe"] },
)

let chromeErrorOutput = ""
chrome.stderr.on("data", (chunk) => {
  chromeErrorOutput += chunk.toString()
})

async function waitForDebuggingEndpoint(timeoutMs = 10_000) {
  const startedAt = Date.now()

  while (Date.now() - startedAt < timeoutMs) {
    try {
      const response = await fetch(`http://127.0.0.1:${debugPort}/json/list`)

      if (response.ok) {
        return await response.json()
      }
    } catch {
      // Chrome is still starting.
    }

    await new Promise((resolve) => setTimeout(resolve, 150))
  }

  throw new Error(
    `Chrome debugging endpoint did not start. ${chromeErrorOutput.slice(-1000)}`,
  )
}

function connect(webSocketUrl) {
  const socket = new WebSocket(webSocketUrl)
  let nextId = 1
  const pending = new Map()

  socket.addEventListener("message", (event) => {
    const message = JSON.parse(event.data)

    if (!message.id || !pending.has(message.id)) {
      return
    }

    const { resolve, reject } = pending.get(message.id)
    pending.delete(message.id)

    if (message.error) {
      reject(new Error(message.error.message))
    } else {
      resolve(message.result)
    }
  })

  const opened = new Promise((resolve, reject) => {
    socket.addEventListener("open", resolve, { once: true })
    socket.addEventListener("error", reject, { once: true })
  })

  return {
    opened,
    close: () => socket.close(),
    send(method, params = {}) {
      const id = nextId++
      socket.send(JSON.stringify({ id, method, params }))
      return new Promise((resolve, reject) => {
        pending.set(id, { resolve, reject })
      })
    },
  }
}

async function capturePage(client, url, fileName) {
  await client.send("Page.navigate", { url })
  await new Promise((resolve) => setTimeout(resolve, 1800))

  const screenshot = await client.send("Page.captureScreenshot", {
    format: "png",
    fromSurface: true,
  })
  const outputPath = path.join(outputDirectory, fileName)
  writeFileSync(outputPath, Buffer.from(screenshot.data, "base64"))
  return outputPath
}

try {
  const targets = await waitForDebuggingEndpoint()
  const pageTarget = targets.find((target) => target.type === "page")

  if (!pageTarget) {
    throw new Error("No page target found in Chrome.")
  }

  const client = connect(pageTarget.webSocketDebuggerUrl)
  await client.opened
  await client.send("Runtime.enable")
  await client.send("Page.enable")
  await client.send("Emulation.setDeviceMetricsOverride", {
    width: screenshotWidth,
    height: screenshotHeight,
    deviceScaleFactor: 1,
    mobile: false,
  })
  await client.send("Page.addScriptToEvaluateOnNewDocument", {
    source: mockScript(),
  })

  const outputs = []
  outputs.push(
    await capturePage(
      client,
      `http://127.0.0.1:${pagePort}/shot-popup`,
      "screenshot-1-popup.png",
    ),
  )
  outputs.push(
    await capturePage(
      client,
      `http://127.0.0.1:${pagePort}/options-frame`,
      "screenshot-2-options.png",
    ),
  )

  client.close()
  console.log(JSON.stringify(outputs, null, 2))
} finally {
  chrome.kill("SIGTERM")
  server.close()
  setTimeout(() => {
    rmSync(profileDirectory, { recursive: true, force: true })
  }, 500).unref()
}
