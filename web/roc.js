// Roc AI – video studio: a prompt + a style → a video for TikTok / YouTube, made by AI (see supabase/functions/roc)
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import { SUPABASE_URL, SUPABASE_KEY } from "./config.js";

const sb = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true } });
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/* ------------------------------------------------------------------ words */
const L = (navigator.language || "en").slice(0, 2) === "sq" || localStorage.getItem("roc.lang") === "sq" ? "sq" : (navigator.language || "en").startsWith("fr") ? "fr" : "en";
const W = {
  sq: {
    tCreate: "Krijo", tVideos: "Videot e mia", tCredits: "Kredite", hello: "Çfarë video do sot?", sub: "Shkruaj idenë – Roc AI e kthen në video.",
    ph: "P.sh. Një luan i vogël i artë që zbulon një qytet magjik në re, në perëndim të diellit…", ideas: "Ide", style: "Stili", format: "Formati", length: "Gjatësia",
    narrator: "Zë narratori", lang: "Gjuha", voice: "Zëri", cost: "Kushton", have: "ke", credits: "kredite", make: "Krijo videon", making: "Duke nisur…",
    needLogin: "Hyr për të krijuar video", login: "Hyr", signup: "Regjistrohu", email: "Email", pass: "Fjalëkalimi", google: "Vazhdo me Google",
    noVideos: "Ende s'ke video. Krijo të parën!", planning: "Po shkruan skenat…", rendering: "Po krijon skenat", merging: "Po bashkon skenat…",
    voicing: "Po shton zërin…", done: "Gati", failed: "Dështoi (kreditet u kthyen)", download: "Shkarko", share: "Ndaj", del: "Fshi",
    notEnough: "Nuk ke mjaft kredite", credInfo: "1 kredit = 1 sekondë video. Zëri i narratorit kushton +20%.", buy: "Bli kredite", soon: "Së shpejti",
    started: "Videoja nisi! E gjen te Videot e mia.", minutes: "Zakonisht zgjat 1–5 minuta.", sceneOf: "skena", copied: "Linku u kopjua",
    setup: "Roc AI nuk është ndezur ende në server (mungon funksioni ose çelësi FAL_KEY).",
  },
  en: {
    tCreate: "Create", tVideos: "My videos", tCredits: "Credits", hello: "What video today?", sub: "Write your idea – Roc AI turns it into a video.",
    ph: "E.g. A little golden lion discovering a magic city in the clouds at sunset…", ideas: "Ideas", style: "Style", format: "Format", length: "Length",
    narrator: "Narrator voice", lang: "Language", voice: "Voice", cost: "Costs", have: "you have", credits: "credits", make: "Create video", making: "Starting…",
    needLogin: "Log in to create videos", login: "Log in", signup: "Sign up", email: "Email", pass: "Password", google: "Continue with Google",
    noVideos: "No videos yet. Create your first!", planning: "Writing the scenes…", rendering: "Rendering scenes", merging: "Joining the scenes…",
    voicing: "Adding the voice…", done: "Ready", failed: "Failed (credits returned)", download: "Download", share: "Share", del: "Delete",
    notEnough: "Not enough credits", credInfo: "1 credit = 1 second of video. The narrator voice costs +20%.", buy: "Buy credits", soon: "Coming soon",
    started: "Your video started! Find it in My videos.", minutes: "It usually takes 1–5 minutes.", sceneOf: "scene", copied: "Link copied",
    setup: "Roc AI is not switched on on the server yet (the function or the FAL_KEY secret is missing).",
  },
};
W.fr = { ...W.en, tCreate: "Créer", tVideos: "Mes vidéos", hello: "Quelle vidéo aujourd'hui ?", make: "Créer la vidéo" };
const t = (k) => W[L][k] ?? W.en[k] ?? k;
$$("[data-t]").forEach((el) => (el.textContent = t(el.dataset.t)));

