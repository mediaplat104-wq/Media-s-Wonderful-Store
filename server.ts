import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';
import express, { Request, Response } from 'express';
import fs from 'fs';
import net from 'net';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config();

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      timeout: 22_000,
      retryOptions: { attempts: 1 },
      headers: { 'User-Agent': 'aistudio-build' },
    },
  });
}

const PRIMARY_TEXT_MODEL = 'gemini-4-hydrogen';
const FALLBACK_TEXT_MODEL = 'gemini-3.5-flash-lite';
let primaryQuotaCooldownUntil = 0;

function sleepMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getErrorText(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === 'string') return err;
  try {
    return JSON.stringify(err);
  } catch {
    return 'AI request failed';
  }
}

function isTransientGeminiError(err: unknown): boolean {
  const msg = getErrorText(err);
  return /\b(503|502|500|429)\b|UNAVAILABLE|RESOURCE_EXHAUSTED|high demand|overloaded|temporarily unavailable|timed out|ECONNRESET|ETIMEDOUT/i.test(
    msg
  );
}

function isQuotaExhaustedError(err: unknown): boolean {
  const msg = getErrorText(err);
  return /RESOURCE_EXHAUSTED|\b429\b|Rate limit exceeded/i.test(msg);
}

function buildTextModelAttempts(): Array<{ model: string; delayMs: number; isFallback: boolean }> {
  if (Date.now() < primaryQuotaCooldownUntil) {
    return [
      { model: FALLBACK_TEXT_MODEL, delayMs: 0, isFallback: true },
      { model: FALLBACK_TEXT_MODEL, delayMs: 250, isFallback: true },
      { model: FALLBACK_TEXT_MODEL, delayMs: 500, isFallback: true },
      { model: FALLBACK_TEXT_MODEL, delayMs: 800, isFallback: true },
      { model: FALLBACK_TEXT_MODEL, delayMs: 1200, isFallback: true },
      { model: FALLBACK_TEXT_MODEL, delayMs: 1600, isFallback: true },
    ];
  }
  return [
    { model: PRIMARY_TEXT_MODEL, delayMs: 0, isFallback: false },
    { model: PRIMARY_TEXT_MODEL, delayMs: 400, isFallback: false },
    { model: FALLBACK_TEXT_MODEL, delayMs: 200, isFallback: true },
    { model: FALLBACK_TEXT_MODEL, delayMs: 450, isFallback: true },
    { model: FALLBACK_TEXT_MODEL, delayMs: 800, isFallback: true },
    { model: FALLBACK_TEXT_MODEL, delayMs: 1200, isFallback: true },
    { model: FALLBACK_TEXT_MODEL, delayMs: 1600, isFallback: true },
  ];
}

function extractJsonFromOutput<T>(rawText?: string): T {
  const trimmed = (rawText || '').trim();
  if (!trimmed) return {} as T;
  const unfenced = trimmed
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  try {
    return JSON.parse(unfenced) as T;
  } catch {
    const start = unfenced.indexOf('{');
    const end = unfenced.lastIndexOf('}');
    if (start >= 0 && end > start) {
      return JSON.parse(unfenced.slice(start, end + 1)) as T;
    }
    return {} as T;
  }
}

function formatGeminiError(err: unknown): string {
  const rawMessage = getErrorText(err);
  if (/PERMISSION_DENIED|API_KEY_INVALID|403|401/i.test(rawMessage)) {
    return 'Gemini API key permission or validation error. Please check your key in Settings > Secrets.';
  }
  if (/\b503\b|UNAVAILABLE|high demand|overloaded|temporarily unavailable/i.test(rawMessage)) {
    return 'AI service is temporarily experiencing high demand. Please retry in a few seconds.';
  }
  if (/RESOURCE_EXHAUSTED|\b429\b/i.test(rawMessage)) {
    return 'Rate limit or quota reached for the Gemini API key. Please wait a moment or check quota in Settings > Secrets.';
  }
  return rawMessage || 'AI request failed';
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs?: number): Promise<T> {
  if (!timeoutMs || timeoutMs <= 0) return promise;
  return Promise.race([
    promise,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('AI request timed out')), timeoutMs)
    ),
  ]);
}

type InteractionContentInput =
  | string
  | Array<{ type: 'text'; text: string } | { type: 'image'; mime_type: string; data: string }>;

function parseImageDataUrl(raw?: unknown): { mime_type: string; data: string } | null {
  if (typeof raw !== 'string') return null;
  const match = raw.match(/^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,([A-Za-z0-9+/=]+)$/i);
  if (!match) return null;
  const mime = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
  return { mime_type: mime, data: match[2] };
}

async function createInteractionWithFallback(
  ai: GoogleGenAI,
  params: {
    input: InteractionContentInput;
    system_instruction?: string;
    thinkingLevel?: 'low' | 'medium' | 'high';
    tools?: Array<{ type: 'google_search' }>;
    response_format?: {
      type: 'text';
      mime_type: 'application/json';
      schema: Record<string, unknown>;
    };
    timeoutMs?: number;
  }
) {
  const attempts = buildTextModelAttempts();
  const perAttemptTimeout = Math.max(params.timeoutMs ?? 16_000, 16_000);

  let lastErr: unknown;
  let fallbackCount = 0;
  for (let i = 0; i < attempts.length; i += 1) {
    const attempt = attempts[i];
    if (attempt.isFallback) fallbackCount += 1;
    const shouldSkipDelay =
      attempt.isFallback &&
      i > 0 &&
      attempts[i - 1]?.model === PRIMARY_TEXT_MODEL &&
      Date.now() < primaryQuotaCooldownUntil;
    if (attempt.delayMs > 0 && !shouldSkipDelay) {
      await sleepMs(attempt.delayMs);
    }

    // On fallback after the first schema-constrained attempt, switch to plain JSON prompt
    // to avoid constrained-decoding 503 spikes on flash-lite.
    const dropSchemaConstraint = Boolean(params.response_format && attempt.isFallback && fallbackCount >= 2);
    const effectiveSystemInstruction = dropSchemaConstraint
      ? `${params.system_instruction ? `${params.system_instruction}\n\n` : ''}Return ONLY valid raw JSON (no markdown code fences) matching this JSON Schema:\n${JSON.stringify(params.response_format?.schema)}`
      : params.system_instruction;

    try {
      const call = ai.interactions.create(
        {
          model: attempt.model,
          input: params.input,
          ...(effectiveSystemInstruction ? { system_instruction: effectiveSystemInstruction } : {}),
          ...(!attempt.isFallback && params.thinkingLevel
            ? { generation_config: { thinking_level: params.thinkingLevel } }
            : {}),
          ...(params.tools && !attempt.isFallback ? { tools: params.tools } : {}),
          ...(params.response_format && !dropSchemaConstraint
            ? { response_format: params.response_format }
            : {}),
          store: false,
        },
        { maxRetries: 0, timeout: perAttemptTimeout }
      );
      return await withTimeout(call, perAttemptTimeout);
    } catch (err) {
      lastErr = err;
      if (!isTransientGeminiError(err)) {
        throw err;
      }
      if (!attempt.isFallback && isQuotaExhaustedError(err)) {
        primaryQuotaCooldownUntil = Date.now() + 5 * 60_000;
        while (i + 1 < attempts.length && !attempts[i + 1].isFallback) {
          i += 1;
        }
      }
    }
  }
  throw lastErr;
}

async function fetchPageContextText(target: URL): Promise<string> {
  try {
    const { response: upstream } = await fetchWithRedirects(target, 3);
    const contentType = upstream.headers.get('content-type') || '';
    if (!contentType.includes('text/html') && !contentType.includes('text/plain')) {
      return '';
    }
    const html = await upstream.text();
    const cleaned = html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ');
    return stripTags(cleaned).slice(0, 6000);
  } catch {
    return '';
  }
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = 3000;
const isProduction = process.env.NODE_ENV === 'production';

// SSRF guard: allow only public http/https URLs
function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    if (parts[0] === 10) return true;
    if (parts[0] === 127) return true;
    if (parts[0] === 0) return true;
    if (parts[0] === 169 && parts[1] === 254) return true;
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
    if (parts[0] === 100 && parts[1] >= 64 && parts[1] <= 127) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const lower = ip.toLowerCase();
    return (
      lower === '::1' ||
      lower === '::' ||
      lower.startsWith('fc') ||
      lower.startsWith('fd') ||
      lower.startsWith('fe80')
    );
  }
  return false;
}

function validateExternalUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    const hostname = parsed.hostname.toLowerCase();
    if (
      hostname === 'localhost' ||
      hostname.endsWith('.localhost') ||
      hostname.endsWith('.local') ||
      hostname.endsWith('.internal') ||
      isPrivateIp(hostname)
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_m, dec) => String.fromCharCode(Number(dec)));
}

