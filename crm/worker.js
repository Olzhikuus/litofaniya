/* Литофания: приём заказов → Telegram.
   Cloudflare Worker. Секреты (задаются командой setup.sh, в коде их нет):
     TG_TOKEN  — токен бота от @BotFather
     TG_CHAT   — id чата, куда приходят заказы (ваш личный чат с ботом или группа)
     TG_SECRET — случайная строка: подпись билета заказа и проверка вебхука Telegram
   Заказ приходит тремя запросами, чтобы не упираться в лимиты бесплатного тарифа:
     POST /order        JSON с контактами и составом → сообщение с кнопками статуса, ответ {number, ticket}
     POST /order/photo  ?t=билет&c=подпись, тело = jpeg → фото ответом на сообщение заказа
     POST /order/file   ?t=билет&name=имя.3mf, тело = файл → документ ответом на сообщение заказа
   Кнопки статуса (вебхук /tg) меняют строку «Статус:» в сообщении — это и есть CRM в Telegram. */

const STATUSES = [
  ['new', 'новый'], ['ok', 'принят'], ['print', 'в печати'], ['ready', 'готов'], ['done', 'отдан'], ['no', 'отказ'],
];
const MAX_FILE = 45 * 1024 * 1024, MAX_PHOTO = 8 * 1024 * 1024, TICKET_TTL = 2 * 3600 * 1000;

export default {
  async fetch(req, env) {
    const url = new URL(req.url), cors = corsFor(req, env);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    try {
      if (url.pathname === '/health') return json({ ok: true, ready: ready(env) }, 200, cors);
      if (url.pathname === '/tg' && req.method === 'POST') return await webhook(req, env);
      if (!ready(env)) return json({ ok: false, error: 'Приём заказов ещё не настроен. Напишите нам напрямую.' }, 503, cors);
      if (url.pathname === '/order' && req.method === 'POST') return await newOrder(req, env, cors);
      if (url.pathname === '/order/photo' && req.method === 'POST') return await attach(req, env, cors, url, 'photo');
      if (url.pathname === '/order/file' && req.method === 'POST') return await attach(req, env, cors, url, 'file');
      if (url.pathname === '/ping' && req.method === 'POST') {
        if (req.headers.get('x-setup') !== env.TG_SECRET) return json({ ok: false }, 403, cors);
        await tg(env, 'sendMessage', { chat_id: env.TG_CHAT, text: 'Бот подключён: заказы с сайта «Литофания» будут приходить сюда.' });
        return json({ ok: true }, 200, cors);
      }
      return new Response('Литофания: приём заказов', { status: 404, headers: cors });
    } catch (e) {
      return json({ ok: false, error: 'Не удалось отправить: ' + (e && e.message || e) }, 500, cors);
    }
  },
};

const ready = (env) => !!(env.TG_TOKEN && env.TG_CHAT && env.TG_SECRET);

function corsFor(req, env) {
  const allow = String(env.ALLOW_ORIGIN || '').split(',').map(s => s.trim()).filter(Boolean);
  const o = req.headers.get('origin') || '';
  return {
    'Access-Control-Allow-Origin': allow.includes(o) ? o : allow[0] || '*',
    'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
    'Access-Control-Allow-Headers': 'content-type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}
function json(o, status, headers) {
  return new Response(JSON.stringify(o), { status, headers: { ...headers, 'content-type': 'application/json; charset=utf-8' } });
}

async function tg(env, method, body) {
  const base = env.TG_API || 'https://api.telegram.org';
  const init = body instanceof FormData ? { method: 'POST', body } : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) };
  const r = await fetch(`${base}/bot${env.TG_TOKEN}/${method}`, init);
  const d = await r.json().catch(() => ({}));
  if (!d.ok) throw new Error('Telegram: ' + (d.description || r.status));
  return d.result;
}

// ---------- билет: номер заказа + id сообщения, подписанные TG_SECRET
async function hmac(env, s) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.TG_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(s)));
  return [...sig.slice(0, 16)].map(b => b.toString(16).padStart(2, '0')).join('');
}
async function makeTicket(env, mid, number) {
  const body = `${mid}.${Date.now()}.${number}`;
  return body + '.' + await hmac(env, body);
}
async function readTicket(env, t) {
  const p = String(t || '').split('.');
  if (p.length !== 4) return null;
  const body = p.slice(0, 3).join('.');
  if (await hmac(env, body) !== p[3]) return null;
  if (Date.now() - +p[1] > TICKET_TTL) return null;
  return { mid: +p[0], number: p[2] };
}

// ---------- новый заказ
const clean = (v, n) => String(v ?? '').replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim().slice(0, n);
function orderNumber() {
  const d = new Date(Date.now() + 5 * 3600 * 1000);            // время Алматы
  const p = (x) => String(x).padStart(2, '0');
  const r = 'ABCDEFGHJKMNPQRSTUVWXYZ'[Math.floor(Math.random() * 23)];
  return `${p(d.getUTCDate())}${p(d.getUTCMonth() + 1)}-${p(d.getUTCHours())}${p(d.getUTCMinutes())}${r}`;
}
function statusLine(code, who) {
  const s = STATUSES.find(x => x[0] === code) || STATUSES[0];
  return `Статус: ${s[1]}` + (who ? ` · ${who}` : '');
}
function keyboard() {
  const b = STATUSES.slice(1).map(([c, t]) => ({ text: t[0].toUpperCase() + t.slice(1), callback_data: 'st:' + c }));
  return { inline_keyboard: [b.slice(0, 3), b.slice(3)] };
}

