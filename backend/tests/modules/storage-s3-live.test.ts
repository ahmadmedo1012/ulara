/**
 * Backend integration test — r167 (WS-1): the REAL S3Driver against a
 * REAL S3-protocol HTTP server.
 *
 * TD-13 (2026-12-11): the server is now an IN-PROCESS wire mock written
 * here (node:http, zero dependencies) — s3rver 3.7.1 is removed. It was
 * dev-only but dragged four advisories through its tree (busboy/dicer,
 * fast-xml-parser ×4); `npm audit --omit=dev` was already 0, and the
 * production gate never touched it. The mock speaks the SAME wire
 * conversation this file pins: path-style URLs, PUT/GET/HEAD, Range →
 * 206 + Content-Range, 404 → null, 416 InvalidRange, content-type
 * persistence, probe reachability, wrong-credential → 403.
 *
 * storage-s3-wire.test.ts pins the driver against a STUBBED fetch;
 * this file pins it against a server that actually answers HTTP verbs,
 * status codes and headers on a loopback socket (127.0.0.1:0, ephemeral),
 * driven through the REAL buildDriver factory with the mock's registered
 * dummy account ('S3RVER' — dummy value only, never real credentials).
 *
 * HONEST LIMIT (unchanged from the s3rver era): the mock parses the
 * AWS4-HMAC-SHA256 Authorization header and requires the REGISTERED
 * access key (unregistered keys get 403), but the v4 signature MATH is
 * NOT verified here — SigV4 acceptance stays proven where it lives: the
 * pinned vector (storage-sigv4.test.ts) + the operator upload smoke
 * (docs/12-deployment.md, storage section step 5).
 *
 * Skips gracefully (describe.skipIf) when the mock cannot start (e.g. a
 * sandbox that refuses the ephemeral-port bind) — the rest of the suite
 * is unaffected. With a healthy start the whole file runs in well under
 * a second: one local server, a handful of loopback round-trips.
 */
import { afterAll, describe, expect, it } from 'vitest';
import { createServer, type Server } from 'node:http';
import { buildDriver, probeStorage, type StorageDriver } from '../../src/lib/storage.js';

/** The mock's ONE registered dummy access key. */
const S3_ACCESS_KEY = 'S3RVER';

/**
 * Minimal in-process S3 wire server (replaces s3rver — TD-13). In-memory
 * object store; anonymous requests (no Authorization header) are accepted
 * exactly as s3rver did (its auth middleware ran only when a header was
 * present), which the WIRE-level assertions rely on. A present
 * Authorization header must carry the registered access key or gets
 * 403 InvalidAccessKeyId.
 */
async function startMiniS3(bucket: string): Promise<{ server: Server; baseUrl: string }> {
  const objects = new Map<string, { bytes: Buffer; contentType: string }>();

  const server = createServer((req, res) => {
    void (async () => {
      const url = new URL(req.url ?? '/', 'http://127.0.0.1');
      const prefix = `/${bucket}/`;
      if (!url.pathname.startsWith(prefix)) {
        res.writeHead(404, { 'content-type': 'application/xml' });
        res.end('<Error><Code>NoSuchBucket</Code></Error>');
        return;
      }
      const key = decodeURIComponent(url.pathname.slice(prefix.length));

      const auth = req.headers.authorization;
      if (auth) {
        const m = /Credential=([^/]+)\//.exec(auth);
        if (!m || m[1] !== S3_ACCESS_KEY) {
          res.writeHead(403, { 'content-type': 'application/xml' });
          res.end('<Error><Code>InvalidAccessKeyId</Code></Error>');
          return;
        }
      }

      const chunks: Buffer[] = [];
      for await (const chunk of req) chunks.push(Buffer.from(chunk));
      const body = Buffer.concat(chunks);

      if (req.method === 'PUT') {
        objects.set(key, {
          bytes: body,
          contentType: String(req.headers['content-type'] ?? 'application/octet-stream'),
        });
        res.writeHead(200, { etag: '"mini-s3"' });
        res.end();
        return;
      }

      const obj = objects.get(key);
      if (obj === undefined) {
        res.writeHead(404, { 'content-type': 'application/xml' });
        res.end('<Error><Code>NoSuchKey</Code></Error>');
        return;
      }

      if (req.method === 'HEAD') {
        res.writeHead(200, {
          'content-type': obj.contentType,
          'content-length': String(obj.bytes.length),
        });
        res.end();
        return;
      }

      if (req.method === 'GET') {
        const range = req.headers.range;
        if (typeof range === 'string') {
          const m = /bytes=(\d*)-(\d*)/.exec(range);
          const start = m && m[1] ? Number(m[1]) : 0;
          const endWanted = m && m[2] ? Number(m[2]) : obj.bytes.length - 1;
          if (start >= obj.bytes.length) {
            res.writeHead(416, {
              'content-range': `bytes */${obj.bytes.length}`,
              'content-type': 'application/xml',
            });
            res.end('<Error><Code>InvalidRange</Code></Error>');
            return;
          }
          const end = Math.min(endWanted, obj.bytes.length - 1);
          res.writeHead(206, {
            'content-range': `bytes ${start}-${end}/${obj.bytes.length}`,
            'content-length': String(end - start + 1),
            'content-type': obj.contentType,
          });
          res.end(obj.bytes.subarray(start, end + 1));
          return;
        }
        res.writeHead(200, {
          'content-type': obj.contentType,
          'content-length': String(obj.bytes.length),
        });
        res.end(obj.bytes);
        return;
      }

      res.writeHead(405);
      res.end();
    })().catch(() => {
      res.writeHead(500);
      res.end();
    });
  });

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const addr = server.address();
  const port = typeof addr === 'object' && addr !== null ? addr.port : 0;
  return { server, baseUrl: `http://127.0.0.1:${port}` };
}