function stripTags(html: string): string {
  return decodeHtmlEntities(html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
}

function escapeHtmlAttr(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

interface SearchResultItem {
  title: string;
  url: string;
  snippet: string;
  domain: string;
  source: string;
}

async function fetchDuckDuckGoResults(query: string): Promise<SearchResultItem[]> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);
  try {
    const res = await fetch(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      signal: controller.signal,
    });
    if (!res.ok) return [];
    const html = await res.text();
    const results: SearchResultItem[] = [];

    // Parse DDG HTML result blocks
    const anchorRegex = /<a[^>]*class="[^"]*result__a[^"]*"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
    const snippetRegex = /<a[^>]*class="[^"]*result__snippet[^"]*"[^>]*>([\s\S]*?)<\/a>/gi;

    const anchors: Array<{ href: string; title: string }> = [];
    let match: RegExpExecArray | null;
    while ((match = anchorRegex.exec(html)) !== null && anchors.length < 12) {
      let href = decodeHtmlEntities(match[1]);
      if (href.startsWith('//')) href = `https:${href}`;
      if (href.includes('duckduckgo.com/l/?')) {
        try {
          const u = new URL(href);
          const uddg = u.searchParams.get('uddg');
          if (uddg) href = uddg;
        } catch {
          // keep href
        }
      }
      const valid = validateExternalUrl(href);
      if (valid) {
        anchors.push({ href: valid.toString(), title: stripTags(match[2]) });
      }
    }

    const snippets: string[] = [];
    while ((match = snippetRegex.exec(html)) !== null && snippets.length < 12) {
      snippets.push(stripTags(match[1]));
    }

    for (let i = 0; i < anchors.length; i++) {
      const a = anchors[i];
      try {
        const domain = new URL(a.href).hostname.replace(/^www\./, '');
        results.push({
          title: a.title || domain,
          url: a.href,
          snippet: snippets[i] || `Visit ${domain}`,
          domain,
          source: 'Web',
        });
      } catch {
        // skip
      }
    }
    return results;
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchWikipediaResults(query: string): Promise<SearchResultItem[]> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const apiUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
      query
    )}&format=json&srlimit=6&utf8=1`;
    const res = await fetch(apiUrl, {
      headers: {
        'User-Agent': 'VeloBrowser/1.0 (https://velo-browser.local)',
      },
      signal: controller.signal,
    });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      query?: {
        search?: Array<{ title: string; snippet: string; pageid: number }>;
      };
    };
    const items = data.query?.search ?? [];
    return items.map((item) => {
      const pageUrl = `https://en.wikipedia.org/wiki/${encodeURIComponent(item.title.replace(/ /g, '_'))}`;
      return {
        title: `${item.title} — Wikipedia`,
        url: pageUrl,
        snippet: stripTags(item.snippet),
        domain: 'en.wikipedia.org',
        source: 'Wikipedia',
      };
    });
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

interface ServerBlockedEntry {
  id: string;
  category: 'ad' | 'tracker' | 'malicious';
  host: string;
  rule: string;
  url: string;
  timestamp: number;
}

const BLOCK_RULES: Array<{
  pattern: string;
  category: 'ad' | 'tracker' | 'malicious';
  label: string;
}> = [
  {
    pattern: '(coinhive|cryptoloot|coin-hive|jsecoin|minero\\.cc|webminepool)',
    category: 'malicious',
    label: 'Cryptominer Script',
  },
  {
    pattern: '(popads\\.net|popcash\\.net|propellerads|exoclick|juicyads|adsterra|clickadu|trafficjunky)',
    category: 'malicious',
    label: 'Malvertising Network',
  },
  {
    pattern: '(fingerprintjs|fpjs\\.io|iovation|threatmetrix)',
    category: 'malicious',
    label: 'Browser Fingerprinting',
  },
  {
    pattern: '(doubleclick\\.net|googlesyndication\\.com|googleadservices\\.com|adservice\\.google)',
    category: 'ad',
    label: 'Google Ad Network',
  },
  {
    pattern: '(taboola\\.com|outbrain\\.com|criteo\\.|pubmatic\\.com|rubiconproject\\.com|adnxs\\.com)',
    category: 'ad',
    label: 'Programmatic Ad Exchange',
  },
  {
    pattern:
      '(amazon-adsystem\\.com|adsafeprotected\\.com|moatads\\.com|adroll\\.com|bidswitch\\.net|mediavine\\.com|adthrive\\.com|openx\\.net|casalemedia\\.com|advertising\\.com)',
    category: 'ad',
    label: 'Display Ad Network',
  },
  {
    pattern: '(\\/ads\\/|\\/adserver|pagead2\\.|adsystem\\.)',
    category: 'ad',
    label: 'Ad Delivery Resource',
  },
  {
    pattern: '(googletagmanager\\.com|google-analytics\\.com|analytics\\.google\\.com|gtag\\/js)',
    category: 'tracker',
    label: 'Google Analytics / GTM',
  },
  {
    pattern: '(facebook\\.net|connect\\.facebook\\.net|tr\\?id=|pixel\\.facebook)',
    category: 'tracker',
    label: 'Meta Tracking Pixel',
  },
  {
    pattern:
      '(hotjar\\.com|mixpanel\\.com|segment\\.(com|io)|amplitude\\.com|fullstory\\.com|clarity\\.ms|heapanalytics\\.com)',
    category: 'tracker',
    label: 'Session & Behavior Tracker',
  },
  {
    pattern:
      '(scorecardresearch\\.com|quantserve\\.com|omtrdc\\.net|chartbeat\\.|nr-data\\.net|newrelic\\.com|px\\.ads\\.linkedin\\.com|bat\\.bing\\.com|tiktok\\.com\\/i18n\\/pixel)',
    category: 'tracker',
    label: 'Cross-Site Telemetry',
  },
];

const COMPILED_BLOCK_RULES = BLOCK_RULES.map((rule) => ({
  ...rule,
  regex: new RegExp(rule.pattern, 'i'),
}));

