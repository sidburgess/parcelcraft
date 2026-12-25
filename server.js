"use strict";

const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { initializeApp, getApps } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { getFirestore } = require("firebase-admin/firestore");

const rootDir = __dirname;
const distDir = path.join(rootDir, "dist");
const pkgJson = JSON.parse(fs.readFileSync(path.join(rootDir, "package.json"), "utf8"));
const firebaseConfig = JSON.parse(fs.readFileSync(path.join(rootDir, "firebase-applet-config.json"), "utf8"));

const adminApp = getApps().length > 0
  ? getApps()[0]
  : initializeApp({ projectId: firebaseConfig.projectId });
const adminAuth = getAuth(adminApp);
const adminDb = getFirestore(adminApp, firebaseConfig.firestoreDatabaseId);

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".woff2": "font/woff2",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".txt": "text/plain; charset=utf-8"
};

let cachedCloudHtml = null;

function getInjectedAppHtml() {
  if (cachedCloudHtml) return cachedCloudHtml;
  const htmlPath = path.join(distDir, "index.html");
  const raw = fs.readFileSync(htmlPath, "utf8");
  const headIdx = raw.indexOf("<head>");
  const withFlag = headIdx >= 0
    ? raw.slice(0, headIdx + 6) + "\n<script>window.__PARCELCRAFT_WEB_APP__=true;</script>" + raw.slice(headIdx + 6)
    : raw;
  const bodyCloseIdx = withFlag.lastIndexOf("</body>");
  const withModule = bodyCloseIdx >= 0
    ? withFlag.slice(0, bodyCloseIdx) + '<script type="module" src="/parcelcraft-cloud.js"></script>\n' + withFlag.slice(bodyCloseIdx)
    : withFlag + '\n<script type="module" src="/parcelcraft-cloud.js"></script>';
  cachedCloudHtml = Buffer.from(withModule, "utf8");
  return cachedCloudHtml;
}

function sendJson(res, statusCode, obj) {
  const payload = Buffer.from(JSON.stringify(obj), "utf8");
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": payload.length,
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff"
  });
  res.end(payload);
}

function readJsonBody(req, maxBytes = 1048576) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error("Request payload too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      if (total === 0) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      } catch (err) {
        reject(new Error("Invalid JSON body"));
      }
    });
    req.on("error", reject);
  });
}

async function verifyCaller(req) {
  const hdr = String(req.headers.authorization || "");
  if (!hdr.startsWith("Bearer ")) {
    const err = new Error("Missing Authorization Bearer token");
    err.statusCode = 401;
    throw err;
  }
  const idToken = hdr.slice("Bearer ".length).trim();
  if (!idToken) {
    const err = new Error("Empty ID token");
    err.statusCode = 401;
    throw err;
  }
  try {
    return await adminAuth.verifyIdToken(idToken);
  } catch (e) {
    const err = new Error("Invalid or expired Firebase ID token");
    err.statusCode = 401;
    throw err;
  }
}

