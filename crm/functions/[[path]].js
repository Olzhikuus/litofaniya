// Cloudflare Pages: все адреса этого проекта обрабатывает worker.js
import worker from '../worker.js';
export const onRequest = (ctx) => worker.fetch(ctx.request, ctx.env);