// ── Boot the live server BEFORE collection (skipIf must know) ──────
let mini: { server: Server; baseUrl: string } | null = null;
let driver: StorageDriver | null = null;
let baseUrl: string | null = null;

try {
  mini = await startMiniS3('ulara-files');
  baseUrl = mini.baseUrl;
  // The REAL factory path (not `new S3Driver`): env slice → buildDriver.
  driver = buildDriver({
    STORAGE_DRIVER: 's3',
    S3_ENDPOINT: baseUrl,
    S3_REGION: 'auto',
    S3_BUCKET: 'ulara-files',
    S3_ACCESS_KEY_ID: S3_ACCESS_KEY, // the mock's registered dummy account
    S3_SECRET_ACCESS_KEY: S3_ACCESS_KEY,
  });
} catch {
  // Port bind refused: every test below skips — an honest skip, never a
  // silent pass.
  mini = null;
  driver = null;
  baseUrl = null;
}

afterAll(async () => {
  if (mini !== null) {
    // Idle keep-alive sockets (undici) would make close() wait out the
    // connection TTL and slow the suite — drop them first.
    mini.server.closeAllConnections?.();
    await Promise.race([
      new Promise<void>((resolve) => mini!.server.close(() => resolve())),
      new Promise<void>((resolve) => setTimeout(resolve, 2_000)),
    ]);
  }
});

/** One unique key per test — no inter-test coupling through the store. */
let keyCounter = 0;
const nextKey = () => `papers/cku5c2x9p0live${String(++keyCounter).padStart(3, '0')}.pdf`;

/** Binary PDF-shaped payload with high-bit bytes (catches encoding bugs). */
const PDF_BYTES = Buffer.from('%PDF-1.7\nlive mini-s3 round-trip payload \u00ff\u00fe\u00fd', 'latin1');

/**
 * Unsigned raw request straight to the store — the mock accepts anonymous
 * requests (its auth gate runs only when an Authorization header is
 * present), which is exactly what the WIRE-level assertions need: they
 * pin what the SERVER answered, independently of the driver.
 */
const rawFetch = (path: string, init: RequestInit = {}) => fetch(`${baseUrl}${path}`, init);

// ── The live protocol conversation ─────────────────────────────────

