/**
 * metro.config.js — the app's Metro extension (A14-08, 002-app-world-class).
 *
 * THE ONE OVERRIDE: `getPolyfills` drops `expo/virtual/streams.js` — the
 * web-streams-polyfill (151 KB minified JS) the Expo CLI appends to EVERY
 * native bundle unconditionally (@expo/cli withMetroMultiPlatform.js).
 * This app has ZERO Streams-API consumers:
 *   · the AI SSE stream rides XHR incremental responseText
 *     (features/ai/stream.ts — the documented RN primitive), never
 *     ReadableStream;
 *   · data fetching rides RN fetch (api/client.ts) — no response body
 *     streaming;
 *   · no library in the graph requires ReadableStream/TransformStream
 *     at runtime (the a14 net scans).
 *
 * THE CAVEAT (pinned by the a14 law net): if expo/fetch or any streaming
 * consumer lands in the graph, THIS OVERRIDE MUST RESTORE THE POLYFILL —
 * a missing ReadableStream at runtime is a crash, and the net fails the
 * commit that brings the consumer without restoring the polyfill.
 *
 * Everything else stays the @expo/cli defaults (no other bundles config).
 */
const { getDefaultConfig } = require("@expo/metro-config");

const config = getDefaultConfig(__dirname);

const STREAMS_VIRTUAL = require.resolve("expo/virtual/streams.js");

/* WHY processModuleFilter and NOT getPolyfills: the @expo/cli appends
 * `expo/virtual/streams.js` to the polyfill list AFTER any config-level
 * override (withMetroMultiPlatform.js appends unconditionally), so a
 * getPolyfills filter never sees it. Metro's serializer-level
 * processModuleFilter runs at output assembly — a polyfill has NO
 * importers (it is entry-side required), so dropping the module is
 * clean: nothing in the graph can miss it. */
config.serializer.processModuleFilter = (module) => module.path !== STREAMS_VIRTUAL;

module.exports = config;