function classifyBlockedUrl(rawUrl: string, baseUrl: string): ServerBlockedEntry | null {
  try {
    const resolved = new URL(rawUrl, baseUrl);
    if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') return null;
    const href = resolved.toString();
    for (const rule of COMPILED_BLOCK_RULES) {
      if (rule.regex.test(href)) {
        return {
          id: `blk-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          category: rule.category,
          host: resolved.hostname.replace(/^www\./, ''),
          rule: rule.label,
          url: href,
          timestamp: Date.now(),
        };
      }
    }
    return null;
  } catch {
    return null;
  }
}

function stripBlockedHtmlResources(
  html: string,
  baseUrl: string
): { html: string; blocked: ServerBlockedEntry[] } {
  const blocked: ServerBlockedEntry[] = [];
  let pageHost = 'site';
  try {
    pageHost = new URL(baseUrl).hostname.replace(/^www\./, '');
  } catch {
    // ignore
  }

  let cleaned = html.replace(
    /<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*>[\s\S]*?<\/script>/gi,
    (full, src: string) => {
      const hit = classifyBlockedUrl(src, baseUrl);
      if (hit) {
        blocked.push(hit);
        return '';
      }
      return full;
    }
  );

  cleaned = cleaned.replace(
    /<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi,
    (full, body: string) => {
      if (/coinhive|cryptoloot|fingerprintjs/i.test(body)) {
        blocked.push({
          id: `blk-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          category: 'malicious',
          host: pageHost,
          rule: 'Inline Malicious Script',
          url: baseUrl,
          timestamp: Date.now(),
        });
        return '';
      }
      if (/googletagmanager\.com|google-analytics\.com|\bfbq\s*\(|\b_gaq\.push|\bhj\s*\(/i.test(body)) {
        blocked.push({
          id: `blk-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          category: 'tracker',
          host: pageHost,
          rule: 'Inline Analytics Beacon',
          url: baseUrl,
          timestamp: Date.now(),
        });
        return '';
      }
      return full;
    }
  );

  cleaned = cleaned.replace(
    /<iframe\b[^>]*\bsrc=["']([^"']+)["'][^>]*>(?:[\s\S]*?<\/iframe>)?/gi,
    (full, src: string) => {
      const hit = classifyBlockedUrl(src, baseUrl);
      if (hit) {
        blocked.push(hit);
        return '';
      }
      return full;
    }
  );

  cleaned = cleaned.replace(/<img\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi, (full, src: string) => {
    const hit = classifyBlockedUrl(src, baseUrl);
    if (hit) {
      blocked.push(hit);
      return '';
    }
    return full;
  });

  cleaned = cleaned.replace(/<link\b[^>]*\bhref=["']([^"']+)["'][^>]*>/gi, (full, href: string) => {
    const hit = classifyBlockedUrl(href, baseUrl);
    if (hit) {
      blocked.push(hit);
      return '';
    }
    return full;
  });

  return { html: cleaned, blocked };
}

function isGoogleDomain(hostname: string): boolean {
  return /^(www\.|encrypted\.|ipv4\.|ipv6\.)?google\.[a-z.]{2,}$/i.test(hostname);
}

function renderGoogleProxyPage(
  query: string,
  results: SearchResultItem[],
  targetUrl: string,
  tabId: string,
  adblock: boolean
): string {
  const safeQuery = escapeHtmlAttr(query);
  const bridge = buildBridgeScript(targetUrl, tabId, adblock, []);
  const resultsHtml = results.length
    ? results
        .map(
          (r) => `
      <div class="result">
        <div class="domain">${escapeHtmlAttr(r.domain)} &middot; ${escapeHtmlAttr(r.source)}</div>
        <a class="title" href="${escapeHtmlAttr(r.url)}">${escapeHtmlAttr(r.title)}</a>
        <p class="snippet">${escapeHtmlAttr(r.snippet)}</p>
      </div>`
        )
        .join('')
    : `<div class="empty">No web results returned for "${safeQuery}". Try refining your query.</div>`;

  if (!query) {
    return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Google</title>
  ${bridge}
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; font-family: Arial, Helvetica, sans-serif; background: #fff; color: #202124; min-height: 100vh; display: flex; flex-direction: column; }
    header { display: flex; justify-content: flex-end; align-items: center; gap: 18px; padding: 16px 24px; font-size: 13px; }
    header a { color: #202124; text-decoration: none; }
    header a:hover { text-decoration: underline; }
    main { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 24px 16px 80px; }
    .wordmark { font-size: clamp(48px, 8vw, 84px); font-weight: 600; letter-spacing: -2px; margin-bottom: 26px; user-select: none; }
    .g1 { color: #4285F4; } .g2 { color: #EA4335; } .g3 { color: #FBBC05; } .g4 { color: #4285F4; } .g5 { color: #34A853; } .g6 { color: #EA4335; }
    form { width: 100%; max-width: 584px; }
    .search-box { display: flex; align-items: center; gap: 12px; width: 100%; height: 46px; padding: 0 18px; border: 1px solid #dfe1e5; border-radius: 24px; background: #fff; transition: box-shadow 0.15s; }
    .search-box:hover, .search-box:focus-within { box-shadow: 0 1px 6px rgba(32,33,36,0.22); border-color: rgba(223,225,229,0); }
    .search-box input { flex: 1; border: none; outline: none; font-size: 16px; color: #202124; background: transparent; }
    .actions { display: flex; justify-content: center; gap: 12px; margin-top: 24px; }
    .btn { background: #f8f9fa; border: 1px solid #f8f9fa; border-radius: 4px; color: #3c4043; font-size: 14px; padding: 0 16px; height: 36px; cursor: pointer; }
    .btn:hover { border-color: #dadce0; box-shadow: 0 1px 1px rgba(0,0,0,0.1); }
    footer { background: #f2f2f2; color: #70757a; font-size: 13px; padding: 14px 28px; display: flex; flex-wrap: wrap; justify-content: space-between; gap: 12px; border-top: 1px solid #dadce0; }
    footer a { color: #70757a; text-decoration: none; margin-right: 18px; }
    footer a:hover { text-decoration: underline; }
  </style>
</head>
<body>
  <header>
    <a href="https://news.google.com">News</a>
    <a href="https://en.wikipedia.org">Wikipedia</a>
    <a href="https://www.openstreetmap.org">Maps</a>
  </header>
  <main>
    <div class="wordmark" aria-label="Google">
      <span class="g1">G</span><span class="g2">o</span><span class="g3">o</span><span class="g4">g</span><span class="g5">l</span><span class="g6">e</span>
    </div>
    <form action="https://www.google.com/search" method="GET">
      <div class="search-box">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#9aa0a6" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
        <input type="text" name="q" placeholder="Search Google or type a URL" autofocus autocomplete="off" />
      </div>
      <div class="actions">
        <button class="btn" type="submit">Google Search</button>
        <button class="btn" type="submit" onclick="var i=this.form.q; if(!i.value) i.value='Wikipedia featured article';">I'm Feeling Lucky</button>
      </div>
    </form>
  </main>
  <footer>
    <div>
      <a href="https://about.google/">About</a>
      <a href="https://policies.google.com/privacy">Privacy</a>
      <a href="https://policies.google.com/terms">Terms</a>
    </div>
    <div>Rendered safely via Velo Smart Proxy</div>
  </footer>
</body>
</html>`;
  }

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeQuery} - Google Search</title>
  ${bridge}
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; font-family: Arial, Helvetica, sans-serif; background: #fff; color: #202124; }
    .topbar { display: flex; flex-wrap: wrap; align-items: center; gap: 20px; padding: 18px 28px; border-bottom: 1px solid #ebebeb; }
    .logo { font-size: 24px; font-weight: 600; text-decoration: none; letter-spacing: -0.5px; }
    .g1 { color: #4285F4; } .g2 { color: #EA4335; } .g3 { color: #FBBC05; } .g4 { color: #4285F4; } .g5 { color: #34A853; } .g6 { color: #EA4335; }
    form { flex: 1; min-width: 240px; max-width: 640px; }
    .search-box { display: flex; align-items: center; gap: 10px; height: 42px; padding: 0 16px; border: 1px solid #dfe1e5; border-radius: 24px; box-shadow: 0 1px 4px rgba(32,33,36,0.1); }
    .search-box input { flex: 1; border: none; outline: none; font-size: 15px; color: #202124; }
    .search-box button { background: none; border: none; color: #4285F4; font-weight: 600; cursor: pointer; font-size: 13px; }
    .container { max-width: 720px; padding: 20px 28px 60px; }
    .meta { font-size: 12px; color: #70757a; margin-bottom: 20px; }
    .result { margin-bottom: 26px; }
    .domain { font-size: 12px; color: #4d5156; margin-bottom: 4px; }
    .title { font-size: 19px; color: #1a0dab; text-decoration: none; line-height: 1.3; display: inline-block; margin-bottom: 4px; }
    .title:hover { text-decoration: underline; }
    .snippet { margin: 0; font-size: 14px; color: #4d5156; line-height: 1.55; }
    .empty { padding: 28px; border: 1px solid #dadce0; border-radius: 12px; color: #4d5156; font-size: 14px; }
  </style>
</head>
<body>
  <div class="topbar">
    <a class="logo" href="https://www.google.com">
      <span class="g1">G</span><span class="g2">o</span><span class="g3">o</span><span class="g4">g</span><span class="g5">l</span><span class="g6">e</span>
    </a>
    <form action="https://www.google.com/search" method="GET">
      <div class="search-box">
        <input type="text" name="q" value="${safeQuery}" autocomplete="off" />
        <button type="submit">Search</button>
      </div>
    </form>
  </div>
  <main class="container">
    <div class="meta">Showing ${results.length} live web results for "${safeQuery}"</div>
    ${resultsHtml}
  </main>
</body>
</html>`;
}

function buildBridgeScript(
  targetUrl: string,
  tabId: string,
  adblock: boolean,
  initialBlocked: ServerBlockedEntry[] = []
): string {
  const safeUrl = JSON.stringify(targetUrl);
  const safeTabId = JSON.stringify(tabId);
  const safeRules = JSON.stringify(BLOCK_RULES);
  const safeInitialBlocked = JSON.stringify(initialBlocked);
  return `
<script data-velo-bridge="true">
(function() {
  var CURRENT_URL = ${safeUrl};
  var TAB_ID = ${safeTabId};
  var ADBLOCK_ENABLED = ${adblock ? 'true' : 'false'};
  var INITIAL_BLOCKED = ${safeInitialBlocked};
  var INITIAL_SENT = false;
  var RAW_RULES = ${safeRules};
  var COMPILED_RULES = [];
  for (var rIdx = 0; rIdx < RAW_RULES.length; rIdx++) {
    try {
      COMPILED_RULES.push({
        regex: new RegExp(RAW_RULES[rIdx].pattern, 'i'),
        category: RAW_RULES[rIdx].category,
        label: RAW_RULES[rIdx].label
      });
    } catch (e) {}
  }
  var IS_MUTED = false;
  var LAST_PLAYING = null;
  var LAST_HAS_MEDIA = null;
  function notify(type, payload) {
    try {
      window.parent.postMessage({ source: 'velo-proxy', tabId: TAB_ID, type: type, payload: payload }, '*');
    } catch (e) {}
  }
  function matchBlockedRule(rawUrl) {
    if (!ADBLOCK_ENABLED || !rawUrl || typeof rawUrl !== 'string') return null;
    try {
      var resolved = new URL(rawUrl, CURRENT_URL);
      if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') return null;
      var href = resolved.toString();
      for (var i = 0; i < COMPILED_RULES.length; i++) {
        if (COMPILED_RULES[i].regex.test(href)) {
          return {
            id: 'rt-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7),
            category: COMPILED_RULES[i].category,
            host: resolved.hostname.replace(/^www\\./, ''),
            rule: COMPILED_RULES[i].label,
            url: href,
            timestamp: Date.now()
          };
        }
      }
    } catch (e) {}
    return null;
  }
  function emitInitialBlocked() {
    if (INITIAL_SENT) return;
    INITIAL_SENT = true;
    notify('blocked', { items: INITIAL_BLOCKED, reset: true });
  }
  function applyMuteState() {
    try {
      var media = document.querySelectorAll('audio, video');
      for (var i = 0; i < media.length; i++) {
        media[i].muted = IS_MUTED;
      }
    } catch (e) {}
  }
  function checkMediaState() {
    try {
      var media = document.querySelectorAll('audio, video');
      var hasMedia = media.length > 0;
      var anyPlaying = false;
      for (var i = 0; i < media.length; i++) {
        var el = media[i];
        if (!el.paused && !el.ended && el.readyState > 0) {
          anyPlaying = true;
          break;
        }
      }
      if (anyPlaying !== LAST_PLAYING || hasMedia !== LAST_HAS_MEDIA) {
        LAST_PLAYING = anyPlaying;
        LAST_HAS_MEDIA = hasMedia;
        notify('media', { isPlaying: anyPlaying, hasMedia: hasMedia });
      }
    } catch (e) {}
  }
  window.addEventListener('message', function(e) {
    if (!e.data || e.data.target !== 'velo-proxy') return;
    if (e.data.type === 'setMuted') {
      IS_MUTED = !!e.data.muted;
      applyMuteState();
    } else if (e.data.type === 'setAdblock') {
      ADBLOCK_ENABLED = !!e.data.enabled;
    }
  });
  // Real-time fetch, XHR, sendBeacon, and DOM ad/tracker interception
  try {
    var origFetch = window.fetch;
    if (typeof origFetch === 'function') {
      window.fetch = function(input, init) {
        var reqUrl = typeof input === 'string' ? input : (input && input.url) ? input.url : '';
        var hit = matchBlockedRule(reqUrl);
        if (hit) {
          notify('blocked', { items: [hit], reset: false });
          return Promise.resolve(new Response('', { status: 204, statusText: 'Blocked by Velo Shield' }));
        }
        return origFetch.apply(this, arguments);
      };
    }
  } catch (e) {}
  try {
    var origXhrOpen = XMLHttpRequest.prototype.open;
    var origXhrSend = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.open = function(method, url) {
      this._veloBlockedHit = matchBlockedRule(typeof url === 'string' ? url : '');
      return origXhrOpen.apply(this, arguments);
    };
    XMLHttpRequest.prototype.send = function() {
      if (this._veloBlockedHit) {
        notify('blocked', { items: [this._veloBlockedHit], reset: false });
        try { this.abort(); } catch (err) {}
        return;
      }
      return origXhrSend.apply(this, arguments);
    };
  } catch (e) {}
  try {
    if (navigator && typeof navigator.sendBeacon === 'function') {
      var origBeacon = navigator.sendBeacon.bind(navigator);
      navigator.sendBeacon = function(url, data) {
        var hit = matchBlockedRule(typeof url === 'string' ? url : '');
        if (hit) {
          notify('blocked', { items: [hit], reset: false });
          return true;
        }
        return origBeacon(url, data);
      };
    }
  } catch (e) {}
  try {
    var observer = new MutationObserver(function(mutations) {
      if (!ADBLOCK_ENABLED) return;
      for (var m = 0; m < mutations.length; m++) {
        var added = mutations[m].addedNodes;
        for (var n = 0; n < added.length; n++) {
          var node = added[n];
          if (!node || node.nodeType !== 1) continue;
          var tag = node.tagName;
          if (tag === 'SCRIPT' || tag === 'IFRAME' || tag === 'IMG') {
            var src = node.getAttribute && (node.getAttribute('src') || node.src);
            var hit = matchBlockedRule(src || '');
            if (hit) {
              notify('blocked', { items: [hit], reset: false });
              try {
                node.removeAttribute('src');
                if (node.parentNode) node.parentNode.removeChild(node);
              } catch (err) {}
            }
          }
        }
      }
    });
    if (document.documentElement) {
      observer.observe(document.documentElement, { childList: true, subtree: true });
    }
  } catch (e) {}
  document.addEventListener('play', function(e) {
    if (IS_MUTED && e.target && (e.target.tagName === 'AUDIO' || e.target.tagName === 'VIDEO')) {
      e.target.muted = true;
    }
    checkMediaState();
  }, true);
  document.addEventListener('playing', checkMediaState, true);
  document.addEventListener('pause', checkMediaState, true);
  document.addEventListener('ended', checkMediaState, true);
  document.addEventListener('emptied', checkMediaState, true);
  window.addEventListener('DOMContentLoaded', function() {
    notify('loaded', { url: CURRENT_URL, title: document.title || CURRENT_URL });
    emitInitialBlocked();
    applyMuteState();
    checkMediaState();
  });
  setTimeout(function() {
    notify('loaded', { url: CURRENT_URL, title: document.title || CURRENT_URL });
    emitInitialBlocked();
    applyMuteState();
    checkMediaState();
  }, 350);
  setInterval(checkMediaState, 1500);
  // Intercept programmatic window.open
  try {
    window.open = function(url) {
      if (url) {
        var resolved = new URL(url, CURRENT_URL).toString();
        notify('navigate', { url: resolved, newTab: true });
      }
      return null;
    };
  } catch (e) {}
  // Intercept programmatic form.submit()
  try {
    var origSubmit = HTMLFormElement.prototype.submit;
    HTMLFormElement.prototype.submit = function() {
      var method = (this.getAttribute('method') || 'GET').toUpperCase();
      if (method === 'GET') {
        try {
          var action = this.getAttribute('action') || CURRENT_URL;
          var target = new URL(action, CURRENT_URL);
          var fd = new FormData(this);
          fd.forEach(function(v, k) {
            if (typeof v === 'string') target.searchParams.set(k, v);
          });
          notify('navigate', { url: target.toString(), newTab: false });
          return;
        } catch (err) {}
      }
      return origSubmit.apply(this, arguments);
    };
  } catch (e) {}
  document.addEventListener('click', function(e) {
    var anchor = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!anchor) return;
    var href = anchor.getAttribute('href');
    if (!href || href.startsWith('#') || href.startsWith('javascript:')) return;
    try {
      var resolved = new URL(href, CURRENT_URL).toString();
      if (resolved.startsWith('http://') || resolved.startsWith('https://')) {
        e.preventDefault();
        e.stopPropagation();
        notify('navigate', { url: resolved, newTab: anchor.target === '_blank' });
      }
    } catch (err) {}
  }, true);
  document.addEventListener('submit', function(e) {
    var form = e.target;
    if (!form || form.tagName !== 'FORM') return;
    var method = (form.getAttribute('method') || 'GET').toUpperCase();
    if (method !== 'GET') return;
    var action = form.getAttribute('action') || CURRENT_URL;
    try {
      var target = new URL(action, CURRENT_URL);
      var fd = new FormData(form);
      fd.forEach(function(v, k) {
        if (typeof v === 'string') target.searchParams.set(k, v);
      });
      e.preventDefault();
      e.stopPropagation();
      notify('navigate', { url: target.toString(), newTab: false });
    } catch (err) {}
  }, true);
})();
</script>`;
}

async function fetchWithRedirects(initialUrl: URL, maxRedirects = 5): Promise<{ response: globalThis.Response; finalUrl: URL }> {
  let current = initialUrl;
  for (let i = 0; i <= maxRedirects; i++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const res = await fetch(current.toString(), {
        redirect: 'manual',
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
        },
        signal: controller.signal,
      });

      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get('location');
        if (!location) return { response: res, finalUrl: current };
        const nextUrl = validateExternalUrl(new URL(location, current).toString());
        if (!nextUrl) {
          throw new Error('Blocked redirect to unsafe destination');
        }
        current = nextUrl;
        continue;
      }
      return { response: res, finalUrl: current };
    } finally {
      clearTimeout(timer);
    }
  }
  throw new Error('Too many redirects');
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '24mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', service: 'velo-browser' });
  });

  app.get('/api/search', async (req: Request, res: Response) => {
    const q = String(req.query.q || '').trim();
    const engine = String(req.query.engine || 'duckduckgo').toLowerCase();
    if (!q) {
      res.status(400).json({ error: 'Missing search query' });
      return;
    }

    const [ddgResults, wikiResults] = await Promise.all([
      engine === 'wikipedia' ? Promise.resolve([]) : fetchDuckDuckGoResults(q),
      fetchWikipediaResults(q),
    ]);

    const seen = new Set<string>();
    const combined: SearchResultItem[] = [];

    const primary = engine === 'wikipedia' ? wikiResults : [...ddgResults, ...wikiResults];
    for (const item of primary) {
      if (!seen.has(item.url)) {
        seen.add(item.url);
        combined.push(item);
      }
    }

    res.json({
      query: q,
      engine,
      results: combined.slice(0, 14),
    });
  });

  app.get('/api/proxy', async (req: Request, res: Response) => {
    const rawUrl = String(req.query.url || '').trim();
    const tabId = String(req.query.tabId || 'tab');
    const adblock = String(req.query.adblock || '1') === '1';

    const target = validateExternalUrl(rawUrl);
    if (!target) {
      res.status(400).send('Invalid or restricted URL');
      return;
    }

    // Serve interactive Google portal & live search results cleanly without X-Frame-Options/enablejs blocks
    if (
      isGoogleDomain(target.hostname) &&
      (target.pathname === '/' ||
        target.pathname === '/webhp' ||
        target.pathname === '/search' ||
        target.pathname.startsWith('/httpservice/'))
    ) {
      const q = (target.searchParams.get('q') || '').trim();
      let results: SearchResultItem[] = [];
      if (q) {
        const [ddgResults, wikiResults] = await Promise.all([
          fetchDuckDuckGoResults(q),
          fetchWikipediaResults(q),
        ]);
        const seen = new Set<string>();
        for (const item of [...ddgResults, ...wikiResults]) {
          if (!seen.has(item.url)) {
            seen.add(item.url);
            results.push(item);
          }
        }
        results = results.slice(0, 14);
      }
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.status(200).send(renderGoogleProxyPage(q, results, target.toString(), tabId, adblock));
      return;
    }

    try {
      const { response: upstream, finalUrl } = await fetchWithRedirects(target);
      const contentType = upstream.headers.get('content-type') || 'text/html; charset=utf-8';

      if (contentType.includes('text/html') || contentType.includes('application/xhtml+xml')) {
        let html = await upstream.text();
        let blockedEntries: ServerBlockedEntry[] = [];

        if (adblock) {
          const stripped = stripBlockedHtmlResources(html, finalUrl.toString());
          html = stripped.html;
          blockedEntries = stripped.blocked;
        }

        // Remove restrictive CSP and meta-refresh tags that jump out of proxy iframe
        html = html
          .replace(/<meta[^>]*http-equiv=["']?Content-Security-Policy["']?[^>]*>/gi, '')
          .replace(/<meta[^>]*http-equiv=["']?refresh["']?[^>]*>/gi, '')
          .replace(/\btarget=["']?_(?:top|parent)["']?/gi, 'target="_self"');

        const baseTag = `<base href="${escapeHtmlAttr(finalUrl.toString())}">`;
        const bridge = buildBridgeScript(finalUrl.toString(), tabId, adblock, blockedEntries);

        if (/<head[^>]*>/i.test(html)) {
          html = html.replace(/<head[^>]*>/i, (match) => `${match}\n${baseTag}\n${bridge}`);
        } else {
          html = `<!doctype html><html><head>${baseTag}${bridge}</head><body>${html}</body></html>`;
        }

        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('X-Velo-Final-Url', finalUrl.toString());
        res.setHeader('X-Velo-Blocked-Count', String(blockedEntries.length));
        res.status(upstream.status).send(html);
        return;
      }

      const buf = Buffer.from(await upstream.arrayBuffer());
      res.setHeader('Content-Type', contentType);
      res.status(upstream.status).send(buf);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load website';
      res.status(502).send(`<!doctype html>
<html>
<head><meta charset="utf-8"><title>Connection Error</title>
<style>
  body { font-family: system-ui, sans-serif; background: #0f172a; color: #e2e8f0; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 24px; }
  .box { max-width: 480px; background: #1e293b; border: 1px solid #334155; border-radius: 16px; padding: 28px; }
  h1 { margin: 0 0 8px; font-size: 20px; }
  p { margin: 0 0 12px; color: #94a3b8; font-size: 14px; line-height: 1.5; }
  code { display: block; background: #0f172a; padding: 10px 12px; border-radius: 8px; font-size: 12px; color: #cbd5e1; word-break: break-all; }
</style>
</head>
<body>
  <div class="box">
    <h1>Unable to reach website</h1>
    <p>${escapeHtmlAttr(msg)}</p>
    <code>${escapeHtmlAttr(rawUrl)}</code>
  </div>
</body>
</html>`);
    }
  });

  app.get('/api/reader', async (req: Request, res: Response) => {
    const rawUrl = String(req.query.url || '').trim();
    const target = validateExternalUrl(rawUrl);
    if (!target) {
      res.status(400).json({ error: 'Invalid URL' });
      return;
    }

    try {
      const { response: upstream, finalUrl } = await fetchWithRedirects(target);
      const html = await upstream.text();

      const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      const title = titleMatch ? stripTags(titleMatch[1]) : finalUrl.hostname;

      const descMatch = html.match(/<meta[^>]*name=["']description["'][^>]*content=["']([^"']*)["']/i);
      const description = descMatch ? decodeHtmlEntities(descMatch[1]) : '';

      const cleaned = html
        .replace(/<script[\s\S]*?<\/script>/gi, '')
        .replace(/<style[\s\S]*?<\/style>/gi, '')
        .replace(/<nav[\s\S]*?<\/nav>/gi, '')
        .replace(/<footer[\s\S]*?<\/footer>/gi, '');

      const blocks: Array<{ type: 'h1' | 'h2' | 'p'; text: string }> = [];
      const blockRegex = /<(h1|h2|h3|p)[^>]*>([\s\S]*?)<\/\1>/gi;
      let match: RegExpExecArray | null;
      while ((match = blockRegex.exec(cleaned)) !== null && blocks.length < 80) {
        const tag = match[1].toLowerCase();
        const text = stripTags(match[2]);
        if (text.length < 20 && tag === 'p') continue;
        if (!text) continue;
        blocks.push({
          type: tag === 'h1' ? 'h1' : tag === 'h2' || tag === 'h3' ? 'h2' : 'p',
          text,
        });
      }

      res.json({
        url: finalUrl.toString(),
        domain: finalUrl.hostname.replace(/^www\./, ''),
        title,
        description,
        blocks,
      });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Unable to parse page in Reader View',
      });
    }
  });

  app.get('/api/download', async (req: Request, res: Response) => {
    const rawUrl = String(req.query.url || '').trim();
    const requestedName = String(req.query.filename || '').trim();
    const target = validateExternalUrl(rawUrl);

    if (!target) {
      res.status(400).json({ error: 'Invalid download URL' });
      return;
    }

    try {
      const { response: upstream, finalUrl } = await fetchWithRedirects(target);
      const contentType = upstream.headers.get('content-type') || 'application/octet-stream';
      const fallbackName = path.basename(finalUrl.pathname) || `${finalUrl.hostname}.html`;
      const safeName = (requestedName || fallbackName).replace(/[^a-zA-Z0-9._-]/g, '_');

      const buf = Buffer.from(await upstream.arrayBuffer());
      res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
      res.setHeader('Content-Type', contentType);
      res.setHeader('Content-Length', String(buf.length));
      res.send(buf);
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Download failed',
      });
    }
  });

  app.post('/api/ai/chat', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(500).json({
        error:
          'GEMINI_API_KEY is not configured. Please verify your API key in Settings > Secrets.',
      });
      return;
    }

    const body = (req.body || {}) as {
      messages?: Array<{ role: 'user' | 'assistant'; content: string }>;
      pageUrl?: string;
      pageTitle?: string;
      thinkingLevel?: 'low' | 'medium' | 'high';
    };

    const messages = Array.isArray(body.messages)
      ? body.messages
          .filter(
            (m) =>
              m &&
              (m.role === 'user' || m.role === 'assistant') &&
              typeof m.content === 'string' &&
              m.content.trim().length > 0
          )
          .slice(-24)
      : [];

    if (messages.length === 0 || messages[messages.length - 1].role !== 'user') {
      res.status(400).json({ error: 'Please enter a message to send to AI.' });
      return;
    }

    let pageContextSnippet = '';
    if (body.pageUrl && typeof body.pageUrl === 'string') {
      const validUrl = validateExternalUrl(body.pageUrl.trim());
      if (validUrl) {
        pageContextSnippet = await fetchPageContextText(validUrl);
      }
    }

    const systemParts = [
      'You are the built-in AI assistant inside Velo Browser.',
      'Give clear, accurate, well-structured answers using concise markdown when helpful.',
    ];

    if (body.pageUrl || body.pageTitle) {
      systemParts.push(
        `The user currently has this browser tab open:\nTitle: ${String(
          body.pageTitle || 'Webpage'
        ).slice(0, 200)}\nURL: ${String(body.pageUrl || '').slice(0, 500)}`
      );
      if (pageContextSnippet) {
        systemParts.push(`Extracted page text:\n"""\n${pageContextSnippet}\n"""`);
      }
    }

    const priorTurns = messages.slice(0, -1);
    if (priorTurns.length > 0) {
      const formattedHistory = priorTurns
        .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content.trim()}`)
        .join('\n\n');
      systemParts.push(`Prior conversation history:\n${formattedHistory}`);
    }

    const latestPrompt = messages[messages.length - 1].content.trim();
    const thinkingLevel =
      body.thinkingLevel === 'low' || body.thinkingLevel === 'high' ? body.thinkingLevel : 'medium';

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    let clientClosed = false;
    res.on('close', () => {
      if (!res.writableFinished) {
        clientClosed = true;
      }
    });

    try {
      const attempts = buildTextModelAttempts();

      let completed = false;
      let lastErr: unknown = null;

      for (let i = 0; i < attempts.length; i += 1) {
        const attempt = attempts[i];
        if (clientClosed) break;
        const shouldSkipDelay =
          attempt.isFallback &&
          i > 0 &&
          attempts[i - 1]?.model === PRIMARY_TEXT_MODEL &&
          Date.now() < primaryQuotaCooldownUntil;
        if (attempt.delayMs > 0 && !shouldSkipDelay) {
          await sleepMs(attempt.delayMs);
          if (clientClosed) break;
        }

        let hasEmittedText = false;
        try {
          const stream = await ai.interactions.create(
            {
              model: attempt.model,
              input: latestPrompt,
              system_instruction: systemParts.join('\n\n'),
              ...(!attempt.isFallback
                ? { generation_config: { thinking_level: thinkingLevel } }
                : {}),
              stream: true,
              store: false,
            },
            { maxRetries: 0, timeout: 25_000 }
          );

          for await (const event of stream) {
            if (clientClosed) break;
            if (event.event_type === 'step.delta' && event.delta.type === 'text' && event.delta.text) {
              hasEmittedText = true;
              res.write(
                `data: ${JSON.stringify({ type: 'delta', text: event.delta.text })}\n\n`
              );
            }
          }

          completed = true;
          break;
        } catch (err) {
          lastErr = err;
          if (hasEmittedText || !isTransientGeminiError(err)) {
            throw err;
          }
          if (!attempt.isFallback && isQuotaExhaustedError(err)) {
            primaryQuotaCooldownUntil = Date.now() + 10 * 60_000;
            while (i + 1 < attempts.length && !attempts[i + 1].isFallback) {
              i += 1;
            }
          }
        }
      }

      if (!completed && !clientClosed && lastErr) {
        throw lastErr;
      }

      if (!clientClosed) {
        res.write(`data: ${JSON.stringify({ type: 'done' })}\n\n`);
        res.end();
      }
    } catch (err) {
      if (!clientClosed) {
        res.write(`data: ${JSON.stringify({ type: 'error', error: formatGeminiError(err) })}\n\n`);
        res.end();
      }
    }
  });

  interface ServerVideoResult {
    id: string;
    title: string;
    url: string;
    source: string;
    domain: string;
    snippet: string;
    thumbnailUrl?: string;
    embedUrl?: string;
    directVideoUrl?: string;
    mimeType?: string;
    durationLabel?: string;
  }

  function enrichVideoResult(item: SearchResultItem, idx: number): ServerVideoResult {
    let thumbnailUrl: string | undefined;
    let embedUrl: string | undefined;
    let source = item.source;
    try {
      const u = new URL(item.url);
      const host = u.hostname.replace(/^www\./, '').toLowerCase();
      if (host === 'youtube.com' || host === 'm.youtube.com') {
        const vid = u.searchParams.get('v') || (u.pathname.startsWith('/shorts/') ? u.pathname.split('/')[2] : null);
        if (vid && /^[a-zA-Z0-9_-]{6,20}$/.test(vid)) {
          thumbnailUrl = `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`;
          embedUrl = `https://www.youtube-nocookie.com/embed/${vid}`;
          source = 'YouTube';
        }
      } else if (host === 'youtu.be') {
        const vid = u.pathname.replace(/^\//, '').split('/')[0];
        if (vid && /^[a-zA-Z0-9_-]{6,20}$/.test(vid)) {
          thumbnailUrl = `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`;
          embedUrl = `https://www.youtube-nocookie.com/embed/${vid}`;
          source = 'YouTube';
        }
      } else if (host === 'vimeo.com') {
        const vid = u.pathname.replace(/^\//, '').split('/')[0];
        if (vid && /^\d{5,14}$/.test(vid)) {
          embedUrl = `https://player.vimeo.com/video/${vid}`;
          source = 'Vimeo';
        }
      } else if (host.includes('ted.com')) {
        source = 'TED';
      } else if (host.includes('dailymotion.com')) {
        source = 'Dailymotion';
      }
    } catch {
      // keep fallback
    }

    return {
      id: `vid-web-${idx}-${Date.now()}`,
      title: item.title,
      url: item.url,
      source,
      domain: item.domain,
      snippet: item.snippet,
      thumbnailUrl,
      embedUrl,
    };
  }

  async function fetchInternetArchiveVideos(query: string): Promise<ServerVideoResult[]> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);
    try {
      const cleanQ = query.replace(/[()[\]{}:"']/g, ' ').trim();
      const apiUrl = `https://archive.org/advancedsearch.php?q=${encodeURIComponent(
        `(${cleanQ}) AND mediatype:movies`
      )}&fl[]=identifier&fl[]=title&fl[]=description&fl[]=runtime&sort[]=downloads+desc&rows=6&page=1&output=json`;
      const res = await fetch(apiUrl, {
        headers: {
          'User-Agent': 'VeloBrowser/1.0 (https://velo-browser.local)',
        },
        signal: controller.signal,
      });
      if (!res.ok) return [];
      const data = (await res.json()) as {
        response?: {
          docs?: Array<{
            identifier?: string;
            title?: string | string[];
            description?: string | string[];
            runtime?: string;
          }>;
        };
      };
      const docs = data.response?.docs ?? [];
      return docs
        .filter((d) => Boolean(d.identifier))
        .map((d, idx) => {
          const id = d.identifier as string;
          const rawTitle = Array.isArray(d.title) ? d.title[0] : d.title;
          const rawDesc = Array.isArray(d.description) ? d.description[0] : d.description;
          return {
            id: `vid-ia-${id}-${idx}`,
            title: stripTags(String(rawTitle || id)),
            url: `https://archive.org/details/${encodeURIComponent(id)}`,
            source: 'Internet Archive',
            domain: 'archive.org',
            snippet:
              stripTags(String(rawDesc || '')).slice(0, 180) ||
              'Streamable public archive video on Internet Archive.',
            thumbnailUrl: `https://archive.org/services/img/${encodeURIComponent(id)}`,
            embedUrl: `https://archive.org/embed/${encodeURIComponent(id)}`,
            durationLabel: typeof d.runtime === 'string' && d.runtime.length <= 12 ? d.runtime : undefined,
          };
        });
    } catch {
      return [];
    } finally {
      clearTimeout(timeout);
    }
  }

  app.post('/api/ai/video-search', async (req: Request, res: Response) => {
    const body = (req.body || {}) as {
      query?: string;
      mode?: 'discover' | 'storyboard' | 'photo-motion' | 'multi-image-video';
      imageDataUrl?: string;
      imageDataUrls?: string[];
    };
    const query = String(body.query || '').trim();
    const mode =
      body.mode === 'storyboard'
        ? 'storyboard'
        : body.mode === 'photo-motion'
        ? 'photo-motion'
        : body.mode === 'multi-image-video'
        ? 'multi-image-video'
        : 'discover';
    const parsedImage = parseImageDataUrl(body.imageDataUrl);
    const parsedImages = Array.isArray(body.imageDataUrls)
      ? body.imageDataUrls
          .slice(0, 8)
          .map((item) => parseImageDataUrl(item))
          .filter((item): item is { mime_type: string; data: string } => Boolean(item))
      : parsedImage
      ? [parsedImage]
      : [];

    if (!query && !parsedImage && parsedImages.length === 0) {
      res.status(400).json({ error: 'Please enter a video topic/prompt or attach photos.' });
      return;
    }

    const ai = getGeminiClient();

    const validMotions = [
      'zoom-in',
      'zoom-out',
      'pan-left',
      'pan-right',
      'float',
      'tilt-up',
      'tilt-down',
      'orbit',
      'pulse',
    ] as const;
    const validMotionSet = new Set<string>(validMotions);
    const validEffects = [
      'none',
      'warm-glow',
      'cool-mist',
      'sparkles',
      'rain',
      'snow',
      'light-leak',
      'film-grain',
    ] as const;
    const validEffectSet = new Set<string>(validEffects);
    const validTransitions = new Set<string>(['crossfade', 'slide', 'cut']);

    const inferMotionPreset = (text: string, idx: number): (typeof validMotions)[number] => {
      const lower = text.toLowerCase();
      if (/\borbit\b|\brotate\b|\bspin\b|\baerial\b/.test(lower)) return 'orbit';
      if (/\btilt\s*up\b|\bpan\s*up\b|\brise\b|\bascend\b/.test(lower)) return 'tilt-up';
      if (/\btilt\s*down\b|\bpan\s*down\b|\bdescend\b/.test(lower)) return 'tilt-down';
      if (/\bpulse\b|\bbeat\b|\bheartbeat\b|\bbreathe\b/.test(lower)) return 'pulse';
      if (/\bpan\s*left\b|\bslide\s*left\b|\bsweep\s*left\b/.test(lower)) return 'pan-left';
      if (/\bpan\s*right\b|\bslide\s*right\b|\bsweep\s*right\b/.test(lower)) return 'pan-right';
      if (/\bzoom\s*out\b|\bpull\s*back\b|\breveal\b/.test(lower)) return 'zoom-out';
      if (/\bzoom\s*in\b|\bpush\s*in\b|\bdolly\b|\bclose\s*up\b/.test(lower)) return 'zoom-in';
      if (/\bfloat\b|\bdrift\b|\bglide\b|\bbreeze\b|\bdream\b/.test(lower)) return 'float';
      const cycle: Array<(typeof validMotions)[number]> = ['zoom-in', 'pan-right', 'orbit', 'tilt-up', 'float', 'zoom-out'];
      return cycle[idx % cycle.length];
    };

    const inferVisualEffect = (text: string): (typeof validEffects)[number] => {
      const lower = text.toLowerCase();
      if (/\brain\b|\bstorm\b|\bdrizzle\b|\bmoody\b/.test(lower)) return 'rain';
      if (/\bsnow\b|\bwinter\b|\bfrost\b|\bblizzard\b/.test(lower)) return 'snow';
      if (/\bsparkle\b|\bmagic\b|\bglitter\b|\bstar\b|\bparticle\b|\bfirefly\b/.test(lower)) return 'sparkles';
      if (/\blight\s*leak\b|\blens\s*flare\b|\bsunbeam\b|\bflare\b/.test(lower)) return 'light-leak';
      if (/\bwarm\b|\bgolden\b|\bsunset\b|\bsunrise\b|\bglow\b/.test(lower)) return 'warm-glow';
      if (/\bmist\b|\bfog\b|\bcool\b|\bocean\b|\bnordic\b|\bnight\b|\bdusk\b/.test(lower)) return 'cool-mist';
      if (/\bvintage\b|\bretro\b|\bfilm\b|\bgrain\b|\bclassic\b/.test(lower)) return 'film-grain';
      return 'none';
    };

    if (mode === 'multi-image-video') {
      if (!ai) {
        res.status(500).json({
          error:
            'GEMINI_API_KEY is not configured. Please verify your API key in Settings > Secrets.',
        });
        return;
      }

      if (parsedImages.length === 0) {
        res.status(400).json({ error: 'Please upload at least 1 photo for Multi-Image Video mode.' });
        return;
      }

      try {
        const targetSceneCount =
          parsedImages.length === 1
            ? '3 to 4'
            : `${Math.max(parsedImages.length, 4)} to ${Math.min(8, Math.max(parsedImages.length + 1, 5))}`;
        const promptInput: InteractionContentInput = [
          ...parsedImages.map((img) => ({
            type: 'image' as const,
            mime_type: img.mime_type,
            data: img.data,
          })),
          {
            type: 'text' as const,
            text: `You are directing a smooth, cohesive animated video using these ${parsedImages.length} uploaded photo(s) (indexed 0 to ${parsedImages.length - 1} in the order attached).${
              query ? ` User animation prompt / theme: "${query}".` : ' Create a compelling animated visual story bringing these photos to life.'
            }
Sequence ${targetSceneCount} scenes (using every uploaded photo index at least once). Match the user's animation prompt closely when choosing motionPreset and visualEffect! For each scene pick:
- imageIndex: integer 0..${parsedImages.length - 1}
- durationSeconds: integer 2..5
- motionPreset: one of "zoom-in", "zoom-out", "pan-left", "pan-right", "float", "tilt-up", "tilt-down", "orbit", "pulse"
- visualEffect: one of "none", "warm-glow", "cool-mist", "sparkles", "rain", "snow", "light-leak", "film-grain"
- transition: one of "crossfade", "slide", "cut"
- cameraAngle: short framing note
- caption: concise 3-8 word on-screen subtitle for this scene
- visualPrompt: vivid visual animation description reflecting the prompt
- voiceover: concise spoken line`,
          },
        ];

        const interaction = await createInteractionWithFallback(ai, {
          input: promptInput,
          system_instruction:
            'You are a concise photo animation video director inside Velo Browser. Follow the user prompt to choreograph camera motion and atmospheric overlays across the attached photos.',
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                summary: {
                  type: 'string',
                  description: 'A 2-3 sentence overview of the animated video arc, camera motion, and mood.',
                },
                scenes: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      sceneNumber: { type: 'integer' },
                      imageIndex: { type: 'integer' },
                      durationSeconds: { type: 'integer' },
                      motionPreset: {
                        type: 'string',
                        enum: [...validMotions],
                      },
                      visualEffect: {
                        type: 'string',
                        enum: [...validEffects],
                      },
                      transition: {
                        type: 'string',
                        enum: ['crossfade', 'slide', 'cut'],
                      },
                      cameraAngle: { type: 'string' },
                      caption: { type: 'string' },
                      visualPrompt: { type: 'string' },
                      voiceover: { type: 'string' },
                    },
                    required: [
                      'sceneNumber',
                      'imageIndex',
                      'durationSeconds',
                      'motionPreset',
                      'visualEffect',
                      'transition',
                      'cameraAngle',
                      'caption',
                      'visualPrompt',
                      'voiceover',
                    ],
                  },
                },
              },
              required: ['summary', 'scenes'],
            },
          },
          timeoutMs: 18_000,
        });

        const parsed = extractJsonFromOutput<{
          summary?: string;
          scenes?: Array<{
            sceneNumber?: number;
            imageIndex?: number;
            durationSeconds?: number;
            motionPreset?: string;
            visualEffect?: string;
            transition?: string;
            cameraAngle?: string;
            caption?: string;
            visualPrompt?: string;
            voiceover?: string;
          }>;
        }>(interaction.output_text);

        const defaultEffect = inferVisualEffect(query);
        const rawScenes = Array.isArray(parsed.scenes) ? parsed.scenes : [];
        const fallbackBase =
          parsedImages.length === 1
            ? [0, 0, 0]
            : parsedImages.map((_, idx) => idx);
        const normalizedScenes = (rawScenes.length > 0
          ? rawScenes
          : fallbackBase.map((imgIdx, idx) => ({
              sceneNumber: idx + 1,
              imageIndex: imgIdx,
              durationSeconds: 3,
              motionPreset: inferMotionPreset(query, idx),
              visualEffect: defaultEffect,
              transition: 'crossfade',
              cameraAngle: 'Smooth Ken Burns',
              caption: query ? `${query.slice(0, 40)}${rawScenes.length > 1 ? ` — ${idx + 1}` : ''}` : `Scene ${idx + 1}`,
              visualPrompt: query || `Smooth camera animation across photo ${imgIdx + 1}`,
              voiceover: '',
            }))
        ).map((sc, idx) => {
          const rawIdx = typeof sc.imageIndex === 'number' ? Math.round(sc.imageIndex) : idx;
          const clampedIdx = ((rawIdx % parsedImages.length) + parsedImages.length) % parsedImages.length;
          const motion = validMotionSet.has(String(sc.motionPreset))
            ? (sc.motionPreset as (typeof validMotions)[number])
            : inferMotionPreset(`${query} ${sc.visualPrompt || ''}`, idx);
          const visualEffect = validEffectSet.has(String(sc.visualEffect))
            ? (sc.visualEffect as (typeof validEffects)[number])
            : inferVisualEffect(`${query} ${sc.visualPrompt || ''}`);
          const transition = validTransitions.has(String(sc.transition))
            ? (sc.transition as 'crossfade' | 'slide' | 'cut')
            : 'crossfade';
          return {
            sceneNumber: idx + 1,
            imageIndex: clampedIdx,
            durationSeconds: Math.max(2, Math.min(5, Math.round(Number(sc.durationSeconds) || 3))),
            motionPreset: motion,
            visualEffect,
            transition,
            cameraAngle: String(sc.cameraAngle || 'Smooth Motion').slice(0, 80),
            caption: String(sc.caption || `Scene ${idx + 1}`).slice(0, 100),
            visualPrompt: String(sc.visualPrompt || `Animated movement on photo ${clampedIdx + 1}`),
            voiceover: String(sc.voiceover || ''),
          };
        });

        res.json({
          query: query || `Animated Photo Video (${parsedImages.length} Photo${parsedImages.length === 1 ? '' : 's'})`,
          mode,
          summary:
            parsed.summary ||
            `Directed a ${normalizedScenes.length}-scene animated sequence across ${parsedImages.length} uploaded photo${parsedImages.length === 1 ? '' : 's'}.`,
          citations: [],
          videos: [],
          scenes: normalizedScenes,
        });
        return;
      } catch {
        const defaultEffect = inferVisualEffect(query);
        const fallbackBase =
          parsedImages.length === 1 ? [0, 0, 0] : parsedImages.map((_, idx) => idx);
        const fallbackScenes = fallbackBase.map((imgIdx, idx) => ({
          sceneNumber: idx + 1,
          imageIndex: imgIdx,
          durationSeconds: 3,
          motionPreset: inferMotionPreset(query, idx),
          visualEffect: defaultEffect,
          transition: 'crossfade' as const,
          cameraAngle: 'Prompt Animation',
          caption: query ? query.slice(0, 56) : `Scene ${idx + 1}`,
          visualPrompt: query || `Smooth animated movement on photo ${imgIdx + 1}`,
          voiceover: '',
        }));
        res.json({
          query: query || `Animated Photo Video (${parsedImages.length} Photo${parsedImages.length === 1 ? '' : 's'})`,
          mode,
          summary: `Choreographed a ${fallbackScenes.length}-scene prompt-driven animation across ${parsedImages.length} uploaded photo${parsedImages.length === 1 ? '' : 's'} (Free, 0 Credits).`,
          citations: [],
          videos: [],
          scenes: fallbackScenes,
        });
        return;
      }
    }

    if (mode === 'photo-motion') {
      if (!ai) {
        res.status(500).json({
          error:
            'GEMINI_API_KEY is not configured. Please verify your API key in Settings > Secrets.',
        });
        return;
      }

      if (!parsedImage) {
        res.status(400).json({ error: 'Please attach a reference photo for Video + Photo mode.' });
        return;
      }

      try {
        const promptInput: InteractionContentInput = [
          {
            type: 'image',
            mime_type: parsedImage.mime_type,
            data: parsedImage.data,
          },
          {
            type: 'text',
            text: `You are animating this single uploaded image based on the user's animation prompt.${
              query
                ? ` User animation prompt: "${query}".`
                : ' Bring this image to life with expressive camera motion and atmosphere.'
            }
Direct 3 to 5 consecutive animated shots on this image (imageIndex: 0 for every shot) that flow smoothly together into a real animated video. Match the user's written prompt carefully when selecting motionPreset and visualEffect! For each scene choose:
- sceneNumber: 1..5
- durationSeconds: integer 2..5
- motionPreset: one of "zoom-in", "zoom-out", "pan-left", "pan-right", "float", "tilt-up", "tilt-down", "orbit", "pulse"
- visualEffect: one of "none", "warm-glow", "cool-mist", "sparkles", "rain", "snow", "light-leak", "film-grain"
- transition: one of "crossfade", "slide", "cut"
- cameraAngle: short framing description
- caption: concise 3-8 word on-screen subtitle
- visualPrompt: vivid description of the animated motion & lighting
- voiceover: concise narration line`,
          },
        ];

        const interaction = await createInteractionWithFallback(ai, {
          input: promptInput,
          system_instruction:
            'You are a concise photo animation director inside Velo Browser. Turn the uploaded image and prompt into a multi-shot playable camera & atmospheric animation plan.',
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                summary: {
                  type: 'string',
                  description: 'A 2-3 sentence creative treatment explaining how the photo is animated.',
                },
                scenes: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      sceneNumber: { type: 'integer' },
                      durationSeconds: { type: 'integer' },
                      motionPreset: {
                        type: 'string',
                        enum: [...validMotions],
                      },
                      visualEffect: {
                        type: 'string',
                        enum: [...validEffects],
                      },
                      transition: {
                        type: 'string',
                        enum: ['crossfade', 'slide', 'cut'],
                      },
                      cameraAngle: { type: 'string' },
                      caption: { type: 'string' },
                      visualPrompt: { type: 'string' },
                      voiceover: { type: 'string' },
                    },
                    required: [
                      'sceneNumber',
                      'durationSeconds',
                      'motionPreset',
                      'visualEffect',
                      'transition',
                      'cameraAngle',
                      'caption',
                      'visualPrompt',
                      'voiceover',
                    ],
                  },
                },
              },
              required: ['summary', 'scenes'],
            },
          },
          timeoutMs: 18_000,
        });

        const parsed = extractJsonFromOutput<{
          summary?: string;
          scenes?: Array<{
            sceneNumber?: number;
            durationSeconds?: number;
            motionPreset?: string;
            visualEffect?: string;
            transition?: string;
            cameraAngle?: string;
            caption?: string;
            visualPrompt?: string;
            voiceover?: string;
          }>;
        }>(interaction.output_text);

        const defaultEffect = inferVisualEffect(query);
        const rawScenes = Array.isArray(parsed.scenes) ? parsed.scenes : [];
        const normalizedScenes = (rawScenes.length > 0
          ? rawScenes
          : [0, 1, 2].map((idx) => ({
              sceneNumber: idx + 1,
              durationSeconds: 3,
              motionPreset: inferMotionPreset(query, idx),
              visualEffect: defaultEffect,
              transition: 'crossfade',
              cameraAngle: 'Cinematic Animation',
              caption: query ? query.slice(0, 48) : `Shot ${idx + 1}`,
              visualPrompt: query || 'Smooth cinematic camera motion across the photo',
              voiceover: '',
            }))
        ).map((sc, idx) => {
          const motion = validMotionSet.has(String(sc.motionPreset))
            ? (sc.motionPreset as (typeof validMotions)[number])
            : inferMotionPreset(`${query} ${sc.visualPrompt || ''}`, idx);
          const visualEffect = validEffectSet.has(String(sc.visualEffect))
            ? (sc.visualEffect as (typeof validEffects)[number])
            : inferVisualEffect(`${query} ${sc.visualPrompt || ''}`);
          const transition = validTransitions.has(String(sc.transition))
            ? (sc.transition as 'crossfade' | 'slide' | 'cut')
            : 'crossfade';
          return {
            sceneNumber: idx + 1,
            imageIndex: 0,
            durationSeconds: Math.max(2, Math.min(5, Math.round(Number(sc.durationSeconds) || 3))),
            motionPreset: motion,
            visualEffect,
            transition,
            cameraAngle: String(sc.cameraAngle || 'Cinematic Motion').slice(0, 80),
            caption: String(sc.caption || (query ? query.slice(0, 48) : `Shot ${idx + 1}`)).slice(0, 100),
            visualPrompt: String(sc.visualPrompt || query || 'Animated photo motion'),
            voiceover: String(sc.voiceover || ''),
          };
        });

        res.json({
          query: query || 'Photo Animation',
          mode,
          summary:
            parsed.summary ||
            `Directed a ${normalizedScenes.length}-shot playable animation for your uploaded photo.`,
          citations: [],
          videos: [],
          scenes: normalizedScenes,
        });
        return;
      } catch {
        const defaultEffect = inferVisualEffect(query);
        const fallbackScenes = [0, 1, 2].map((idx) => ({
          sceneNumber: idx + 1,
          imageIndex: 0,
          durationSeconds: 3,
          motionPreset: inferMotionPreset(query, idx),
          visualEffect: defaultEffect,
          transition: 'crossfade' as const,
          cameraAngle: 'Prompt Animation',
          caption: query ? query.slice(0, 56) : `Shot ${idx + 1}`,
          visualPrompt: query || 'Smooth cinematic camera motion across the uploaded photo',
          voiceover: '',
        }));
        res.json({
          query: query || 'Photo Animation',
          mode,
          summary: `Choreographed a ${fallbackScenes.length}-shot prompt-driven animation for your uploaded photo (Free, 0 Credits).`,
          citations: [],
          videos: [],
          scenes: fallbackScenes,
        });
        return;
      }
    }

    if (mode === 'storyboard') {
      if (!ai) {
        res.status(500).json({
          error:
            'GEMINI_API_KEY is not configured. Please verify your API key in Settings > Secrets.',
        });
        return;
      }

      try {
        const promptInput: InteractionContentInput = `Create a structured video script and shot-by-shot storyboard (no reference photo) for this topic: "${query}". Keep it clear, visual, and ready to produce (4 to 6 scenes).`;

        const interaction = await createInteractionWithFallback(ai, {
          input: promptInput,
          system_instruction:
            'You are a concise video director and motion storyboard artist inside Velo Browser.',
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                summary: {
                  type: 'string',
                  description: 'A 2-3 sentence creative treatment and motion overview for the video.',
                },
                scenes: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      sceneNumber: { type: 'integer' },
                      durationSeconds: { type: 'integer' },
                      cameraAngle: { type: 'string' },
                      visualPrompt: { type: 'string' },
                      voiceover: { type: 'string' },
                    },
                    required: [
                      'sceneNumber',
                      'durationSeconds',
                      'cameraAngle',
                      'visualPrompt',
                      'voiceover',
                    ],
                  },
                },
              },
              required: ['summary', 'scenes'],
            },
          },
          timeoutMs: 16_000,
        });

        const parsed = extractJsonFromOutput<{
          summary?: string;
          scenes?: Array<{
            sceneNumber: number;
            durationSeconds: number;
            cameraAngle: string;
            visualPrompt: string;
            voiceover: string;
          }>;
        }>(interaction.output_text);

        res.json({
          query: query || 'Video Storyboard',
          mode,
          summary: parsed.summary || '',
          citations: [],
          videos: [],
          scenes: Array.isArray(parsed.scenes) ? parsed.scenes : [],
        });
        return;
      } catch (err) {
        res.status(502).json({ error: formatGeminiError(err) });
        return;
      }
    }

    // Discover mode: run real web video searches + Gemini Google Search grounded video guide in parallel
    const effectiveQuery = query || 'creative photography visual storytelling';
    const [ddgVideosRaw, archiveVideos, aiResult] = await Promise.all([
      fetchDuckDuckGoResults(`${effectiveQuery} youtube video`),
      fetchInternetArchiveVideos(effectiveQuery),
      (async () => {
        if (!ai) {
          return {
            summary: '',
            citations: [] as Array<{ title?: string; url: string }>,
            aiError:
              'GEMINI_API_KEY is not configured. Please verify your API key in Settings > Secrets.',
          };
        }
        try {
          const interaction = await createInteractionWithFallback(ai, {
            input: parsedImage
              ? [
                  {
                    type: 'image',
                    mime_type: parsedImage.mime_type,
                    data: parsedImage.data,
                  },
                  {
                    type: 'text',
                    text: `Provide a concise video research & visual direction guide combining this reference photo with "${effectiveQuery}".`,
                  },
                ]
              : `Provide a concise, helpful video research guide for "${effectiveQuery}". Include key concepts viewers should look for, recommended video angles/sub-topics, and notable creators or educational sources covering it.`,
            system_instruction:
              'You are Velo AI Video Guide. Give crisp, factual, well-organized markdown notes (under 220 words) to help the user explore videos on their topic.',
            thinkingLevel: 'low',
            tools: parsedImage ? undefined : [{ type: 'google_search' }],
            timeoutMs: 15_000,
          });

          const citations: Array<{ title?: string; url: string }> = [];
          const seenCite = new Set<string>();
          for (const step of interaction.steps ?? []) {
            if (step.type === 'model_output') {
              for (const block of step.content ?? []) {
                if (block.type === 'text') {
                  for (const ann of block.annotations ?? []) {
                    if (ann.type === 'url_citation' && ann.url && !seenCite.has(ann.url)) {
                      seenCite.add(ann.url);
                      citations.push({ url: ann.url, title: ann.title });
                    }
                  }
                }
              }
            }
          }

          return {
            summary: interaction.output_text?.trim() || '',
            citations: citations.slice(0, 6),
            aiError: undefined,
          };
        } catch (err) {
          return {
            summary: '',
            citations: [] as Array<{ title?: string; url: string }>,
            aiError: formatGeminiError(err),
          };
        }
      })(),
    ]);

    const enrichedWeb = ddgVideosRaw.map((item, idx) => enrichVideoResult(item, idx));
    const seenUrls = new Set<string>();
    const combinedVideos: ServerVideoResult[] = [];
    for (const v of [...enrichedWeb, ...archiveVideos]) {
      if (!seenUrls.has(v.url)) {
        seenUrls.add(v.url);
        combinedVideos.push(v);
      }
    }

    res.json({
      query: effectiveQuery,
      mode,
      summary: aiResult.summary,
      citations: aiResult.citations,
      aiError: aiResult.aiError,
      videos: combinedVideos.slice(0, 14),
      scenes: [],
    });
  });

  interface ServerPhotoResult {
    id: string;
    title: string;
    url: string;
    imageUrl: string;
    thumbnailUrl?: string;
    source: string;
    domain: string;
    width?: number;
    height?: number;
    license?: string;
  }

  async function fetchOpenversePhotos(query: string): Promise<ServerPhotoResult[]> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    try {
      const apiUrl = `https://api.openverse.org/v1/images/?q=${encodeURIComponent(query)}&page_size=10`;
      const res = await fetch(apiUrl, {
        headers: { 'User-Agent': 'VeloBrowser/1.0 (https://velo-browser.local)' },
        signal: controller.signal,
      });
      if (!res.ok) return [];
      const data = (await res.json()) as {
        results?: Array<{
          id?: string;
          title?: string;
          foreign_landing_url?: string;
          url?: string;
          thumbnail?: string;
          source?: string;
          width?: number;
          height?: number;
          license?: string;
        }>;
      };
      return (data.results ?? [])
        .filter((r) => Boolean(r.url))
        .map((r, idx) => {
          const imgUrl = r.url as string;
          const landingUrl = r.foreign_landing_url || imgUrl;
          let domain = 'openverse.org';
          try {
            domain = new URL(landingUrl).hostname.replace(/^www\./, '');
          } catch {
            // keep default
          }
          return {
            id: `ph-ov-${r.id || idx}`,
            title: (r.title || 'Openverse Photo').slice(0, 120),
            url: landingUrl,
            imageUrl: imgUrl,
            thumbnailUrl: r.thumbnail || imgUrl,
            source: r.source ? `Openverse · ${r.source}` : 'Openverse',
            domain,
            width: r.width,
            height: r.height,
            license: r.license?.toUpperCase(),
          };
        });
    } catch {
      return [];
    } finally {
      clearTimeout(timeout);
    }
  }

  async function fetchWikipediaPhotos(query: string): Promise<ServerPhotoResult[]> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    try {
      const apiUrl = `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
        query
      )}&gsrlimit=8&prop=pageimages|info&inprop=url&piprop=thumbnail|original&pithumbsize=640&format=json`;
      const res = await fetch(apiUrl, {
        headers: { 'User-Agent': 'VeloBrowser/1.0 (https://velo-browser.local)' },
        signal: controller.signal,
      });
      if (!res.ok) return [];
      const data = (await res.json()) as {
        query?: {
          pages?: Record<
            string,
            {
              pageid?: number;
              title?: string;
              fullurl?: string;
              thumbnail?: { source?: string; width?: number; height?: number };
              original?: { source?: string; width?: number; height?: number };
            }
          >;
        };
      };
      const out: ServerPhotoResult[] = [];
      for (const page of Object.values(data.query?.pages || {})) {
        const thumb = page.thumbnail?.source;
        const orig = page.original?.source || thumb;
        if (!orig) continue;
        if (/\.svg$/i.test(orig)) continue;
        out.push({
          id: `ph-wp-${page.pageid || out.length}`,
          title: page.title || 'Wikipedia Image',
          url: page.fullurl || orig,
          imageUrl: orig,
          thumbnailUrl: thumb || orig,
          source: 'Wikipedia Commons',
          domain: 'en.wikipedia.org',
          width: page.original?.width || page.thumbnail?.width,
          height: page.original?.height || page.thumbnail?.height,
        });
      }
      return out.slice(0, 6);
    } catch {
      return [];
    } finally {
      clearTimeout(timeout);
    }
  }

  app.post('/api/ai/photo-search', async (req: Request, res: Response) => {
    const body = (req.body || {}) as {
      query?: string;
      imageDataUrl?: string;
    };
    const query = String(body.query || '').trim();
    const parsedImage = parseImageDataUrl(body.imageDataUrl);

    if (!query && !parsedImage) {
      res.status(400).json({ error: 'Please enter a photo search prompt or attach a photo.' });
      return;
    }

    const ai = getGeminiClient();
    const searchKeywords = query || 'editorial photography composition';

    const [openversePhotos, wikiPhotos, aiAnalysis] = await Promise.all([
      fetchOpenversePhotos(searchKeywords),
      fetchWikipediaPhotos(searchKeywords),
      (async () => {
        if (!ai) {
          return {
            aiBrief: '',
            promptSuggestions: [] as string[],
            aiError:
              'GEMINI_API_KEY is not configured. Please verify your API key in Settings > Secrets.',
          };
        }
        try {
          const promptInput: InteractionContentInput = parsedImage
            ? [
                {
                  type: 'image',
                  mime_type: parsedImage.mime_type,
                  data: parsedImage.data,
                },
                {
                  type: 'text',
                  text: query
                    ? `Analyze this photo with respect to "${query}". Describe its subject, lighting, framing, color palette, and provide 3 refined photography/search prompt ideas.`
                    : 'Analyze this photo: describe its subject, lighting, composition, color palette, and suggest 3 related photography search or art-direction prompts.',
                },
              ]
            : `For the photography/visual query "${query}", provide a concise visual composition & lighting guide (2-3 sentences) plus 3 refined photography search or creative prompt ideas.`;

          const interaction = await createInteractionWithFallback(ai, {
            input: promptInput,
            system_instruction:
              'You are Velo AI Photo Assistant. Return crisp, practical visual analysis and photography prompt refinements.',
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                properties: {
                  aiBrief: {
                    type: 'string',
                    description: 'Concise visual analysis or photography guide (2-4 sentences).',
                  },
                  promptSuggestions: {
                    type: 'array',
                    items: { type: 'string' },
                    description: '3 concise photography search or prompt refinements.',
                  },
                },
                required: ['aiBrief', 'promptSuggestions'],
              },
            },
            timeoutMs: 12_000,
          });

          const parsed = extractJsonFromOutput<{
            aiBrief?: string;
            promptSuggestions?: string[];
          }>(interaction.output_text);

          return {
            aiBrief: parsed.aiBrief || '',
            promptSuggestions: Array.isArray(parsed.promptSuggestions)
              ? parsed.promptSuggestions.slice(0, 4)
              : [],
            aiError: undefined,
          };
        } catch (err) {
          return {
            aiBrief: '',
            promptSuggestions: [] as string[],
            aiError: formatGeminiError(err),
          };
        }
      })(),
    ]);

    const seenImg = new Set<string>();
    const combinedPhotos: ServerPhotoResult[] = [];
    for (const p of [...openversePhotos, ...wikiPhotos]) {
      if (!seenImg.has(p.imageUrl)) {
        seenImg.add(p.imageUrl);
        combinedPhotos.push(p);
      }
    }

    res.json({
      query: query || 'Uploaded Photo Analysis',
      hasUploadedPhoto: Boolean(parsedImage),
      aiBrief: aiAnalysis.aiBrief,
      promptSuggestions: aiAnalysis.promptSuggestions,
      photos: combinedPhotos.slice(0, 12),
      aiError: aiAnalysis.aiError,
    });
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Velo Browser server running on http://localhost:${PORT}`);
  });
}

startServer();
