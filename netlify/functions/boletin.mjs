const reply = (code, ok = false) =>
  new Response(JSON.stringify({ ok }), {
    status: code,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
const subject = "Gracias por visitar BlogDeCafé | Una mejor taza en casa";
const text =
  "Gracias por compartir tu tiempo con BlogDeCafé.\n\nAgradecemos tus comentarios y tu interés. BlogDeCafé es un proyecto educativo creado para aprender desarrollo web. Tu comentario no se ha transmitido y no se dará seguimiento a tu mensaje.\n\nUNA MEJOR TAZA EN CASA\nPrueba 15 g de café por 250 ml de agua como punto de partida. Muele justo antes de preparar y ajusta la molienda y la proporción a tu gusto. Conserva los granos en un recipiente hermético, lejos de luz, humedad y calor.\n\nGracias por acompañarnos en este aprendizaje. Este es un correo único de cortesía, no una suscripción.\nBlogDeCafé";
const html = `<!doctype html><html lang="es"><body style="margin:0;background:#f6f0eb;font-family:Arial,sans-serif;color:#30211c"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px"><table role="presentation" width="600" style="max-width:100%;background:white" cellpadding="0" cellspacing="0"><tr><td style="padding:30px;background:#17120f;color:white;font-size:28px">Blog<b>DeCafé</b><div style="font-size:12px;color:#e5d8cf;margin-top:8px">BOLETÍN DE CORTESÍA · PROYECTO EDUCATIVO</div></td></tr><tr><td style="padding:28px;line-height:1.7"><h1 style="font-size:25px;color:#784D3C">Gracias por compartir tu tiempo</h1><p>Agradecemos tus comentarios y tu interés. BlogDeCafé es un proyecto educativo creado para aprender desarrollo web. <b>Tu comentario no se ha transmitido y no se dará seguimiento a tu mensaje.</b></p><div style="background:#faf6f2;border-left:4px solid #784D3C;padding:18px"><h2 style="font-size:20px;margin-top:0;color:#784D3C">Una mejor taza en casa</h2><p>Prueba <b>15 g de café por 250 ml de agua</b> como punto de partida. Muele justo antes de preparar y ajusta la molienda y la proporción a tu gusto.</p><p>Conserva los granos en un recipiente hermético, lejos de luz, humedad y calor.</p></div><p>Gracias por acompañarnos en este aprendizaje.</p></td></tr><tr><td style="background:#17120f;color:#e5d8cf;padding:20px;font-size:13px">Este es un correo único de cortesía, no una suscripción.<br>BlogDeCafé · Proyecto educativo</td></tr></table></td></tr></table></body></html>`;
export default async function (request) {
  if (request.method !== "POST") return reply(405);
  const url = new URL(request.url);
  if (request.headers.get("origin") !== url.origin) return reply(403);
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    return reply(415);
  const {
    RESEND_API_KEY,
    BOLETIN_FROM,
    TURNSTILE_SECRET_KEY,
    TURNSTILE_SITE_KEY,
  } = process.env;
  if (
    !RESEND_API_KEY ||
    !BOLETIN_FROM ||
    !TURNSTILE_SECRET_KEY ||
    !TURNSTILE_SITE_KEY
  )
    return reply(503);
  try {
    const raw = await request.text();
    if (raw.length > 6000) return reply(413);
    const b = JSON.parse(raw);
    if (!b || typeof b !== "object") return reply(400);
    const { email, consent, token, website } = b;
    if (
      website ||
      consent !== true ||
      typeof email !== "string" ||
      email.length > 254 ||
      !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email) ||
      typeof token !== "string" ||
      !token ||
      token.length > 2048
    )
      return reply(400);
    const check = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        body: new URLSearchParams({
          secret: TURNSTILE_SECRET_KEY,
          response: token,
        }),
        signal: AbortSignal.timeout(8000),
      },
    );
    if (!check.ok) return reply(502);
    const result = await check.json();
    if (!result.success || result.hostname !== url.hostname) return reply(403);
    const sent = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: BOLETIN_FROM,
        to: [email],
        subject,
        html,
        text,
      }),
      signal: AbortSignal.timeout(10000),
    });
    return sent.ok ? reply(200, true) : reply(502);
  } catch {
    return reply(400);
  }
}
export const config = {
  path: "/api/boletin",
  rateLimit: { windowSize: 180, windowLimit: 3, aggregateBy: ["ip", "domain"] },
};
