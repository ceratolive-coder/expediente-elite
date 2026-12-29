/* Expediente 40 · app de 40 días
   Prototipo local, sin dependencias, sin cookies ni tracking. */

(function () {
  "use strict";

  const STORAGE_KEY = "expediente40:v1";
  const ACCESS_KEY = "expediente40:access:v2";
  const OLD_ACCESS_KEY = "expediente40:access";
  const DEVICE_KEY = "expediente40:device";
  const SUPABASE_URL = "https://awehcozrsslbxazqmkpo.supabase.co";
  const SUPABASE_KEY = "sb_publishable_VlGZzHSlz1Twnw8Ck24f0Q_oSXwhlzq";
  const WHATSAPP_URL = "https://chat.whatsapp.com/LAghv2UEDrnHvbUw3aBIl1"; // comunidad Expediente 40
  const TOTAL_DAYS = 40;

  const INCLUDED = [
    {
      tag: "PDF",
      title: "Códice de Posicionamiento Premium",
      desc: "El marco completo: precio, escasez, acceso y pertenencia. Úsalo como mapa de las cuatro fases.",
      foot: "Incluido",
      href: "bonos/codice.pdf",
      cta: "Abrir PDF"
    },
    {
      tag: "Herramienta",
      title: "Calculadora de Precio",
      desc: "Costos, tiempo, margen y tres niveles. Para saber qué número sostiene tu promesa.",
      foot: "Incluido",
      href: "calculadora.html",
      cta: "Abrir calculadora"
    },
    {
      tag: "Plantilla",
      title: "Guion de Oferta",
      desc: "Promesa, precio, acceso y objeciones. Una conversación ordenada para vender sin perseguir.",
      foot: "Incluido",
      href: "bonos/guion-de-oferta.html",
      cta: "Abrir guion"
    },
    {
      tag: "Planner",
      title: "Enfoque semanal",
      desc: "Una página para cada semana: qué funcionó, qué se traba y un solo foco.",
      foot: "Incluido",
      href: "bonos/enfoque-semanal.html",
      cta: "Abrir planner"
    }
  ];

  const ADDONS = [
    {
      tag: "Add-on",
      title: "Protocolo de Reenganche",
      desc: "Para los días en que se cae la semana: 4 audios de rescate, 4 anclas de 60 segundos y un plan de 24 horas para retomar.",
      price: "COP 24.900",
      regular: "COP 49.900",
      foot: "Se activa con tu compra",
      entitlement: "protocol",
      href: "../addons/protocolo-de-reenganche.html"
    },
    {
      tag: "Add-on",
      title: "Kit de Campo · 40 fichas",
      desc: "El sistema imprimible: tracker mural, 40 fichas diarias, planner y certificado de cierre.",
      price: "COP 24.900",
      regular: "COP 49.900",
      foot: "Se activa con tu compra",
      entitlement: "kit",
      href: "../addons/kit-de-campo.pdf"
    }
  ];

  let data = null;
  let dayMap = new Map();
  let state = loadState();
  let openDay = null;
  let installPrompt = null;
  let entitlements = { protocol: false, kit: false };
  let accessCode = null;

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { completed: [], journal: {}, startedAt: null };
      const parsed = JSON.parse(raw);
      return {
        completed: Array.isArray(parsed.completed) ? parsed.completed : [],
        journal: parsed.journal && typeof parsed.journal === "object" ? parsed.journal : {},
        startedAt: parsed.startedAt || null
      };
    } catch (e) {
      return { completed: [], journal: {}, startedAt: null };
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      // Si localStorage no está disponible, la app sigue funcionando en memoria.
    }
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function isDone(day) {
    return state.completed.includes(day);
  }

  function isUnlocked(day) {
    if (day === 1) return true;
    return isDone(day) || isDone(day - 1) || (dayMap.has(day - 1) && state.completed.includes(day - 1));
  }

  function currentDay() {
    const days = data.days.map((d) => d.day).sort((a, b) => a - b);
    for (const day of days) {
      if (!isDone(day)) return day;
    }
    return null;
  }

  function nextAfter(day) {
    const days = data.days.map((d) => d.day).sort((a, b) => a - b);
    return days.find((d) => d > day) || null;
  }

  function streakCount() {
    // Cuenta los días con al menos una entrada de diario, más los completados.
    const withJournal = Object.keys(state.journal).filter((key) => {
      const entries = state.journal[key];
      return Array.isArray(entries) && entries.some((entry) => entry && entry.trim());
    });
    return new Set([...state.completed, ...withJournal.map(Number)]).size;
  }

  function currentPhaseNumber() {
    const current = currentDay();
    if (current && dayMap.has(current)) return dayMap.get(current).phase;
    const presentDays = data.days.map((d) => d.day);
    const maxDay = presentDays.length ? Math.max(...presentDays) : 0;
    const nextDay = maxDay + 1;
    if (dayMap.has(nextDay)) return dayMap.get(nextDay).phase;
    const last = dayMap.get(maxDay);
    return last ? Math.min(data.phases.length, last.phase + 1) : 1;
  }

  function renderTopbar() {
    const done = state.completed.length;
    const pct = Math.min(100, Math.round((done / TOTAL_DAYS) * 100));
    document.getElementById("topbar-progress").style.width = pct + "%";
    document.getElementById("topbar-progress-label").textContent = done + " / " + TOTAL_DAYS;
  }

  function renderHero() {
    const done = state.completed.length;
    const current = currentDay();
    const phase = current && dayMap.has(current) ? dayMap.get(current) : null;
    const phaseNumber = currentPhaseNumber();
    const phaseInfo = data.phases.find((p) => p.number === phaseNumber) || data.phases[0];

    document.getElementById("hero-phase-label").textContent =
      "FASE " + String(phaseInfo.number).padStart(2, "0") + " · " + phaseInfo.name.toUpperCase();
    document.getElementById("completed-count").textContent = String(done).padStart(2, "0");

    const pips = document.getElementById("hero-pips");
    pips.innerHTML = data.phases.map((p) => {
      const phaseDays = data.days.filter((d) => d.phase === p.number);
      const allDone = phaseDays.length > 0 && phaseDays.every((d) => isDone(d.day));
      const active = current && dayMap.has(current) && dayMap.get(current).phase === p.number;
      return `<span class="${allDone ? "is-done" : active ? "is-active" : ""}"></span>`;
    }).join("");

    const continueBtn = document.getElementById("continue-btn");
    const continueDay = document.getElementById("continue-day");
    const continueNote = document.getElementById("continue-note");
    const nextLabel = document.getElementById("hero-next-label");

    if (current) {
      const d = dayMap.get(current);
      continueBtn.disabled = false;
      continueBtn.innerHTML = `Abrir día <span id="continue-day">${String(current).padStart(2, "0")}</span>`;
      continueNote.textContent = d.title;
      nextLabel.textContent = isDone(current) ? "Día completado." : "Siguiente: día " + String(current).padStart(2, "0") + " · " + d.phaseName + ".";
    } else if (done < TOTAL_DAYS) {
      const nextPhase = currentPhaseNumber();
      continueBtn.disabled = true;
      continueBtn.textContent = "Fase " + nextPhase + " en preparación";
      continueNote.textContent = "Completaste la Fase " + (nextPhase - 1) + " del prototipo.";
      nextLabel.textContent = "La Fase " + nextPhase + " se desbloquea al lanzar el programa completo.";
    } else {
      continueBtn.disabled = true;
      continueBtn.textContent = "Programa completo";
      continueNote.textContent = "40 de 40 días cumplidos.";
      nextLabel.textContent = "Tu próximo expediente empieza cuando tú decidas.";
    }
  }

  function dayCardHtml(day) {
    const done = isDone(day.day);
    const unlocked = isUnlocked(day.day);
    const current = currentDay() === day.day;
    let stateClass = "is-locked";
    let stateIcon = "·";
    let aria = "bloqueado";
    let tag = "Bloqueado";
    if (done) {
      stateClass = "is-done is-open";
      stateIcon = "✓";
      aria = "completado";
      tag = "Cumplido";
    } else if (current) {
      stateClass = "is-current is-open";
      stateIcon = "→";
      aria = "día actual";
      tag = "Hoy";
    } else if (unlocked) {
      stateClass = "is-open";
      stateIcon = "→";
      aria = "disponible";
      tag = "Disponible";
    }
    return `
      <button class="day-card ${stateClass}" type="button" data-day="${day.day}" ${unlocked ? "" : "disabled"} aria-label="Día ${day.day}: ${escapeHtml(day.title)} (${aria})">
        <span class="day-card__top">
          <span class="day-card__num">${String(day.day).padStart(2, "0")}</span>
          <span class="day-card__state" aria-hidden="true">${stateIcon}</span>
        </span>
        <span class="day-card__title">${escapeHtml(day.title)}</span>
        <span class="day-card__tag">${tag}</span>
      </button>`;
  }

  function renderPhases() {
    const container = document.getElementById("phase-list");
    container.innerHTML = data.phases.map((phase) => {
      const days = data.days.filter((d) => d.phase === phase.number).sort((a, b) => a.day - b.day);
      const grid = days.length
        ? `<div class="day-grid">${days.map(dayCardHtml).join("")}</div>`
        : `<div class="phase__empty">Fase ${String(phase.number).padStart(2, "0")} · en preparación.</div>`;
      return `
        <section class="phase" aria-labelledby="phase-${phase.number}-title">
          <div class="phase__head">
            <span class="phase__num">FASE ${String(phase.number).padStart(2, "0")}</span>
            <h3 class="phase__name" id="phase-${phase.number}-title">${escapeHtml(phase.name)}</h3>
          </div>
          <p class="phase__objective">${escapeHtml(phase.objective)}</p>
          ${grid}
        </section>`;
    }).join("");
  }

  function renderArchive() {
    const included = document.getElementById("included-grid");
    if (included) {
      included.innerHTML = INCLUDED.map((item) => `
        <article class="resource">
          <span class="resource__tag">${escapeHtml(item.tag)}</span>
          <h3>${escapeHtml(item.title)}</h3>
          <p>${escapeHtml(item.desc)}</p>
          <div class="resource__foot">
            <span>${escapeHtml(item.foot)}</span>
            ${item.href
              ? `<a class="resource__cta" href="${escapeHtml(item.href)}" target="_blank" rel="noopener">${escapeHtml(item.cta || "Abrir")} ↗</a>`
              : "<span>—</span>"}
          </div>
        </article>`).join("");
    }
    const addons = document.getElementById("addons-grid");
    if (addons) {
      const bothUnlocked = entitlements.protocol && entitlements.kit;
      addons.innerHTML = ADDONS.map((item) => {
        const unlocked = !!(item.entitlement && entitlements[item.entitlement]);
        return `
        <article class="resource">
          <span class="resource__tag resource__tag--addon">${escapeHtml(item.tag)}</span>
          <h3>${escapeHtml(item.title)}</h3>
          <p>${escapeHtml(item.desc)}</p>
          <div class="resource__foot">
            <span class="resource__price">${escapeHtml(item.price)}<small>${escapeHtml(item.regular)}</small></span>
            ${unlocked
              ? `<a class="resource__cta" href="${escapeHtml(item.href)}" target="_blank" rel="noopener">Abrir PDF ↗</a>`
              : `<span>${escapeHtml(item.foot)}</span>`}
          </div>
        </article>`;
      }).join("") + `
        <article class="resource">
          <span class="resource__tag resource__tag--soon">Bundle</span>
          <h3>Los dos add-ons</h3>
          <p>Protocolo de Reenganche + Kit de Campo. Para quien quiere el plan de rescate y el sistema físico.</p>
          <div class="resource__foot">
            <span class="resource__price">COP 39.900<small>COP 49.800</small></span>
            ${bothUnlocked
              ? `<span><a class="resource__cta" href="../addons/protocolo-de-reenganche.pdf" target="_blank" rel="noopener">Protocolo ↗</a> · <a class="resource__cta" href="../addons/kit-de-campo.pdf" target="_blank" rel="noopener">Kit ↗</a></span>`
              : "<span>Se activa con tu compra</span>"}
          </div>
        </article>`;
    }
  }

  function renderCommunity() {
    const link = document.getElementById("whatsapp-link");
    const note = document.getElementById("whatsapp-note");
    if (link && note) {
      if (WHATSAPP_URL) {
        link.href = WHATSAPP_URL;
        link.classList.remove("is-disabled");
        link.removeAttribute("aria-disabled");
        note.textContent = "El enlace se abre en WhatsApp; únete con el mismo número o correo de tu compra.";
      } else {
        link.href = "#";
        link.classList.add("is-disabled");
        link.setAttribute("aria-disabled", "true");
        link.addEventListener("click", (event) => event.preventDefault());
        note.textContent = "El enlace de la comunidad se activa cuando se abre la cohorte.";
      }
    }
  }

  function renderHomeDiary() {
    const wrap = document.getElementById("home-diary");
    if (!wrap) return;
    const current = currentDay();
    const day = dayMap.get(current || TOTAL_DAYS);
    if (!day) {
      wrap.innerHTML = "";
      return;
    }
    const prompts = Array.isArray(day.diary) ? day.diary : [];
    wrap.innerHTML = `
      <article class="home-diary">
        <div class="home-diary__head">
          <p class="kicker">DÍA ${String(day.day).padStart(2, "0")} · DIARIO DE ARCHIVO</p>
          <h3>${escapeHtml(day.title)}</h3>
        </div>
        <p class="home-diary__note">Estas son las preguntas de hoy. Se responden dentro del día y se guardan en este dispositivo.</p>
        <ol class="home-diary__prompts">${prompts.map((p) => `<li>${escapeHtml(p)}</li>`).join("")}</ol>
        <button class="btn btn--ghost btn--small" type="button" id="home-diary-open">Abrir el día y escribir <span class="btn__arrow">↗</span></button>
      </article>`;
    const btn = document.getElementById("home-diary-open");
    if (btn) btn.addEventListener("click", () => openSheet(day.day));
  }

  function renderHome() {
    renderTopbar();
    renderHero();
    renderHomeDiary();
    renderPhases();
  }

  function sheetHtml(day) {
    const completed = isDone(day.day);
    const journal = Array.isArray(state.journal[day.day]) ? state.journal[day.day] : ["", "", ""];
    const prompts = day.diary || [];
    const audio = day.audio
      ? `<div class="audio-box"><span class="audio-box__icon" aria-hidden="true">▷</span><div><strong>Escucha antes de empezar</strong><audio controls preload="none" src="${escapeHtml(day.audio)}"></audio><small>Audio del día${day.audioDuration ? " · " + day.audioDuration + " s" : ""}</small></div></div>`
      : `<div class="audio-box is-missing"><span class="audio-box__icon" aria-hidden="true">▷</span><div><strong>Escucha antes de empezar</strong><small>Audio del día en preparación.</small></div></div>`;
    const resource = day.resource
      ? `<div class="block"><p class="block__label">Recurso</p><p><span class="resource-line">${escapeHtml(day.resource.label)}</span><br><span class="fineprint">${escapeHtml(day.resource.note || "")}</span></p></div>`
      : "";
    return `
      <p class="kicker">DÍA ${String(day.day).padStart(2, "0")} · FASE ${String(day.phase).padStart(2, "0")} · ${escapeHtml(day.phaseName.toUpperCase())}</p>
      <h2 id="sheet-title">${escapeHtml(day.title)}</h2>
      <p class="principle">${escapeHtml(day.principle)}</p>
      ${audio}
      <div class="block">
        <p class="block__label">El expediente</p>
        <p>${escapeHtml(day.case)}</p>
      </div>
      <div class="block">
        <p class="block__label">Por qué importa</p>
        <p>${escapeHtml(day.why)}</p>
      </div>
      <div class="block block--mission">
        <p class="block__label">Tu misión</p>
        <p>${escapeHtml(day.mission)}</p>
      </div>
      ${resource}
      <div class="block">
        <p class="block__label">Diario de archivo</p>
        <p class="diary__hint">Tres preguntas atadas a la misión de hoy. Se guardan en este dispositivo.</p>
        <div class="diary">
          ${prompts.map((prompt, i) => `
            <label>${escapeHtml(prompt)}
              <textarea data-journal="${i}" placeholder="Escribe tu respuesta…">${escapeHtml(journal[i] || "")}</textarea>
            </label>`).join("")}
        </div>
      </div>
      <div class="sheet__footer">
        <span class="sheet__saved" id="journal-status">Tu diario se guarda en este dispositivo.</span>
        ${completed
          ? `<span class="sheet__done">Día ${String(day.day).padStart(2, "0")} completado</span>`
          : `<button class="btn btn--gold" type="button" id="complete-day">Cumplir el día ${String(day.day).padStart(2, "0")} <span class="btn__arrow">↗</span></button>`}
      </div>`;
  }

  function openSheet(dayNumber) {
    const day = dayMap.get(dayNumber);
    if (!day || !isUnlocked(dayNumber)) return;
    openDay = dayNumber;
    const sheet = document.getElementById("day-sheet");
    const toastEl = document.getElementById("toast");
    if (toastEl) toastEl.classList.remove("is-visible");
    document.getElementById("sheet-content").innerHTML = sheetHtml(day);
    sheet.hidden = false;
    document.body.style.overflow = "hidden";
    const panel = sheet.querySelector(".sheet__panel");
    panel.scrollTop = 0;
    panel.focus({ preventScroll: true });

    const completeBtn = document.getElementById("complete-day");
    if (completeBtn) {
      completeBtn.addEventListener("click", () => {
        completeDay(dayNumber);
      });
    }
    sheet.querySelectorAll("textarea[data-journal]").forEach((area) => {
      area.addEventListener("input", () => {
        const idx = Number(area.dataset.journal);
        if (!Array.isArray(state.journal[dayNumber])) state.journal[dayNumber] = ["", "", ""];
        state.journal[dayNumber][idx] = area.value;
        saveState();
        const status = document.getElementById("journal-status");
        if (status) status.textContent = "Diario guardado.";
      });
    });
  }

  function closeSheet() {
    const sheet = document.getElementById("day-sheet");
    sheet.hidden = true;
    document.body.style.overflow = "";
    openDay = null;
  }

  function completeDay(dayNumber) {
    if (!isDone(dayNumber)) {
      state.completed.push(dayNumber);
      state.completed.sort((a, b) => a - b);
      if (!state.startedAt) state.startedAt = new Date().toISOString();
      saveState();
    }
    const next = nextAfter(dayNumber);
    closeSheet();
    renderHome();
    if (next) {
      toast(`Día ${String(dayNumber).padStart(2, "0")} completado. Día ${String(next).padStart(2, "0")} desbloqueado.`);
    } else {
      const phaseDone = dayMap.get(dayNumber) ? dayMap.get(dayNumber).phase : 1;
      toast("Fase " + phaseDone + " del prototipo completada. La Fase " + (phaseDone + 1) + " se desbloquea al lanzar.");
    }
  }

  function toast(message) {
    const el = document.getElementById("toast");
    el.textContent = message;
    el.classList.add("is-visible");
    clearTimeout(toast._timeout);
    toast._timeout = setTimeout(() => el.classList.remove("is-visible"), 4200);
  }

  function setView(viewName) {
    const views = {
      home: document.getElementById("view-home"),
      archive: document.getElementById("view-archive"),
      community: document.getElementById("view-community")
    };
    Object.entries(views).forEach(([name, el]) => {
      if (el) el.hidden = name !== viewName;
    });
    document.querySelectorAll(".tab").forEach((tab) => {
      const active = tab.dataset.view === viewName;
      tab.classList.toggle("is-active", active);
      if (active) tab.setAttribute("aria-current", "page");
      else tab.removeAttribute("aria-current");
    });
    window.scrollTo({ top: 0, behavior: "auto" });
  }

  function normalizeCode(value) {
    return String(value || "").trim().toUpperCase().replace(/\s+/g, "");
  }

  function getDeviceId() {
    let id = null;
    try { id = localStorage.getItem(DEVICE_KEY); } catch (e) {}
    if (!id) {
      id = (typeof crypto !== "undefined" && crypto.randomUUID)
        ? crypto.randomUUID()
        : "dev-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 12);
      try { localStorage.setItem(DEVICE_KEY, id); } catch (e) {}
    }
    return id;
  }

  function readSession() {
    try {
      const raw = localStorage.getItem(ACCESS_KEY);
      if (!raw) return null;
      const session = JSON.parse(raw);
      return session && session.code ? session : null;
    } catch (e) {
      return null;
    }
  }

  function saveSession(access) {
    try {
      localStorage.setItem(ACCESS_KEY, JSON.stringify({ code: access.code, email: access.email || "" }));
      localStorage.removeItem(OLD_ACCESS_KEY);
    } catch (e) {}
  }

  function clearSession() {
    try {
      localStorage.removeItem(ACCESS_KEY);
      localStorage.removeItem(OLD_ACCESS_KEY);
    } catch (e) {}
  }

  async function callAccessRpc(name, payload) {
    let response;
    try {
      response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
        method: "POST",
        headers: {
          "apikey": SUPABASE_KEY,
          "Authorization": `Bearer ${SUPABASE_KEY}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
      });
    } catch (error) {
      throw new Error("No pude conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.");
    }
    let result = null;
    try { result = await response.json(); } catch (e) {}
    if (!response.ok) {
      throw new Error((result && result.message) || "No pude verificar el acceso. Inténtalo de nuevo.");
    }
    return result || {};
  }

  async function redeemAccess(code, email) {
    const normalizedCode = normalizeCode(code);
    const normalizedEmail = String(email || "").trim().toLowerCase();
    const result = await callAccessRpc("redeem_access", {
      p_code: normalizedCode,
      p_email: normalizedEmail,
      p_device: getDeviceId()
    });
    if (!result.ok) throw new Error(result.message || "No pude activar tu acceso.");
    return {
      code: normalizedCode,
      email: normalizedEmail,
      protocol: !!result.protocol,
      kit: !!result.kit
    };
  }

  async function verifyAccess(session) {
    const result = await callAccessRpc("verify_access", {
      p_code: session.code,
      p_device: getDeviceId()
    });
    if (!result.ok) throw new Error(result.message || "No pude verificar tu acceso.");
    return {
      code: session.code,
      email: session.email || "",
      protocol: !!result.protocol,
      kit: !!result.kit
    };
  }

  function applyAccess(access, persist) {
    entitlements = { protocol: !!access.protocol, kit: !!access.kit };
    accessCode = access.code;
    if (persist) saveSession(access);
    const gate = document.getElementById("access-gate");
    if (gate) gate.hidden = true;
    renderHome();
    renderArchive();
    renderCommunity();
  }

  function showGate(message) {
    const gate = document.getElementById("access-gate");
    if (!gate) return;
    gate.hidden = false;
    const error = document.getElementById("gate-error");
    if (error) error.textContent = message || "";
    const emailInput = document.getElementById("gate-email");
    const codeInput = document.getElementById("gate-code");
    if (!message) {
      const target = (emailInput && !emailInput.value) ? emailInput : codeInput;
      if (target) target.focus();
    }
  }

  function wireEvents() {
    document.querySelectorAll(".tab").forEach((tab) => {
      tab.addEventListener("click", () => setView(tab.dataset.view));
    });
    const gateForm = document.getElementById("gate-form");
    if (gateForm) {
      gateForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        const emailInput = document.getElementById("gate-email");
        const codeInput = document.getElementById("gate-code");
        const email = emailInput ? emailInput.value.trim() : "";
        const code = normalizeCode(codeInput ? codeInput.value : "");
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
          showGate("Escribe el correo con el que compraste.");
          if (emailInput) emailInput.focus();
          return;
        }
        if (!code) {
          showGate("Escribe tu código de acceso.");
          if (codeInput) codeInput.focus();
          return;
        }
        const submitBtn = gateForm.querySelector('button[type="submit"]');
        const original = submitBtn ? submitBtn.innerHTML : "";
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = "Validando…";
        }
        try {
          const access = await redeemAccess(code, email);
          applyAccess(access, true);
        } catch (error) {
          showGate(error.message || "No pude activar tu acceso. Inténtalo de nuevo.");
        } finally {
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.innerHTML = original;
          }
        }
      });
      ["gate-email", "gate-code"].forEach((id) => {
        const input = document.getElementById(id);
        if (input) input.addEventListener("input", () => {
          const error = document.getElementById("gate-error");
          if (error) error.textContent = "";
        });
      });
    }
    document.getElementById("continue-btn").addEventListener("click", () => {
      const current = currentDay();
      if (current) openSheet(current);
    });
    document.getElementById("phase-list").addEventListener("click", (event) => {
      const card = event.target.closest("[data-day]");
      if (card && !card.disabled) openSheet(Number(card.dataset.day));
    });
    document.querySelectorAll("[data-close-sheet]").forEach((el) => {
      el.addEventListener("click", closeSheet);
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !document.getElementById("day-sheet").hidden) closeSheet();
    });
    const installBtn = document.getElementById("install-btn");
    installBtn.addEventListener("click", async () => {
      if (!installPrompt) return;
      installPrompt.prompt();
      try {
        await installPrompt.userChoice;
      } catch (e) {
        // Silencio: el usuario puede cerrar el diálogo.
      }
      installPrompt = null;
      installBtn.hidden = true;
    });
    window.addEventListener("beforeinstallprompt", (event) => {
      event.preventDefault();
      installPrompt = event;
      installBtn.hidden = false;
    });
    window.addEventListener("appinstalled", () => {
      installBtn.hidden = true;
      installPrompt = null;
    });
    document.querySelector(".brand").addEventListener("click", (event) => {
      event.preventDefault();
      setView("home");
    });
  }

  function registerServiceWorker() {
    if ("serviceWorker" in navigator) {
      window.addEventListener("load", () => {
        navigator.serviceWorker.register("sw.js").catch(() => {
          // Si falla (p. ej. file://), la app sigue funcionando sin caché.
        });
      });
    }
  }

  async function boot() {
    wireEvents();
    try {
      const response = await fetch("data/days.json", { cache: "no-store" });
      if (!response.ok) throw new Error("No se pudo cargar el contenido.");
      data = await response.json();
      data.days.forEach((day) => {
        const phase = data.phases.find((p) => p.number === day.phase);
        day.phaseName = phase ? phase.name : "";
        dayMap.set(day.day, day);
      });
      const saved = readSession();
      let access = null;
      let gateMessage = "";
      if (saved) {
        try {
          access = await verifyAccess(saved);
        } catch (error) {
          clearSession();
          gateMessage = error.message || "Vuelve a ingresar tu correo y tu código.";
        }
      }
      if (access) {
        applyAccess(access, false);
      } else {
        if (!saved) clearSession();
        showGate(gateMessage);
      }
      registerServiceWorker();
    } catch (error) {
      document.getElementById("phase-list").innerHTML =
        '<div class="phase__empty">No pude cargar el archivo. Abre la app desde un servidor local o vuelve a intentarlo.</div>';
      showGate("No pude cargar el archivo. Vuelve a intentarlo.");
      console.error(error);
    }
  }

  document.addEventListener("DOMContentLoaded", boot);
})();