const STYLES = [
  ["3d", "Film 3D", "🧸", "linear-gradient(135deg,#ff9a3d,#ff4f8b)"],
  ["cartoon", L === "sq" ? "Vizatimor" : "Cartoon", "🎨", "linear-gradient(135deg,#ffd84d,#3da0ff)"],
  ["anime", "Anime", "🌸", "linear-gradient(135deg,#ff7ac6,#7a5cff)"],
  ["cinema", L === "sq" ? "Kinematografik" : "Cinematic", "🎬", "linear-gradient(135deg,#1f2b55,#c8a050)"],
  ["real", L === "sq" ? "Realist" : "Realistic", "📷", "linear-gradient(135deg,#2a6f5a,#9ad0ff)"],
  ["clay", L === "sq" ? "Plastelinë" : "Clay", "🧱", "linear-gradient(135deg,#e07b39,#f5c58a)"],
  ["bricks", L === "sq" ? "Tulla lodër" : "Toy bricks", "🟥", "linear-gradient(135deg,#e53935,#ffcc00)"],
  ["watercolor", L === "sq" ? "Akuarel" : "Watercolor", "🖌️", "linear-gradient(135deg,#a8e6ff,#ffc4e1)"],
];
const FORMATS = [["9:16", "TikTok · Reels · Shorts"], ["16:9", "YouTube"], ["1:1", "Instagram"]];
const LENGTHS = [[5, "5s"], [10, "10s"], [30, "30s"], [60, "1 min"], [120, "2 min"], [180, "3 min"]];
const VLANGS = [["sq", "Shqip"], ["en", "English"], ["fr", "Français"], ["it", "Italiano"], ["de", "Deutsch"], ["es", "Español"]];
const VOICES = ["Aria", "Sarah", "Charlotte", "Lily", "Roger", "George", "Brian", "Liam"];
const IDEAS = {
  sq: ["Një dragua i vogël që mëson të fluturojë mbi Alpet Shqiptare", "Një robot që gatuan byrek për herë të parë", "Historia e një peshku që ëndërron të shohë hënën", "Një qen superhero që shpëton qytetin nga shiu i ëmbëlsirave"],
  en: ["A tiny dragon learning to fly over snowy mountains", "A robot cooking a pie for the first time", "A fish who dreams of seeing the moon", "A superhero dog saving the city from a candy storm"],
};

let state = { style: "3d", ratio: "9:16", seconds: 10, voice: false, vlang: L === "sq" ? "sq" : "en", vname: "Aria", credits: 0, session: null };
const cost = () => state.seconds + (state.voice ? Math.ceil(state.seconds * 0.2) : 0);

function toast(msg) {
  const el = $("#toast");
  el.textContent = msg; el.hidden = false;
  clearTimeout(el._t); el._t = setTimeout(() => (el.hidden = true), 3200);
}
async function call(body) {
  const { data, error } = await sb.functions.invoke("roc", { body });
  if (error) {
    let msg = error.message || "error";
    try { const j = await error.context?.json?.(); if (j?.error) msg = j.error; if (j?.error === "credits") msg = t("notEnough"); } catch { /* plain */ }
    if (/Failed to send|not found|404|FunctionsFetchError/i.test(msg)) msg = t("setup");
    throw new Error(msg);
  }
  return data;
}
async function refreshCredits() {
  if (!state.session) { $("#cred").textContent = "–"; return; }
  const { data } = await sb.from("roc_wallet").select("credits").eq("user_id", state.session.user.id).maybeSingle();
  state.credits = data?.credits ?? 0;
  $("#cred").textContent = state.credits.toLocaleString();
  window.dispatchEvent(new Event("roc:credits"));
}

/* ------------------------------------------------------------------ login */
function loginView() {
  $("#view").innerHTML = `<section class="card login">
    <h2>${t("needLogin")}</h2>
    <button class="btn google" id="gg"><svg viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.2l7.9 6.2C12.4 13.7 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.7 6c4.5-4.2 6.9-10.3 6.9-17.7z"/><path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.2C1 16.5 0 20.1 0 24s1 7.5 2.6 10.8l7.9-6.2z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.2 1.5-5 2.3-8.2 2.3-6.3 0-11.6-4.2-13.5-9.9l-7.9 6.2C6.6 42.6 14.6 48 24 48z"/></svg>${t("google")}</button>
    <form id="lf"><input name="email" type="email" placeholder="${t("email")}" required autocomplete="email">
      <input name="password" type="password" placeholder="${t("pass")}" minlength="6" required autocomplete="current-password">
      <div class="row2"><button class="btn primary" data-m="in">${t("login")}</button><button class="btn" data-m="up">${t("signup")}</button></div>
      <p class="err" id="le"></p></form></section>`;
  let mode = "in";
  $$("[data-m]").forEach((b) => (b.onclick = () => (mode = b.dataset.m)));
  // inside the Android app Google refuses the login in the app: it opens in the browser and comes back on rocai://auth
  const back = /RocApp/.test(navigator.userAgent) ? "rocai://auth" : location.href.split("#")[0];
  $("#gg").onclick = () => sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: back } });
  $("#lf").onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target, email = f.email.value.trim(), password = f.password.value;
    const r = mode === "in" ? await sb.auth.signInWithPassword({ email, password }) : await sb.auth.signUp({ email, password, options: { emailRedirectTo: location.href.split("#")[0] } });
    $("#le").textContent = r.error ? r.error.message : mode === "up" && !r.data.session ? "✉️ " + (L === "sq" ? "Konfirmo email-in tënd" : "Confirm your email") : "";
  };
}