function sanitizeId(raw, prefix) {
  const clean = String(raw || "")
    .replace(/[^A-Za-z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 56);
  return clean.length >= 3 ? clean : `${prefix}_${Date.now().toString(36)}`;
}

async function createBackupSnapshotForOwner(uid, propertyId, reason) {
  const propId = sanitizeId(propertyId, "prop");
  const propSnap = await adminDb.collection("properties").doc(propId).get();
  if (!propSnap.exists) {
    const err = new Error("Property workspace not found. Save your property first.");
    err.statusCode = 404;
    throw err;
  }
  const propData = propSnap.data();
  if (!propData || propData.ownerId !== uid) {
    const err = new Error("Forbidden: caller does not own this property workspace.");
    err.statusCode = 403;
    throw err;
  }

  const payloadJson = String(propData.payloadJson || "{}");
  const backupId = sanitizeId(`bkp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`, "bkp");
  const nowIso = new Date().toISOString();
  const cleanReason = String(reason || "manual").slice(0, 40);
  const propertyName = String(propData.name || "My Property").slice(0, 120);
  const sizeBytes = Buffer.byteLength(payloadJson, "utf8");

  const record = {
    ownerId: uid,
    backupId,
    propertyId: propId,
    propertyName,
    reason: cleanReason,
    sizeBytes,
    payloadJson,
    createdAt: nowIso
  };
  await adminDb.collection("property_backups").doc(backupId).set(record);
  return {
    backupId,
    propertyId: propId,
    propertyName,
    reason: cleanReason,
    sizeBytes,
    createdAt: nowIso
  };
}

async function handleApiRequest(req, res, parsedUrl) {
  const pathname = parsedUrl.pathname;

  if (req.method === "GET" && pathname === "/api/health") {
    return sendJson(res, 200, {
      ok: true,
      service: "parcelcraft-web",
      version: String(pkgJson.version || "7.5.0")
    });
  }

  if (pathname === "/api/backups" && req.method === "GET") {
    const caller = await verifyCaller(req);
    const filterPropId = String(parsedUrl.searchParams.get("propertyId") || "").trim();
    const snap = await adminDb
      .collection("property_backups")
      .where("ownerId", "==", caller.uid)
      .get();
    const backups = [];
    snap.forEach((d) => {
      const data = d.data();
      if (!data) return;
      if (filterPropId && data.propertyId !== filterPropId) return;
      backups.push({
        backupId: data.backupId,
        propertyId: data.propertyId,
        propertyName: data.propertyName,
        reason: data.reason,
        sizeBytes: data.sizeBytes || 0,
        createdAt: data.createdAt
      });
    });
    backups.sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
    return sendJson(res, 200, { backups: backups.slice(0, 100) });
  }

  if (pathname === "/api/backups" && req.method === "POST") {
    const caller = await verifyCaller(req);
    const body = await readJsonBody(req);
    if (!body.propertyId) {
      return sendJson(res, 400, { error: "propertyId is required" });
    }
    const created = await createBackupSnapshotForOwner(caller.uid, body.propertyId, body.reason || "manual");
    return sendJson(res, 201, created);
  }

  if (pathname === "/api/backups/restore" && req.method === "POST") {
    const caller = await verifyCaller(req);
    const body = await readJsonBody(req);
    const backupId = sanitizeId(body.backupId, "bkp");
    const bkpSnap = await adminDb.collection("property_backups").doc(backupId).get();
    if (!bkpSnap.exists) {
      return sendJson(res, 404, { error: "Backup snapshot not found" });
    }
    const bkp = bkpSnap.data();
    if (!bkp || bkp.ownerId !== caller.uid) {
      return sendJson(res, 403, { error: "Forbidden: caller does not own this backup snapshot" });
    }

    const propRef = adminDb.collection("properties").doc(bkp.propertyId);
    const existingProp = await propRef.get();
    if (existingProp.exists) {
      const existingData = existingProp.data();
      if (existingData && existingData.ownerId !== caller.uid) {
        return sendJson(res, 403, { error: "Forbidden: caller does not own target property" });
      }
      await createBackupSnapshotForOwner(caller.uid, bkp.propertyId, "pre-restore").catch(() => null);
    }

    const nowIso = new Date().toISOString();
    const prev = existingProp.exists ? existingProp.data() : null;
    await propRef.set({
      ownerId: caller.uid,
      propertyId: bkp.propertyId,
      name: String((prev && prev.name) || bkp.propertyName || "Restored Property").slice(0, 120),
      code: String((prev && prev.code) || "PROP-01").slice(0, 32),
      address: String((prev && prev.address) || "").slice(0, 240),
      isActive: true,
      payloadJson: String(bkp.payloadJson || "{}"),
      createdAt: String((prev && prev.createdAt) || bkp.createdAt || nowIso),
      updatedAt: nowIso
    });

    return sendJson(res, 200, {
      ok: true,
      propertyId: bkp.propertyId,
      propertyName: bkp.propertyName
    });
  }

  if (pathname === "/api/backups/prune" && req.method === "POST") {
    const caller = await verifyCaller(req);
    const body = await readJsonBody(req);
    const keepLatest = Math.max(3, Math.min(200, Number(body.keepLatest) || 20));
    const filterPropId = String(body.propertyId || "").trim();

    const snap = await adminDb
      .collection("property_backups")
      .where("ownerId", "==", caller.uid)
      .get();
    const docs = [];
    snap.forEach((d) => {
      const data = d.data();
      if (!data) return;
      if (filterPropId && data.propertyId !== filterPropId) return;
      docs.push({ ref: d.ref, createdAt: String(data.createdAt || "") });
    });
    docs.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const toDelete = docs.slice(keepLatest);
    for (const item of toDelete) {
      await item.ref.delete();
    }
    return sendJson(res, 200, { removed: toDelete.length, kept: Math.min(docs.length, keepLatest) });
  }

  if (pathname === "/api/account" && req.method === "DELETE") {
    const caller = await verifyCaller(req);
    const [propSnap, bkpSnap] = await Promise.all([
      adminDb.collection("properties").where("ownerId", "==", caller.uid).get(),
      adminDb.collection("property_backups").where("ownerId", "==", caller.uid).get()
    ]);
    let deletedProperties = 0;
    for (const doc of propSnap.docs) {
      await doc.ref.delete();
      deletedProperties += 1;
    }
    let deletedBackups = 0;
    for (const doc of bkpSnap.docs) {
      await doc.ref.delete();
      deletedBackups += 1;
    }
    await adminDb.collection("users").doc(caller.uid).delete().catch(() => null);
    // Client immediately invokes clearUnsubs() and signOut(auth) upon receiving this purge receipt.
    return sendJson(res, 200, {
      ok: true,
      deletedProperties,
      deletedBackups,
      signOutRequired: true
    });
  }

  return sendJson(res, 404, { error: "API route not found" });
}

const API_RATE_WINDOW_MS = 60000;
const API_RATE_LIMIT_MAX = 120;
const apiRateBuckets = new Map();

function checkApiRateLimit(req) {
  const fwd = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
  const ip = fwd || (req.socket && req.socket.remoteAddress) || "local";
  const now = Date.now();
  if (apiRateBuckets.size > 2048) {
    for (const [k, b] of apiRateBuckets.entries()) {
      if (now - b.windowStart >= API_RATE_WINDOW_MS) apiRateBuckets.delete(k);
    }
  }
  const bucket = apiRateBuckets.get(ip);
  if (!bucket || now - bucket.windowStart >= API_RATE_WINDOW_MS) {
    apiRateBuckets.set(ip, { windowStart: now, count: 1 });
    return true;
  }
  bucket.count += 1;
  return bucket.count <= API_RATE_LIMIT_MAX;
}

const server = http.createServer(async (req, res) => {
  req.setTimeout(15000, () => {
    if (!res.headersSent) {
      sendJson(res, 408, { error: "Request timeout" });
    }
    req.destroy();
  });
  try {
    const parsedUrl = new URL(req.url || "/", "http://localhost");
    const pathname = parsedUrl.pathname;

    if (pathname.startsWith("/api/")) {
      if (pathname !== "/api/health" && !checkApiRateLimit(req)) {
        res.setHeader("Retry-After", "60");
        sendJson(res, 429, { error: "Rate limit exceeded. Retry in 60 seconds." });
        return;
      }
      await handleApiRequest(req, res, parsedUrl);
      return;
    }

    if (req.method !== "GET" && req.method !== "HEAD") {
      sendJson(res, 405, { error: "Method not allowed" });
      return;
    }

    if (pathname === "/" || pathname === "/index.html") {
      const htmlBuf = getInjectedAppHtml();
      res.writeHead(200, {
        "Content-Type": "text/html; charset=utf-8",
        "Content-Length": htmlBuf.length,
        "Cache-Control": "no-cache",
        "X-Content-Type-Options": "nosniff",
        "X-Frame-Options": "SAMEORIGIN",
        "Referrer-Policy": "strict-origin-when-cross-origin"
      });
      res.end(req.method === "HEAD" ? undefined : htmlBuf);
      return;
    }

    const safeRel = path.normalize(pathname).replace(/^(\.\.(\/|\\|$))+/, "").replace(/^[/\\]+/, "");
    const filePath = path.join(distDir, safeRel);
    if (!filePath.startsWith(distDir) || !fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not found");
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const mime = MIME_TYPES[ext] || "application/octet-stream";
    const buf = fs.readFileSync(filePath);
    const cacheHdr = ext === ".woff2"
      ? "public, max-age=31536000, immutable"
      : (ext === ".webp" ? "public, max-age=86400" : "public, max-age=60");

    res.writeHead(200, {
      "Content-Type": mime,
      "Content-Length": buf.length,
      "Cache-Control": cacheHdr,
      "X-Content-Type-Options": "nosniff"
    });
    res.end(req.method === "HEAD" ? undefined : buf);
  } catch (err) {
    const code = Number(err && err.statusCode) || 500;
    sendJson(res, code, { error: String((err && err.message) || "Internal server error") });
  }
});

const PORT = Number(process.env.PORT) || 8080;
const HOST = process.env.K_SERVICE ? "0.0.0.0" : "127.0.0.1";

server.listen(PORT, HOST, () => {
  console.log(`ParcelCraft web studio listening at http://localhost:${PORT}`);
});
