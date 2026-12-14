"use strict";
const $ = (id) => document.getElementById(id);
const FAV = "blogdecafe:favoritos:v1";
const REG = "blogdecafe:inscripcion:v1:";
const norm = (text) =>
  String(text)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
function read(key, fallback) {
  try {
    const s = localStorage.getItem(key);
    return s === null ? fallback : JSON.parse(s);
  } catch {
    return fallback;
  }
}
function status(el, text, error = false) {
  if (!el) return;
  el.textContent = text;
  el.className = error ? "estado-error" : "estado-exito";
}
function favorites() {
  const a = read(FAV, []);
  return Array.isArray(a) ? a.filter((x) => typeof x === "string") : [];
}
function refreshFavorites() {
  const saved = favorites();
  document.querySelectorAll("[data-favorito]").forEach((btn) => {
    const yes = saved.includes(btn.dataset.favorito);
    btn.setAttribute("aria-pressed", String(yes));
    btn.textContent = yes ? "★ Quitar favorito" : "☆ Guardar favorito";
  });
  if ($("contador-favoritos"))
    $("contador-favoritos").textContent = `(${saved.length})`;
  filterArticles();
}
function filterArticles() {
  if (!$("buscar")) return;
  const query = norm($("buscar").value).split(/\s+/).filter(Boolean),
    category = $("categoria").value,
    only = $("solo-favoritos").checked,
    saved = favorites();
  const entries = [...document.querySelectorAll("[data-articulo]")];
  let count = 0;
  entries.forEach((el) => {
    const txt = norm(el.textContent + " " + el.dataset.categoria);
    const show =
      query.every((q) => txt.includes(q)) &&
      (!category || category === el.dataset.categoria) &&
      (!only || saved.includes(el.dataset.articulo));
    el.hidden = !show;
    if (show) count++;
  });
  $("estado-busqueda").textContent = `${count} de ${entries.length} artículos`;
  $("sin-resultados").hidden = count !== 0;
}
document.querySelectorAll("[data-favorito]").forEach((btn) =>
  btn.addEventListener("click", () => {
    const saved = favorites(),
      id = btn.dataset.favorito;
    try {
      localStorage.setItem(
        FAV,
        JSON.stringify(
          saved.includes(id) ? saved.filter((x) => x !== id) : [...saved, id],
        ),
      );
      refreshFavorites();
    } catch {
      window.alert("No fue posible guardar el favorito en este navegador.");
    }
  }),
);
if ($("buscar")) {
  $("buscar").addEventListener("input", filterArticles);
  $("categoria").addEventListener("change", filterArticles);
  $("solo-favoritos").addEventListener("change", filterArticles);
}
refreshFavorites();
window.addEventListener("storage", (e) => {
  if (e.key === FAV || e.key === null) refreshFavorites();
});
const reg = $("inscripcion");
if (reg) {
  reg.querySelector("button[type=submit]").disabled = false;
  const key = REG + reg.dataset.curso,
    msg = $("estado-inscripcion"),
    del = $("borrar-inscripcion");
  const sync = () => {
    const current = read(key, null);
    const has = !!(
      current &&
      typeof current.nombre === "string" &&
      typeof current.email === "string"
    );
    reg.hidden = has;
    del.hidden = !has;
    if (has)
      status(
        msg,
        `Inscripción de demostración guardada para ${current.nombre}. No reserva una plaza real.`,
      );
  };
  reg.addEventListener("submit", (e) => {
    e.preventDefault();
    const nombre = $("nombre-curso").value.trim(),
      email = $("email-curso").value.trim();
    if (!nombre) {
      status(msg, "Ingresa tu nombre.", true);
      return;
    }
    try {
      localStorage.setItem(
        key,
        JSON.stringify({ nombre, email, fecha: new Date().toISOString() }),
      );
      reg.reset();
      sync();
    } catch {
      status(msg, "No se pudo guardar la inscripción en este navegador.", true);
    }
  });
  del.addEventListener("click", () => {
    try {
      localStorage.removeItem(key);
      reg.reset();
      sync();
      status(msg, "Inscripción local eliminada.");
    } catch {
      status(msg, "No se pudo eliminar la inscripción.", true);
    }
  });
  sync();
  window.addEventListener("storage", (e) => {
    if (e.key === key || e.key === null) {
      sync();
      if (!reg.hidden) status(msg, "");
    }
  });
}
const contact = $("contacto");
if (contact) {
  const send = $("enviar-contacto"),
    msg = $("estado-contacto");
  let widget = null,
    token = "";
  send.disabled = true;
  const init = async () => {
    try {
      const r = await fetch("/api/boletin-config", {
        headers: { Accept: "application/json" },
        cache: "no-store",
      });
      if (!r.ok) throw new Error();
      const cfg = await r.json();
      if (!cfg.enabled || !cfg.siteKey) throw new Error();
      const script = document.createElement("script");
      script.src =
        "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      script.async = true;
      script.onload = () => {
        try {
          widget = window.turnstile.render("#captcha", {
            sitekey: cfg.siteKey,
            callback: (t) => {
              token = t;
              send.disabled = false;
              status(msg, "");
            },
            "expired-callback": () => {
              token = "";
              send.disabled = true;
            },
            "error-callback": () => {
              token = "";
              send.disabled = true;
              status(
                msg,
                "No se pudo verificar la solicitud. Recarga la página.",
                true,
              );
            },
          });
        } catch {
          status(msg, "No se pudo iniciar la verificación.", true);
        }
      };
      script.onerror = () =>
        status(msg, "No se pudo cargar la verificación de seguridad.", true);
      document.head.appendChild(script);
    } catch {
      status(
        msg,
        "El servicio de correo aún no está habilitado. Puedes leer el boletín de ejemplo sin enviar tus datos.",
        true,
      );
    }
  };
  contact.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (
      !token ||
      !$("consentimiento").checked ||
      !$("nombre").value.trim() ||
      !$("mensaje").value.trim()
    ) {
      status(msg, "Completa el formulario y la verificación.", true);
      return;
    }
    send.disabled = true;
    status(msg, "Solicitando el correo de cortesía…");
    try {
      const r = await fetch("/api/boletin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: $("email").value.trim(),
          consent: true,
          token,
          website: $("website").value,
        }),
      });
      if (r.status === 429)
        throw new Error("Demasiadas solicitudes. Intenta más tarde.");
      if (!r.ok)
        throw new Error("No se pudo solicitar el correo. Intenta más tarde.");
      const data = await r.json();
      if (data.ok !== true)
        throw new Error("No se pudo confirmar la solicitud.");
      contact.reset();
      status(
        msg,
        "Gracias. El proveedor aceptó el correo de cortesía para su envío. Tu comentario no se ha transmitido. Revisa tu bandeja y correo no deseado.",
      );
    } catch (err) {
      status(msg, err.message || "No se pudo solicitar el correo.", true);
    } finally {
      token = "";
      if (widget !== null) window.turnstile.reset(widget);
      send.disabled = true;
    }
  });
  init();
}