/* ------------------------------------------------------------------ create */
function createView() {
  const ideas = IDEAS[L] || IDEAS.en;
  $("#view").innerHTML = `<section class="hero"><h1>${t("hello")}</h1><p>${t("sub")}</p></section>
    <section class="card prompt"><textarea id="pr" maxlength="2000" rows="4" placeholder="${t("ph")}">${esc(sessionStorage.getItem("roc.prompt") || "")}</textarea>
      <div class="chips"><b>${t("ideas")}</b>${ideas.map((i, k) => `<button data-idea="${k}">${esc(i)}</button>`).join("")}</div></section>
    <h3>${t("style")}</h3>
    <div class="styles">${STYLES.map(([k, n, e, g]) => `<button data-st="${k}" class="${state.style === k ? "on" : ""}"><span class="th" style="background:${g}">${e}</span><b>${n}</b></button>`).join("")}</div>
    <h3>${t("format")}</h3>
    <div class="pills fmt">${FORMATS.map(([k, n]) => `<button data-ra="${k}" class="${state.ratio === k ? "on" : ""}"><i class="ra r${k.replace(":", "x")}"></i><span><b>${k}</b><small>${n}</small></span></button>`).join("")}</div>
    <h3>${t("length")}</h3>
    <div class="pills len">${LENGTHS.map(([s, n]) => `<button data-len="${s}" class="${state.seconds === s ? "on" : ""}">${n}</button>`).join("")}</div>
    <section class="card voice">
      <label class="sw"><span>🎙️ ${t("narrator")}</span><input type="checkbox" id="vo" ${state.voice ? "checked" : ""}><i></i></label>
      <div class="vopts" ${state.voice ? "" : "hidden"}>
        <label>${t("lang")}<select id="vl">${VLANGS.map(([k, n]) => `<option value="${k}" ${state.vlang === k ? "selected" : ""}>${n}</option>`).join("")}</select></label>
        <label>${t("voice")}<select id="vn">${VOICES.map((v) => `<option ${state.vname === v ? "selected" : ""}>${v}</option>`).join("")}</select></label>
      </div></section>
    <div class="go"><p id="cost"></p><button class="btn primary big" id="mk">✦ ${t("make")}</button></div>`;
  const drawCost = () => ($("#cost").innerHTML = `${t("cost")} <b>${cost()}</b> ${t("credits")} · ${t("have")} <b>${state.credits}</b>`);
  drawCost();
  window.addEventListener("roc:credits", () => $("#cost") && drawCost());
  $("#pr").oninput = (e) => sessionStorage.setItem("roc.prompt", e.target.value);
  $$("[data-idea]").forEach((b) => (b.onclick = () => { $("#pr").value = ideas[b.dataset.idea]; sessionStorage.setItem("roc.prompt", $("#pr").value); }));
  const pick = (attr, key, cast = (x) => x) => $$(`[${attr}]`).forEach((b) => (b.onclick = () => {
    state[key] = cast(b.getAttribute(attr)); $$(`[${attr}]`).forEach((x) => x.classList.toggle("on", x === b)); drawCost();
  }));
  pick("data-st", "style"); pick("data-ra", "ratio"); pick("data-len", "seconds", Number);
  $("#vo").onchange = (e) => { state.voice = e.target.checked; $(".vopts").hidden = !state.voice; drawCost(); };
  $("#vl").onchange = (e) => (state.vlang = e.target.value);
  $("#vn").onchange = (e) => (state.vname = e.target.value);
  $("#mk").onclick = async () => {
    const prompt = $("#pr").value.trim();
    if (prompt.length < 3) return $("#pr").focus();
    if (state.credits < cost()) return toast(t("notEnough") + ` (${cost()})`);
    const b = $("#mk"); b.disabled = true; b.textContent = t("making");
    try {
      await call({ action: "create", prompt, style: state.style, ratio: state.ratio, seconds: state.seconds, voice: state.voice ? { lang: state.vlang, name: state.vname } : null });
      sessionStorage.removeItem("roc.prompt");
      toast(t("started"));
      refreshCredits();
      go("videos");
    } catch (e) { toast(e.message); b.disabled = false; b.textContent = "✦ " + t("make"); }
  };
}