async function newOrder(req, env, cors) {
  const len = +(req.headers.get('content-length') || 0);
  if (len > 64 * 1024) return json({ ok: false, error: 'Слишком большой заказ' }, 413, cors);
  const m = await req.json();
  if (m.site) return json({ ok: true, number: '—', ticket: '' }, 200, cors);          // ловушка для ботов
  const name = clean(m.name, 80), phone = clean(m.phone, 30);
  if (!name || phone.replace(/\D/g, '').length < 6) return json({ ok: false, error: 'Укажите имя и телефон' }, 400, cors);
  const number = orderNumber();
  const items = Array.isArray(m.items) ? m.items.slice(0, 30) : [];
  const lines = [
    `Новый заказ № ${number}`,
    statusLine('new'),
    '',
    `Имя: ${name}`,
    `Телефон: ${phone}`,
    `Связь: ${clean(m.via, 20) || '—'}`,
    `Город и доставка: ${clean(m.city, 120) || '—'}`,
  ];
  const note = clean(m.note, 1000);
  if (note) lines.push(`Комментарий: ${note}`);
  lines.push('', 'Состав:');
  items.forEach((it, i) => {
    lines.push(`${i + 1}. ${clean(it.title, 80)} × ${Math.max(1, Math.min(99, +it.qty || 1))}` +
      (it.price ? ` — ${clean(it.price, 20)}/шт` : ''));
    const d = [clean(it.photos, 20), clean(it.colors, 160), clean(it.light, 60)].filter(Boolean).join(' · ');
    if (d) lines.push('   ' + d);
  });
  const t = m.total || {};
  lines.push('', `Итого: ${clean(t.cost, 30) || '—'}`);
  const tech = [clean(t.grams, 30), clean(t.time, 30), clean(t.plates, 30), clean(t.garlands, 60)].filter(Boolean).join(' · ');
  if (tech) lines.push(tech);
  if (m.filaments) lines.push(`Катушки: ${clean(m.filaments, 300)}`);
  lines.push('', 'Фото и файл 3MF — ответами ниже.');
  const msg = await tg(env, 'sendMessage', { chat_id: env.TG_CHAT, text: lines.join('\n').slice(0, 4000), reply_markup: keyboard() });
  return json({ ok: true, number, ticket: await makeTicket(env, msg.message_id, number) }, 200, cors);
}

async function attach(req, env, cors, url, kind) {
  const tk = await readTicket(env, url.searchParams.get('t'));
  if (!tk) return json({ ok: false, error: 'Заказ устарел, отправьте ещё раз' }, 403, cors);
  const len = +(req.headers.get('content-length') || 0), max = kind === 'file' ? MAX_FILE : MAX_PHOTO;
  if (len > max) return json({ ok: false, error: kind === 'file' ? 'Файл больше 45 МБ: уменьшите качество сетки' : 'Фото слишком большое' }, 413, cors);
  const buf = await req.arrayBuffer();
  if (!buf.byteLength || buf.byteLength > max) return json({ ok: false, error: 'Пустой или слишком большой файл' }, 413, cors);
  const fd = new FormData();
  fd.append('chat_id', env.TG_CHAT);
  fd.append('reply_parameters', JSON.stringify({ message_id: tk.mid, allow_sending_without_reply: true }));
  if (kind === 'photo') {
    fd.append('caption', `№ ${tk.number} · ${clean(url.searchParams.get('c'), 200)}`);
    fd.append('photo', new Blob([buf], { type: 'image/jpeg' }), 'foto.jpg');
    await tg(env, 'sendPhoto', fd);
  } else {
    const name = clean(url.searchParams.get('name'), 80).replace(/[^\w.\-]+/g, '_') || 'zakaz.3mf';
    fd.append('caption', `№ ${tk.number} · файл для Bambu Studio`);
    fd.append('document', new Blob([buf], { type: 'application/octet-stream' }), name);
    await tg(env, 'sendDocument', fd);
  }
  return json({ ok: true }, 200, cors);
}

// ---------- кнопки статуса
async function webhook(req, env) {
  if (!env.TG_SECRET || req.headers.get('x-telegram-bot-api-secret-token') !== env.TG_SECRET) return new Response('no', { status: 403 });
  const u = await req.json().catch(() => ({}));
  const q = u.callback_query;
  if (!q || !q.message || String(q.message.chat.id) !== String(env.TG_CHAT) || !/^st:\w+$/.test(q.data || '')) return new Response('ok');
  const code = q.data.slice(3);
  const d = new Date(Date.now() + 5 * 3600 * 1000), p = (x) => String(x).padStart(2, '0');
  const who = `${clean(q.from.first_name, 30)}, ${p(d.getUTCDate())}.${p(d.getUTCMonth() + 1)} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
  const text = String(q.message.text || '').replace(/^Статус:.*$/m, statusLine(code, who));
  const s = STATUSES.find(x => x[0] === code);
  try {
    await tg(env, 'editMessageText', { chat_id: q.message.chat.id, message_id: q.message.message_id, text, reply_markup: keyboard() });
  } catch (e) { /* тот же статус — Telegram отвечает «not modified» */ }
  await tg(env, 'answerCallbackQuery', { callback_query_id: q.id, text: s ? 'Статус: ' + s[1] : '' }).catch(() => {});
  return new Response('ok');
}
