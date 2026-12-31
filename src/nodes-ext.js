// Extended universal & Cloudflare-native nodes for CyberSMA Autos v0.3.0.
// Zero dependencies, WebCrypto-native, HTMLRewriter-native (with pure-JS fallback for tests), strict SSRF guards.

const DEFAULT_TIMEOUT_MS = 5000;
const MAX_HTML_BYTES = 512 * 1024;
const DEFAULT_MAX_AI_CALLS_PER_DAY = 50;

const sheetsTokenCache = new Map();

export function clearSheetsTokenCache() {
  sheetsTokenCache.clear();
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function stripTags(html) {
  return String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function unwrapCdata(raw) {
  return String(raw || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').trim();
}

async function fetchWithTimeout(fetchImpl, url, init = {}, timeoutMs = DEFAULT_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetchImpl(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function readTextLimited(response, maxBytes = MAX_HTML_BYTES) {
  const full = await response.text();
  return full.length > maxBytes ? full.slice(0, maxBytes) : full;
}

function bytesToBase64(bytes) {
  let binary = '';
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  for (let i = 0; i < arr.length; i += 1) {
    binary += String.fromCharCode(arr[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64) {
  const cleaned = String(b64 || '').replace(/\s+/g, '');
  const binary = atob(cleaned);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i);
  return out;
}

function base64UrlEncode(input) {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : new Uint8Array(input);
  return bytesToBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function toHex(buffer) {
  return Array.from(new Uint8Array(buffer), b => b.toString(16).padStart(2, '0')).join('');
}

function constantTimeEqual(a, b) {
  const left = String(a || '');
  const right = String(b || '');
  if (left.length !== right.length) return false;
  let diff = 0;
  for (let i = 0; i < left.length; i += 1) {
    diff |= left.charCodeAt(i) ^ right.charCodeAt(i);
  }
  return diff === 0;
}

// --- 1. Chat Notify (Teams AdaptiveCard / Slack Block Kit / Telegram HTML / Discord Embed) ---
export async function runChatNotify(env, workspaceId, cfg, context, deps) {
  const { resolveConnectionConfig, renderTemplate, isSafeExternalUrl, fetchImpl, depth = 0 } = deps;
  const conn = cfg.connectionId ? await resolveConnectionConfig(env, workspaceId, cfg.connectionId) : null;
  const overrideUrl = String(renderTemplate(cfg.url || '', context)).trim();
  const connUrl = String(renderTemplate(conn?.config?.url || '', context)).trim();
  const rawUrl = overrideUrl || connUrl;

  const channel = String(cfg.channel || conn?.kind || (rawUrl.includes('hooks.slack.com') ? 'slack' : rawUrl.includes('discord') ? 'discord' : rawUrl.includes('api.telegram.org') ? 'telegram' : 'teams')).toLowerCase();
  const isSlackBotMode = channel === 'slack' && Boolean(conn?.config?.accessToken) && !overrideUrl;
  let safeUrl = '';
  if (!isSlackBotMode) {
    const safe = isSafeExternalUrl(rawUrl);
    if (!safe.ok) throw new Error(safe.reason);
    safeUrl = safe.url;
  }
  const severity = ['info', 'warn', 'critical'].includes(String(cfg.severity || '').toLowerCase())
    ? String(cfg.severity).toLowerCase()
    : 'info';
  const title = String(renderTemplate(cfg.title || context.flow?.name || 'CyberSMA Autos', context)).trim();
  const message = String(renderTemplate(cfg.message || '', context)).trim();
  const linkUrl = String(renderTemplate(cfg.linkUrl || '', context)).trim();
  const linkLabel = String(renderTemplate(cfg.linkLabel || 'Xem chi tiết', context)).trim();

  const iconMap = { info: 'ℹ️', warn: '⚠️', critical: '🚨' };
  const colorMap = { info: 0x2563eb, warn: 0xd97706, critical: 0xdc2626 };
  const teamsColor = { info: 'Accent', warn: 'Warning', critical: 'Attention' };
  const icon = iconMap[severity];

  let payload;
  if (channel === 'teams') {
    const body = [
      { type: 'TextBlock', text: `${icon} ${title}`, weight: 'Bolder', size: 'Medium', color: teamsColor[severity], wrap: true },
      ...(message ? [{ type: 'TextBlock', text: message, wrap: true }] : []),
    ];
    const actions = linkUrl ? [{ type: 'Action.OpenUrl', title: linkLabel, url: linkUrl }] : [];
    payload = {
      type: 'message',
      attachments: [
        {
          contentType: 'application/vnd.microsoft.card.adaptive',
          contentUrl: null,
          content: {
            $schema: 'http://adaptivecards.io/schemas/adaptive-card.json',
            type: 'AdaptiveCard',
            version: '1.4',
            body,
            ...(actions.length ? { actions } : {}),
          },
        },
      ],
    };
  } else if (channel === 'slack') {
    const blocks = [
      { type: 'header', text: { type: 'plain_text', text: `${icon} ${title}`.slice(0, 150) } },
      ...(message ? [{ type: 'section', text: { type: 'mrkdwn', text: message.slice(0, 2900) } }] : []),
      ...(linkUrl ? [{
        type: 'actions',
        elements: [{ type: 'button', text: { type: 'plain_text', text: linkLabel.slice(0, 75) }, url: linkUrl }],
      }] : []),
    ];
    payload = { text: `${icon} ${title}${message ? ` — ${message}` : ''}`, blocks };
  } else if (channel === 'discord') {
    payload = {
      embeds: [{
        title: `${icon} ${title}`.slice(0, 250),
        description: message.slice(0, 4000),
        color: colorMap[severity],
        ...(linkUrl ? { url: linkUrl } : {}),
      }],
    };
  } else if (channel === 'telegram') {
    const chatId = String(renderTemplate(cfg.chatId || conn?.config?.chatId || '', context)).trim();
    if (!chatId) throw new Error('Thiếu Telegram Chat ID (trong Connection hoặc cấu hình node).');
    let htmlText = `<b>${icon} ${escapeHtml(title)}</b>`;
    if (message) htmlText += `\n${escapeHtml(message)}`;
    if (linkUrl) htmlText += `\n<a href="${escapeHtml(linkUrl)}">${escapeHtml(linkLabel)}</a>`;
    payload = { chat_id: chatId, text: htmlText, parse_mode: 'HTML', disable_web_page_preview: true };
  } else {
    payload = { title, message, severity, linkUrl, linkLabel };
  }

  if (isSlackBotMode) {
    const targetChannel = String(renderTemplate(cfg.slackChannel || cfg.chatId || conn.config.defaultChannel || '', context)).trim();
    if (!targetChannel) {
      throw new Error('Thiếu kênh Slack (Channel ID hoặc #kênh — cấu hình ở node hoặc kết nối Slack).');
    }
    const msgType = String(cfg.messageType || 'blocks').toLowerCase();
    const threadTs = String(renderTemplate(cfg.threadTs || '', context)).trim();
    const postBody = msgType === 'text'
      ? {
        channel: targetChannel,
        text: message || title,
        ...(threadTs ? { thread_ts: threadTs } : {}),
      }
      : {
        channel: targetChannel,
        text: payload.text,
        blocks: payload.blocks,
        ...(threadTs ? { thread_ts: threadTs } : {}),
      };
    const slackHeaders = {
      'content-type': 'application/json; charset=utf-8',
      authorization: `Bearer ${conn.config.accessToken}`,
      'user-agent': 'CyberSMA-Autos/0.4',
    };
    const postSlackMessage = async () => {
      const r = await fetchWithTimeout(fetchImpl, 'https://slack.com/api/chat.postMessage', {
        method: 'POST',
        headers: slackHeaders,
        body: JSON.stringify(postBody),
      });
      const d = await r.json().catch(() => ({}));
      return { res: r, data: d };
    };

    let { res, data } = await postSlackMessage();
    if (data?.error === 'not_in_channel') {
      const joinRes = await fetchWithTimeout(fetchImpl, 'https://slack.com/api/conversations.join', {
        method: 'POST',
        headers: slackHeaders,
        body: JSON.stringify({ channel: targetChannel }),
      }).catch(() => null);
      const joinData = joinRes ? await joinRes.json().catch(() => ({})) : {};
      if (joinData?.ok === true) {
        ({ res, data } = await postSlackMessage());
      }
    }

    if (!res.ok || data?.ok !== true) {
      const errCode = data?.error || `HTTP ${res.status}`;
      if (errCode === 'not_in_channel') {
        throw new Error(`Bot chưa có trong kênh Slack "${targetChannel}" (not_in_channel). Hãy mở kênh trên Slack và gõ /invite @ten_bot (hoặc cấp quyền chat:write.public / channels:join cho Slack App).`);
      }
      if (errCode === 'channel_not_found') {
        throw new Error(`Không tìm thấy kênh Slack "${targetChannel}" (channel_not_found). Kiểm tra lại Channel ID hoặc mời bot vào kênh private.`);
      }
      if (errCode === 'invalid_auth' || errCode === 'token_revoked') {
        throw new Error(`Slack Access Token không hợp lệ hoặc đã bị thu hồi (${errCode}).`);
      }
      if (errCode === 'missing_scope') {
        throw new Error('Slack App thiếu quyền gửi tin nhắn (missing_scope — cần tối thiểu chat:write).');
      }
      throw new Error(`Gửi Slack Bot API thất bại (${errCode}).`);
    }
    return {
      status: 'success',
      data: {
        ok: true,
        channel: data.channel || targetChannel,
        ts: data.ts || '',
        message: data.message || { text: postBody.text },
        mode: 'bot_token',
        httpStatus: res.status,
      },
      message: `Đã gửi Slack Bot tới ${targetChannel}.`,
    };
  }

  const headers = {
    'content-type': 'application/json',
    'user-agent': 'CyberSMA-Autos/0.3',
    'x-cybersma-autos-depth': String(depth + 1),
  };
  if (conn?.config?.bearerToken) headers.authorization = `Bearer ${conn.config.bearerToken}`;

  const res = await fetchWithTimeout(fetchImpl, safeUrl, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`Gửi ${channel.toUpperCase()} thất bại (HTTP ${res.status}).`);
  return {
    status: 'success',
    data: { channel, severity, title, httpStatus: res.status },
    message: `Đã gửi thông báo ${channel.toUpperCase()} (${severity}).`,
  };
}

// --- 2. HTML Extractor (Cloudflare native HTMLRewriter + pure-JS fallback) ---
function parseHtmlFallback(html, selectors) {
  const titleMatch = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
  const descMatch = /<meta[^>]*name=["']description["'][^>]*content=["']([^"']*)["']/i.exec(html)
    || /<meta[^>]*content=["']([^"']*)["'][^>]*name=["']description["']/i.exec(html);
  const extracted = {};

  for (const [key, selRaw] of Object.entries(selectors)) {
    const sel = String(selRaw || '').trim();
    if (!sel) continue;
    let re = null;
    if (sel.startsWith('#')) {
      const id = sel.slice(1).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      re = new RegExp(`<([a-z0-9]+)[^>]*id=["']${id}["'][^>]*>([\\s\\S]*?)<\\/\\1>`, 'gi');
    } else if (sel.startsWith('.')) {
      const cls = sel.slice(1).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      re = new RegExp(`<([a-z0-9]+)[^>]*class=["'][^"']*\\b${cls}\\b[^"']*["'][^>]*>([\\s\\S]*?)<\\/\\1>`, 'gi');
    } else if (/^[a-z][a-z0-9]*$/i.test(sel)) {
      re = new RegExp(`<${sel}[^>]*>([\\s\\S]*?)<\\/${sel}>`, 'gi');
    } else if (sel.startsWith('meta[name=')) {
      const m = /meta\[name=["']?([^"'\]]+)["']?\]/i.exec(sel);
      if (m) {
        const name = m[1].replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const mr = new RegExp(`<meta[^>]*name=["']${name}["'][^>]*content=["']([^"']*)["']`, 'i').exec(html);
        extracted[key] = mr ? [mr[1].trim()] : [];
        continue;
      }
    }
    const items = [];
    if (re) {
      let m;
      while ((m = re.exec(html)) !== null && items.length < 30) {
        const val = stripTags(m[2] ?? m[1]);
        if (val) items.push(val);
      }
    }
    extracted[key] = items;
  }

  return {
    title: titleMatch ? stripTags(titleMatch[1]) : '',
    description: descMatch ? descMatch[1].trim() : '',
    extracted,
  };
}

export async function runHtmlExtract(cfg, context, deps) {
  const { renderTemplate, isSafeExternalUrl, fetchImpl } = deps;
  const rawUrl = String(renderTemplate(cfg.url || '', context)).trim();
  const safe = isSafeExternalUrl(rawUrl);
  if (!safe.ok) throw new Error(safe.reason);

  const selectors = {};
  if (cfg.selectors && typeof cfg.selectors === 'object' && !Array.isArray(cfg.selectors)) {
    for (const [k, v] of Object.entries(cfg.selectors)) {
      if (k && v) selectors[String(k).trim()] = String(v).trim();
    }
  } else if (cfg.selector) {
    selectors.items = String(cfg.selector).trim();
  }

  const res = await fetchWithTimeout(fetchImpl, safe.url, {
    method: 'GET',
    headers: { 'user-agent': 'CyberSMA-Autos/0.3 (+https://cybersma.org)', accept: 'text/html,*/*' },
  });
  if (!res.ok) throw new Error(`Không tải được trang web (HTTP ${res.status}).`);

  let result;
  if (typeof globalThis.HTMLRewriter === 'function') {
    let title = '';
    let description = '';
    const extracted = {};
    const buffers = {};
    let rewriter = new globalThis.HTMLRewriter()
      .on('title', { text(t) { title += t.text; } })
      .on('meta[name="description"]', { element(e) { description = e.getAttribute('content') || ''; } });

    for (const [key, sel] of Object.entries(selectors)) {
      extracted[key] = [];
      buffers[key] = '';
      rewriter = rewriter.on(sel, {
        element(el) {
          if (el.tagName === 'meta') {
            const c = el.getAttribute('content');
            if (c && extracted[key].length < 30) extracted[key].push(c.trim());
            return;
          }
          buffers[key] = '';
        },
        text(chunk) {
          buffers[key] += chunk.text;
          if (chunk.lastInTextNode) {
            const clean = buffers[key].replace(/\s+/g, ' ').trim();
            if (clean && extracted[key].length < 30) extracted[key].push(clean);
            buffers[key] = '';
          }
        },
      });
    }
    const transformed = rewriter.transform(res);
    await transformed.text();
    result = { title: title.trim(), description: description.trim(), extracted };
  } else {
    const html = await readTextLimited(res, MAX_HTML_BYTES);
    result = parseHtmlFallback(html, selectors);
  }

  return {
    status: 'success',
    data: { url: safe.url, ...result },
    message: `Trích xuất HTML từ ${new URL(safe.url).hostname}${result.title ? `: "${result.title.slice(0, 50)}"` : ''}.`,
  };
}

// --- 3. RSS / Atom Feed Watcher (with optional Data Store deduplication) ---
function parseFeedItems(xml, limit = 20) {
  const items = [];
  const rssRe = /<item\b[\s\S]*?<\/item>/gi;
  const atomRe = /<entry\b[\s\S]*?<\/entry>/gi;
  const blocks = [...xml.matchAll(rssRe)].map(m => m[0]);
  const isAtom = blocks.length === 0;
  const entries = isAtom ? [...xml.matchAll(atomRe)].map(m => m[0]) : blocks;

  const getTag = (block, tag) => {
    const m = new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i').exec(block);
    return m ? unwrapCdata(m[1]) : '';
  };

  for (const block of entries.slice(0, limit)) {
    const title = stripTags(getTag(block, 'title'));
    let link = stripTags(getTag(block, 'link'));
    if (!link) {
      const lm = /<link\b[^>]*href=["']([^"']+)["']/i.exec(block);
      if (lm) link = lm[1].trim();
    }
    const guid = stripTags(getTag(block, isAtom ? 'id' : 'guid')) || link || title;
    const pubDate = stripTags(getTag(block, isAtom ? 'updated' : 'pubDate')) || stripTags(getTag(block, 'published'));
    const summary = stripTags(getTag(block, isAtom ? 'summary' : 'description') || getTag(block, 'content')).slice(0, 400);
    if (title || link) items.push({ guid, title, link, pubDate, summary });
  }
  return items;
}

export async function runRssReader(env, workspaceId, cfg, context, deps) {
  const { datastoreOp, renderTemplate, isSafeExternalUrl, fetchImpl, nowSec } = deps;
  const rawUrl = String(renderTemplate(cfg.url || '', context)).trim();
  const safe = isSafeExternalUrl(rawUrl);
  if (!safe.ok) throw new Error(safe.reason);

  const limit = Math.min(25, Math.max(1, Number(cfg.limit || 10)));
  const dedup = Boolean(cfg.dedup);
  const res = await fetchWithTimeout(fetchImpl, safe.url, {
    method: 'GET',
    headers: { 'user-agent': 'CyberSMA-Autos/0.3', accept: 'application/rss+xml,application/atom+xml,application/xml,text/xml,*/*' },
  });
  if (!res.ok) throw new Error(`Không tải được RSS feed (HTTP ${res.status}).`);
  const xml = await readTextLimited(res, MAX_HTML_BYTES);
  const items = parseFeedItems(xml, limit);

  let newItems = items;
  if (dedup && items.length > 0) {
    const prefix = String(cfg.storePrefix || new URL(safe.url).hostname).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40);
    newItems = [];
    for (const item of items) {
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(item.guid));
      const key = `rss:${prefix}:${toHex(digest).slice(0, 16)}`;
      const seen = await datastoreOp(env.DB, workspaceId, { operation: 'get', key }, nowSec);
      if (!seen.exists) {
        newItems.push(item);
        await datastoreOp(env.DB, workspaceId, { operation: 'set', key, value: item.title.slice(0, 120), ttlSeconds: 14 * 86400 }, nowSec);
      }
    }
  }

  return {
    status: 'success',
    data: { count: items.length, newCount: newItems.length, items, newItems },
    message: dedup ? `Đọc ${items.length} mục RSS (${newItems.length} mục mới).` : `Đọc ${items.length} mục RSS.`,
  };
}

// --- 4. Net / DNS (DoH 1.1.1.1) / HTTP Endpoint Probe ---
export async function runNetProbe(cfg, context, deps) {
  const { renderTemplate, isSafeExternalUrl, fetchImpl } = deps;
  const mode = String(cfg.mode || 'http').toLowerCase();

  if (mode === 'dns') {
    const domain = String(renderTemplate(cfg.domain || cfg.target || '', context)).trim().toLowerCase();
    const recordType = String(cfg.recordType || 'A').toUpperCase();
    if (!domain || !/^[a-z0-9.-]+$/i.test(domain)) throw new Error('Tên miền kiểm tra DNS không hợp lệ.');
    if (!['A', 'AAAA', 'CNAME', 'MX', 'TXT', 'NS'].includes(recordType)) throw new Error(`Loại bản ghi DNS không hợp lệ: ${recordType}`);
    const dohUrl = `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(domain)}&type=${encodeURIComponent(recordType)}`;
    const t0 = Date.now();
    const res = await fetchWithTimeout(fetchImpl, dohUrl, {
      method: 'GET',
      headers: { accept: 'application/dns-json' },
    });
    const latencyMs = Math.max(0, Date.now() - t0);
    if (!res.ok) throw new Error(`DoH query thất bại (HTTP ${res.status}).`);
    const body = await res.json().catch(() => ({}));
    const answers = Array.isArray(body?.Answer)
      ? body.Answer.map(a => ({ name: a.name, type: a.type, ttl: a.TTL, data: a.data }))
      : [];
    return {
      status: 'success',
      data: { mode: 'dns', domain, recordType, dnsStatus: body?.Status ?? -1, latencyMs, answers, values: answers.map(a => a.data) },
      message: `DNS ${recordType} ${domain}: ${answers.length} bản ghi (${latencyMs} ms).`,
    };
  }

  const rawUrl = String(renderTemplate(cfg.url || cfg.target || '', context)).trim();
  const safe = isSafeExternalUrl(rawUrl);
  if (!safe.ok) throw new Error(safe.reason);
  const expectedStatus = Number(cfg.expectedStatus || 200);
  const containsText = cfg.containsText ? String(renderTemplate(cfg.containsText, context)) : '';
  const t0 = Date.now();
  const res = await fetchWithTimeout(fetchImpl, safe.url, {
    method: 'GET',
    headers: { 'user-agent': 'CyberSMA-Autos-Probe/0.3' },
  });
  const latencyMs = Math.max(0, Date.now() - t0);
  const bodyText = containsText ? await readTextLimited(res, 128 * 1024) : '';
  const statusOk = res.status === expectedStatus;
  const textOk = containsText ? bodyText.includes(containsText) : true;
  const ok = statusOk && textOk;
  return {
    status: 'success',
    data: { mode: 'http', url: safe.url, httpStatus: res.status, latencyMs, statusOk, textOk, ok },
    message: `Probe ${new URL(safe.url).hostname}: HTTP ${res.status} (${latencyMs} ms)${ok ? ' ✓' : ' ✗'}.`,
  };
}

// --- 5. Data Format (JSON Parse / HTML Table / CSV / Markdown -> HTML) ---
function csvCell(val) {
  const s = val === null || val === undefined ? '' : (typeof val === 'object' ? JSON.stringify(val) : String(val));
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function renderMarkdownSafe(md) {
  const escaped = escapeHtml(md);
  const lines = escaped.split(/\r?\n/);
  const out = [];
  let inList = false;
  const inline = s => s
    .replace(/`([^`]+)`/g, '<code style="background:#f1f5f9;padding:1px 4px;border-radius:4px">$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" style="color:#1d4ed8">$1</a>');

  for (const raw of lines) {
    const line = raw.trimEnd();
    if (/^[-*]\s+/.test(line)) {
      if (!inList) { out.push('<ul>'); inList = true; }
      out.push(`<li>${inline(line.replace(/^[-*]\s+/, ''))}</li>`);
      continue;
    }
    if (inList) { out.push('</ul>'); inList = false; }
    if (!line.trim()) continue;
    if (line.startsWith('### ')) out.push(`<h3>${inline(line.slice(4))}</h3>`);
    else if (line.startsWith('## ')) out.push(`<h2>${inline(line.slice(3))}</h2>`);
    else if (line.startsWith('# ')) out.push(`<h1>${inline(line.slice(2))}</h1>`);
    else out.push(`<p>${inline(line)}</p>`);
  }
  if (inList) out.push('</ul>');
  return out.join('\n');
}

export function runDataFormat(cfg, context, deps) {
  const { getPathValue, renderTemplate } = deps;
  const op = String(cfg.operation || 'html_table').toLowerCase();

  if (op === 'json_parse') {
    const raw = cfg.input ? String(renderTemplate(cfg.input, context)) : '';
    const parsed = JSON.parse(raw || '{}');
    return { status: 'success', data: { parsed }, message: 'Đã phân tích chuỗi JSON.' };
  }

  if (op === 'markdown_html') {
    const md = String(renderTemplate(cfg.input || '', context));
    const html = renderMarkdownSafe(md);
    return { status: 'success', data: { html }, message: `Đã chuyển Markdown sang HTML (${html.length} ký tự).` };
  }

  const rawRows = cfg.sourceField ? getPathValue(context, cfg.sourceField) : (context._iterItems || context.trigger?.items || []);
  const rows = Array.isArray(rawRows) ? rawRows.slice(0, 200) : [];
  const columns = Array.isArray(cfg.columns) && cfg.columns.length > 0
    ? cfg.columns.map(c => String(c).trim()).filter(Boolean)
    : (typeof cfg.columns === 'string' && cfg.columns.trim()
      ? cfg.columns.split(',').map(c => c.trim()).filter(Boolean)
      : (rows[0] && typeof rows[0] === 'object' ? Object.keys(rows[0]) : ['value']));

  if (op === 'csv_build') {
    const header = columns.map(csvCell).join(',');
    const body = rows.map(r => {
      if (r && typeof r === 'object') return columns.map(c => csvCell(r[c])).join(',');
      return csvCell(r);
    });
    const csv = [header, ...body].join('\n');
    return { status: 'success', data: { csv, rowCount: rows.length, columns }, message: `Đã tạo CSV (${rows.length} dòng).` };
  }

  if (op === 'html_table') {
    const thead = `<tr>${columns.map(c => `<th style="border:1px solid #cbd5e1;padding:6px 10px;background:#f1f5f9;text-align:left;font-size:13px">${escapeHtml(c)}</th>`).join('')}</tr>`;
    const tbody = rows.map(r => {
      const cells = r && typeof r === 'object' ? columns.map(c => r[c] ?? '') : [r ?? ''];
      return `<tr>${cells.map(v => `<td style="border:1px solid #cbd5e1;padding:6px 10px;font-size:13px">${escapeHtml(typeof v === 'object' ? JSON.stringify(v) : v)}</td>`).join('')}</tr>`;
    }).join('');
    const html = `<table style="border-collapse:collapse;width:100%;font-family:Inter,Arial,sans-serif">${thead}${tbody}</table>`;
    return { status: 'success', data: { html, rowCount: rows.length, columns }, message: `Đã dựng bảng HTML (${rows.length} dòng).` };
  }

  throw new Error(`Thao tác Data Format không hợp lệ: "${op}".`);
}

// --- 6. Crypto & Webhook Security Utility (WebCrypto native) ---
export async function runCryptoUtil(env, workspaceId, cfg, context, deps) {
  const { resolveConnectionConfig, renderTemplate } = deps;
  const op = String(cfg.operation || 'sha256').toLowerCase();
  const input = String(renderTemplate(cfg.input ?? '', context));
  const enc = new TextEncoder();

  if (op === 'uuid') {
    const value = crypto.randomUUID();
    return { status: 'success', data: { value }, message: 'Đã sinh UUID v4.' };
  }

  if (op === 'random_token') {
    const len = Math.min(64, Math.max(8, Number(cfg.length || 24)));
    const buf = new Uint8Array(len);
    crypto.getRandomValues(buf);
    const value = base64UrlEncode(buf);
    return { status: 'success', data: { value }, message: `Đã sinh token ngẫu nhiên (${len} byte).` };
  }

  if (op === 'base64_encode') {
    return { status: 'success', data: { value: bytesToBase64(enc.encode(input)) }, message: 'Đã mã hóa Base64.' };
  }

  if (op === 'base64_decode') {
    const value = new TextDecoder().decode(base64ToBytes(input));
    return { status: 'success', data: { value }, message: 'Đã giải mã Base64.' };
  }

  if (op === 'sha256') {
    const digest = await crypto.subtle.digest('SHA-256', enc.encode(input));
    return { status: 'success', data: { value: toHex(digest) }, message: 'Đã tính SHA-256.' };
  }

  if (op === 'hmac_sha256' || op === 'hmac_verify') {
    const conn = cfg.connectionId ? await resolveConnectionConfig(env, workspaceId, cfg.connectionId) : null;
    const secret = String(renderTemplate(cfg.secret || conn?.config?.signingSecret || conn?.config?.bearerToken || conn?.config?.apiKey || '', context));
    if (!secret) throw new Error('Thiếu khóa bí mật (secret) để ký/xác thực HMAC.');
    const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    const sig = toHex(await crypto.subtle.sign('HMAC', key, enc.encode(input)));
    if (op === 'hmac_sha256') {
      return { status: 'success', data: { value: sig, signature: `sha256=${sig}` }, message: 'Đã tạo chữ ký HMAC-SHA256.' };
    }
    const provided = String(renderTemplate(cfg.signature || '', context)).trim().toLowerCase().replace(/^sha256=/, '');
    const valid = Boolean(provided) && constantTimeEqual(sig, provided);
    if (!valid && cfg.failOnMismatch !== false) {
      throw new Error('Chữ ký HMAC không hợp lệ (webhook bị từ chối).');
    }
    return { status: 'success', data: { valid, expected: valid ? sig : undefined }, message: valid ? 'Chữ ký HMAC hợp lệ ✓.' : 'Chữ ký HMAC không khớp ✗.' };
  }

  throw new Error(`Thao tác Crypto không hợp lệ: "${op}".`);
}

// --- 7. Google Sheets (Service Account JWT RS256 via WebCrypto) ---
function pemToPkcs8(pem) {
  const clean = String(pem || '')
    .replace(/-----BEGIN [^-]+-----/g, '')
    .replace(/-----END [^-]+-----/g, '')
    .replace(/\\n/g, '')
    .replace(/\s+/g, '');
  return base64ToBytes(clean);
}

async function getGoogleAccessToken(connId, config, fetchImpl, nowSec) {
  const cached = sheetsTokenCache.get(connId);
  if (cached && cached.expiresAt > nowSec + 60) return cached.token;
  if (!config?.clientEmail || !config?.privateKeyPem) {
    throw new Error('Kết nối Google Sheets thiếu clientEmail hoặc privateKeyPem.');
  }
  const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = base64UrlEncode(JSON.stringify({
    iss: config.clientEmail,
    scope: 'https://www.googleapis.com/auth/spreadsheets',
    aud: 'https://oauth2.googleapis.com/token',
    iat: nowSec,
    exp: nowSec + 3600,
  }));
  const signingInput = `${header}.${claim}`;
  const cryptoKey = await crypto.subtle.importKey(
    'pkcs8',
    pemToPkcs8(config.privateKeyPem),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', cryptoKey, new TextEncoder().encode(signingInput));
  const jwt = `${signingInput}.${base64UrlEncode(sig)}`;
  const res = await fetchWithTimeout(fetchImpl, 'https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwt,
    }).toString(),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body?.access_token) {
    throw new Error(`Lấy OAuth2 token Google thất bại: ${body?.error_description || body?.error || `HTTP ${res.status}`}`);
  }
  sheetsTokenCache.set(connId, { token: body.access_token, expiresAt: nowSec + Number(body.expires_in || 3600) });
  return body.access_token;
}

export async function runGoogleSheets(env, workspaceId, cfg, context, deps) {
  const { resolveConnectionConfig, renderTemplate, fetchImpl, nowSec } = deps;
  if (!cfg.connectionId) throw new Error('Vui lòng chọn kết nối Google Sheets (Service Account).');
  const conn = await resolveConnectionConfig(env, workspaceId, cfg.connectionId);
  const spreadsheetId = String(renderTemplate(cfg.spreadsheetId || conn.config?.spreadsheetId || '', context)).trim();
  const range = String(renderTemplate(cfg.range || 'Sheet1!A:Z', context)).trim();
  if (!spreadsheetId) throw new Error('Thiếu Spreadsheet ID.');

  const op = String(cfg.operation || 'read_rows').toLowerCase();
  const token = await getGoogleAccessToken(conn.id, conn.config, fetchImpl, nowSec);
  const base = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}`;
  const headers = { authorization: `Bearer ${token}`, 'content-type': 'application/json' };

  if (op === 'append_row') {
    const rawValues = Array.isArray(cfg.values)
      ? cfg.values.map(v => renderTemplate(v, context))
      : String(renderTemplate(cfg.values || '', context)).split(',').map(s => s.trim());
    const res = await fetchWithTimeout(fetchImpl, `${base}:append?valueInputOption=USER_ENTERED`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ values: [rawValues] }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`Google Sheets append lỗi: ${body?.error?.message || `HTTP ${res.status}`}`);
    return {
      status: 'success',
      data: { updatedRange: body?.updates?.updatedRange || '', updatedRows: body?.updates?.updatedRows || 1, values: rawValues },
      message: `Đã thêm 1 dòng vào ${range}.`,
    };
  }

  const res = await fetchWithTimeout(fetchImpl, base, { method: 'GET', headers });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Google Sheets read lỗi: ${body?.error?.message || `HTTP ${res.status}`}`);
  const rows = Array.isArray(body?.values) ? body.values : [];
  const headerRow = rows[0] || [];
  const objects = rows.slice(1).map(r => Object.fromEntries(headerRow.map((h, i) => [String(h), r[i] ?? ''])));

  if (op === 'lookup_row') {
    const col = String(cfg.matchColumn || headerRow[0] || '').trim();
    const expected = String(renderTemplate(cfg.matchValue || '', context)).trim().toLowerCase();
    const found = objects.find(o => String(o[col] ?? '').trim().toLowerCase() === expected) || null;
    return {
      status: 'success',
      data: { found: Boolean(found), row: found, matchColumn: col },
      message: found ? `Tìm thấy dòng khớp "${col}".` : `Không tìm thấy dòng khớp "${col}".`,
    };
  }

  return {
    status: 'success',
    data: { rowCount: objects.length, headers: headerRow, rows: objects.slice(0, 100) },
    message: `Đã đọc ${objects.length} dòng từ ${range}.`,
  };
}

// --- 8. AI Node (Cloudflare Workers AI free w/ daily quota + BYOK Gemini / OpenAI) ---
function parseJsonLoose(rawText) {
  const s = String(rawText || '').trim();
  const stripped = s.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  try {
    return JSON.parse(stripped);
  } catch {
    const m = /\{[\s\S]*\}/.exec(stripped);
    if (m) {
      try { return JSON.parse(m[0]); } catch { /* fallback to null */ }
    }
    return null;
  }
}

export async function runAiNode(env, workspaceId, cfg, context, deps) {
  const { resolveConnectionConfig, datastoreOp, renderTemplate, fetchImpl, nowSec } = deps;
  const provider = String(cfg.provider || 'workers_ai').toLowerCase();
  const task = String(cfg.task || 'summarize').toLowerCase();
  const userInput = String(renderTemplate(cfg.input || cfg.prompt || '', context)).trim().slice(0, 6000);
  if (!userInput) throw new Error('Thiếu nội dung đầu vào cho AI Node.');

  const taskPrompts = {
    summarize: 'Tóm tắt ngắn gọn bằng tiếng Việt (3–5 ý chính), rõ ràng, không bịa thông tin.',
    classify: 'Phân loại yêu cầu IT sau và CHỈ trả về JSON hợp lệ dạng {"category":"hardware|software|network|access|support|other","priority":"low|medium|high|urgent","reason":"lý do ngắn tiếng Việt"}.',
    extract_json: `Trích xuất dữ liệu có cấu trúc và CHỈ trả về JSON hợp lệ theo mô tả: ${renderTemplate(cfg.schemaHint || 'các trường chính trong văn bản', context)}.`,
    translate_vi: 'Dịch chính xác nội dung sau sang tiếng Việt tự nhiên, giữ nguyên thuật ngữ kỹ thuật cần thiết.',
    custom: String(renderTemplate(cfg.systemPrompt || 'Bạn là trợ lý tự động hóa CyberSMA, trả lời ngắn gọn bằng tiếng Việt.', context)),
  };
  const systemPrompt = taskPrompts[task] || taskPrompts.summarize;
  let outputText = '';
  let modelUsed = '';

  if (provider === 'workers_ai') {
    if (!env.AI?.run) {
      throw new Error('Workers AI binding chưa sẵn sàng — hãy chọn Gemini hoặc OpenAI (BYOK) trong Connections.');
    }
    const maxPerDay = context?.unlimitedSaasLimits
      ? 100000
      : Math.max(1, Number(env.MAX_AI_CALLS_PER_DAY || DEFAULT_MAX_AI_CALLS_PER_DAY));
    const dayKey = new Date(nowSec * 1000).toISOString().slice(0, 10);
    const quotaKey = `ai_quota:${dayKey}`;
    const used = await datastoreOp(env.DB, workspaceId, { operation: 'get', key: quotaKey }, nowSec);
    if (Number(used.value || 0) >= maxPerDay) {
      throw new Error(`Workspace đã chạm giới hạn ${maxPerDay} lượt Workers AI miễn phí/ngày. Dùng kết nối BYOK Gemini/OpenAI để chạy không giới hạn.`);
    }
    modelUsed = String(cfg.model || '@cf/meta/llama-3.1-8b-instruct');
    const aiRes = await env.AI.run(modelUsed, {
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userInput },
      ],
      max_tokens: Math.min(1024, Math.max(64, Number(cfg.maxTokens || 512))),
    });
    outputText = String(aiRes?.response ?? aiRes?.result?.response ?? '').trim();
    await datastoreOp(env.DB, workspaceId, { operation: 'increment', key: quotaKey, delta: 1, ttlSeconds: 2 * 86400 }, nowSec);
  } else if (provider === 'gemini') {
    if (!cfg.connectionId) throw new Error('Vui lòng chọn kết nối Gemini API Key.');
    const conn = await resolveConnectionConfig(env, workspaceId, cfg.connectionId);
    const apiKey = String(conn.config?.apiKey || conn.config?.bearerToken || '').trim();
    if (!apiKey) throw new Error('Kết nối Gemini thiếu API Key.');
    modelUsed = String(cfg.model || conn.config?.model || 'gemini-2.0-flash');
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelUsed)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetchWithTimeout(fetchImpl, url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: userInput }] }],
      }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`Gemini API lỗi: ${body?.error?.message || `HTTP ${res.status}`}`);
    outputText = String(body?.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || '').trim();
  } else if (provider === 'openai') {
    if (!cfg.connectionId) throw new Error('Vui lòng chọn kết nối OpenAI (hoặc API tương thích).');
    const conn = await resolveConnectionConfig(env, workspaceId, cfg.connectionId);
    const apiKey = String(conn.config?.apiKey || conn.config?.bearerToken || '').trim();
    if (!apiKey) throw new Error('Kết nối OpenAI thiếu API Key.');
    modelUsed = String(cfg.model || conn.config?.model || 'gpt-4o-mini');
    const baseUrl = String(conn.config?.url || 'https://api.openai.com/v1/chat/completions').trim();
    const res = await fetchWithTimeout(fetchImpl, baseUrl, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: modelUsed,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userInput },
        ],
      }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`OpenAI API lỗi: ${body?.error?.message || `HTTP ${res.status}`}`);
    outputText = String(body?.choices?.[0]?.message?.content || '').trim();
  } else {
    throw new Error(`Provider AI không hợp lệ: "${provider}".`);
  }

  const parsed = ['classify', 'extract_json'].includes(task) ? parseJsonLoose(outputText) : null;
  return {
    status: 'success',
    data: {
      provider,
      model: modelUsed,
      task,
      text: outputText,
      ...(parsed ? { json: parsed } : {}),
    },
    message: `AI (${provider} · ${task}) hoàn tất.`,
  };
}