/* ------------------------------------------------------------------ my videos */
let pollTimer = 0;
async function videosView() {
  $("#view").innerHTML = `<div class="list" id="vl"><div class="spin"></div></div>`;
  const { data } = await sb.from("roc_projects").select("*").order("created_at", { ascending: false }).limit(50);
  draw(data || []);
  const poll = async () => {
    const busy = (data || []).filter((p) => !["done", "failed"].includes(p.status));
    if (!busy.length || !$("#vl")) return;
    for (const p of busy) {
      try { const r = await call({ action: "status", id: p.id }); Object.assign(p, r.project); } catch { /* next time */ }
    }
    if (!$("#vl")) return;
    draw(data);
    if (busy.some((p) => p.status === "failed")) refreshCredits();
    pollTimer = setTimeout(poll, 8000);
  };
  clearTimeout(pollTimer);
  pollTimer = setTimeout(poll, 1500);
}
function draw(list) {
  const el = $("#vl");
  if (!el) return;
  if (!list.length) { el.innerHTML = `<div class="empty">🎬<p>${t("noVideos")}</p><button class="btn primary" onclick="location.hash='#create'">${t("tCreate")}</button></div>`; return; }
  el.innerHTML = list.map((p) => {
    const n = (p.scenes || []).length, d = (p.scenes || []).filter((s) => s.status === "done").length;
    const pct = p.status === "done" ? 100 : p.status === "failed" ? 100 : Math.round(((d / Math.max(1, n)) * 80) + (p.status === "merging" ? 10 : p.status === "voicing" ? 15 : 0));
    const st = STYLES.find((s) => s[0] === p.style);
    return `<article class="card vid ${p.status}" data-id="${p.id}">
      <div class="vh"><b>${esc(p.title || p.prompt)}</b><small>${st ? st[2] + " " + st[1] : ""} · ${p.ratio} · ${p.seconds}s${p.voice ? " · 🎙️" : ""}</small></div>
      ${p.status === "done" && p.video_url ? `<video src="${esc(p.video_url)}" controls playsinline preload="metadata" class="r${p.ratio.replace(":", "x")}"></video>
        <div class="row2"><a class="btn" href="${esc(p.video_url)}" download target="_blank" rel="noopener">⬇ ${t("download")}</a><button class="btn" data-share="${p.id}">↗ ${t("share")}</button><button class="btn ghost" data-del="${p.id}">✕</button></div>`
      : `<div class="prog"><i style="width:${pct}%"></i></div><p class="st">${p.status === "failed" ? "⚠ " + t("failed") : p.status === "rendering" ? `${t("rendering")} · ${d}/${n} ${t("sceneOf")}` : t(p.status)}${p.status !== "failed" ? ` · ${t("minutes")}` : ""}</p>
        ${p.status === "failed" ? `<button class="btn ghost" data-del="${p.id}">✕ ${t("del")}</button>` : ""}`}
    </article>`;
  }).join("");
  $$("[data-share]", el).forEach((b) => (b.onclick = async () => {
    const p = list.find((x) => x.id === b.dataset.share);
    try { if (navigator.share) await navigator.share({ title: p.title || "Roc AI", url: p.video_url }); else { await navigator.clipboard.writeText(p.video_url); toast(t("copied")); } } catch { /* closed */ }
  }));
  $$("[data-del]", el).forEach((b) => (b.onclick = async () => {
    await sb.from("roc_projects").delete().eq("id", b.dataset.del);
    list.splice(list.findIndex((x) => x.id === b.dataset.del), 1); draw(list);
  }));
}

/* ------------------------------------------------------------------ credits */
function creditsView() {
  $("#view").innerHTML = `<section class="card wallet"><small>${t("tCredits")}</small><div class="big"><i>◆</i>${state.credits.toLocaleString()}</div><p>${t("credInfo")}</p>
    <div class="packs">${[[100, "9,99 €"], [300, "24,99 €"], [1000, "69,99 €"]].map(([c, p]) => `<div class="pack"><b>◆ ${c}</b><small>${p}</small></div>`).join("")}</div>
    <button class="btn primary" disabled>${t("buy")} · ${t("soon")}</button></section>`;
}

/* ------------------------------------------------------------------ navigation */
function go(page) { location.hash = "#" + page; }
function route() {
  clearTimeout(pollTimer);
  const page = (location.hash.slice(1) || "create").split("?")[0];
  $$("#tabs [data-go]").forEach((b) => b.classList.toggle("on", b.dataset.go === page));
  if (!state.session) return loginView();
  if (page === "videos") return videosView();
  if (page === "credits") return creditsView();
  createView();
}
$$("#tabs [data-go]").forEach((b) => (b.onclick = () => go(b.dataset.go)));
$("#credBtn").onclick = () => go("credits");
window.addEventListener("hashchange", route);
sb.auth.onAuthStateChange((_e, s) => { const had = !!state.session; state.session = s; refreshCredits(); if (had !== !!s) route(); });
sb.auth.getSession().then(({ data }) => {
  state.session = data.session;
  if (/access_token|error_description/.test(location.hash)) history.replaceState(null, "", location.pathname + "#create");
  refreshCredits(); route();
});
