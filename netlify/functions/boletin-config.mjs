export default async function () {
  const siteKey = process.env.TURNSTILE_SITE_KEY || "";
  const enabled = Boolean(
    siteKey &&
    process.env.TURNSTILE_SECRET_KEY &&
    process.env.RESEND_API_KEY &&
    process.env.BOLETIN_FROM,
  );
  return new Response(
    JSON.stringify({ enabled, siteKey: enabled ? siteKey : "" }),
    {
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      },
    },
  );
}
export const config = { path: "/api/boletin-config" };