describe.skipIf(driver === null)('S3Driver × the in-process S3 wire mock — the real wire protocol (r167)', () => {
  it('put → stat → get is byte-identical through the real factory-built driver', async () => {
    const key = nextKey();

    await driver!.put(key, PDF_BYTES); // resolves only on a real 2xx

    const info = await driver!.stat(key); // a real HEAD
    expect(info).toEqual({ size: PDF_BYTES.length });

    const got = await driver!.get(key); // a real GET
    expect(got).not.toBeNull();
    expect(got!.equals(PDF_BYTES)).toBe(true);
  });

  it('a real 206 ranged GET answers Content-Range + Content-Length, and the driver returns exactly those bytes', async () => {
    const key = nextKey();
    await driver!.put(key, PDF_BYTES);

    // The wire: the server itself honors the Range header with 206.
    const start = 2;
    const end = 11;
    const wire = await rawFetch(`/ulara-files/${key}`, { headers: { range: `bytes=${start}-${end}` } });
    expect(wire.status).toBe(206);
    expect(wire.headers.get('content-range')).toBe(`bytes ${start}-${end}/${PDF_BYTES.length}`);
    expect(wire.headers.get('content-length')).toBe(String(end - start + 1));
    expect(Buffer.from(await wire.arrayBuffer()).equals(PDF_BYTES.subarray(start, end + 1))).toBe(true);

    // The driver: consumes the same 206 answer verbatim.
    const slice = await driver!.getRange(key, start, end);
    expect(slice).not.toBeNull();
    expect(slice!.equals(PDF_BYTES.subarray(start, end + 1))).toBe(true);
  });

  it('a really missing key answers 404 on the wire and null through the driver (get + stat)', async () => {
    const key = nextKey(); // never written

    const wire = await rawFetch(`/ulara-files/${key}`);
    expect(wire.status).toBe(404);

    await expect(driver!.get(key)).resolves.toBeNull();
    await expect(driver!.stat(key)).resolves.toBeNull();
  });

  it('content-type persists as application/pdf (the r166d signed header, against a real store)', async () => {
    const key = nextKey();
    await driver!.put(key, PDF_BYTES);

    const head = await rawFetch(`/ulara-files/${key}`, { method: 'HEAD' });
    expect(head.status).toBe(200);
    expect(head.headers.get('content-type')).toBe('application/pdf');
    expect(head.headers.get('content-length')).toBe(String(PDF_BYTES.length));

    const got = await rawFetch(`/ulara-files/${key}`);
    expect(got.headers.get('content-type')).toBe('application/pdf');
  });

  it('probeStorage answers ok:true against the live store (404 on the probe key is still an answer)', async () => {
    // papers/probe.pdf was never written — the store's 404 IS the proof
    // the transport + signing path work (the r166d probe contract).
    await expect(probeStorage(driver!)).resolves.toEqual({ ok: true });
  });

  it('unsatisfiable range: the store answers 416 InvalidRange on the wire; the driver throws with the status (honest non-2xx mapping)', async () => {
    const key = nextKey();
    await driver!.put(key, PDF_BYTES);

    // The wire: a range starting past EOF is 416 with the size named.
    const start = PDF_BYTES.length + 10;
    const wire = await rawFetch(`/ulara-files/${key}`, { headers: { range: `bytes=${start}-999` } });
    expect(wire.status).toBe(416);
    expect(Buffer.from(await wire.arrayBuffer()).toString('latin1')).toContain('InvalidRange');

    // The driver: non-404 non-2xx maps to a THROW carrying the status —
    // the serving route decides 416 semantics BEFORE consulting storage
    // (pinned in files-serving.test.ts), so this is the honest boundary.
    await expect(driver!.getRange(key, start, start + 10)).rejects.toThrow(
      `S3 ranged GET failed for key ${key} with status 416`,
    );
  });

  it('WRONG credentials → the store refuses (403) and probeStorage folds it into ok:false — the truthfulness closure, live', async () => {
    // The exact scenario /owner/system used to lie green about: s3
    // configured, store reachable, credentials REJECTED. A real driver
    // with an unregistered access key gets 403 InvalidAccessKeyId from
    // the store, and the probe must report unreachable (the
    // reachable:false the System page now paints honestly).
    const wrongCreds = buildDriver({
      STORAGE_DRIVER: 's3',
      S3_ENDPOINT: baseUrl!,
      S3_REGION: 'auto',
      S3_BUCKET: 'ulara-files',
      S3_ACCESS_KEY_ID: 'wrong-key-live-test', // unregistered → 403
      S3_SECRET_ACCESS_KEY: S3_ACCESS_KEY,
    });

    // The signed (well-formed) request with the unknown key: the store's
    // refusal surfaces in the driver's honest error mapping.
    const key = nextKey();
    const err = (await wrongCreds.stat(key).catch((e: unknown) => e)) as Error;
    expect(err).toBeInstanceOf(Error);
    expect(err.message).toBe(`S3 HEAD failed for key ${key} with status 403`);

    const probe = await probeStorage(wrongCreds);
    expect(probe.ok).toBe(false);
    expect(probe.detail).toContain('403');
  });
});