// Roc AI – Supabase Edge Function "roc".
// Turns a prompt into a video with fal.ai: an LLM writes the scenes (and the narration), a video model renders each
// scene, ffmpeg joins them, a voice model reads the narration and it is laid over the video.
// Secrets: FAL_KEY (Edge Functions → Secrets). SUPABASE_URL / SUPABASE_ANON_KEY / SUPABASE_SERVICE_ROLE_KEY are provided.
// Actions (POST JSON, with the user's login): {action:"create", ...} · {action:"status", id} · {action:"wallet"}
import { createClient } from "jsr:@supabase/supabase-js@2";

const FAL = Deno.env.get("FAL_KEY") ?? "";
const VIDEO_MODEL = "fal-ai/kling-video/v2.5-turbo/pro/text-to-video";
const LLM = "openrouter/router";
const LLM_MODEL = "google/gemini-2.5-flash";
const MERGE = "fal-ai/ffmpeg-api/merge-videos";
const MUX = "fal-ai/ffmpeg-api/merge-audio-video";
const TTS = (lang: string) => (lang === "sq" ? "fal-ai/elevenlabs/tts/eleven-v3" : "fal-ai/elevenlabs/tts/multilingual-v2");

const STYLES: Record<string, string> = {
  "3d": "3D animated feature film style, stylized characters with expressive faces, soft global illumination, rich detailed textures, vibrant colors",
  cartoon: "2D cartoon animation style, bold clean outlines, vibrant flat colors, playful exaggerated motion",
  anime: "anime style, cel shading, detailed backgrounds, dramatic lighting, dynamic camera",
  real: "photorealistic, natural lighting, shot on a 35mm camera, shallow depth of field, real-world detail",
  cinema: "cinematic film look, anamorphic lens, dramatic lighting, subtle film grain, epic composition, smooth camera movement",
  bricks: "everything made of plastic toy bricks, stop-motion toy animation look, glossy plastic, miniature set",
  clay: "claymation, stop-motion plasticine characters and sets, handmade textures, warm lighting",
  watercolor: "animated watercolor painting, soft brush strokes, paper texture, gentle pastel colors",
};
const LANGS: Record<string, string> = { sq: "Albanian", en: "English", fr: "French", it: "Italian", de: "German", es: "Spanish" };
const LENGTHS = [5, 10, 30, 60, 120, 180];

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

/* ------------------------------------------------------------------ fal.ai */
async function falSubmit(model: string, input: unknown) {
  const r = await fetch(`https://queue.fal.run/${model}`, {
    method: "POST", headers: { Authorization: `Key ${FAL}`, "Content-Type": "application/json" }, body: JSON.stringify(input),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.status_url) throw new Error("fal " + model + ": " + (j.detail ? JSON.stringify(j.detail) : r.status));
  return { req: j.request_id, status_url: j.status_url, response_url: j.response_url, status: "queued" };
}
/** Moves one fal job forward: returns the job with status queued | done | failed, and url when done. */
async function falCheck(job: any, pick: (out: any) => string | undefined) {
  if (!job || job.status === "done" || job.status === "failed") return job;
  const s = await fetch(job.status_url, { headers: { Authorization: `Key ${FAL}` } }).then((r) => r.json()).catch(() => null);
  if (!s || s.status !== "COMPLETED") return job;
  const out = await fetch(job.response_url, { headers: { Authorization: `Key ${FAL}` } }).then((r) => r.json()).catch(() => null);
  const url = out && pick(out);
  return url ? { ...job, status: "done", url } : { ...job, status: "failed", error: out?.detail ? JSON.stringify(out.detail).slice(0, 300) : "no result" };
}
async function llm(prompt: string, system: string) {
  const r = await fetch(`https://fal.run/${LLM}`, {
    method: "POST", headers: { Authorization: `Key ${FAL}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: LLM_MODEL, prompt, system_prompt: system }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error("llm: " + (j.detail ? JSON.stringify(j.detail) : r.status));
  return String(j.output ?? "");
}

/* ------------------------------------------------------------------ planning */
async function plan(prompt: string, style: string, seconds: number, voice: { lang: string } | null) {
  const n = seconds <= 10 ? 1 : Math.round(seconds / 10);
  const per = seconds <= 10 ? seconds : 10;
  const words = Math.round(per * 2.2);
  const system = `You are a film director writing shot lists for an AI video model.
Return ONLY JSON, no markdown: {"title": string, "character": string, "scenes": [{"visual": string${voice ? ', "narration": string' : ""}}]}
Rules:
- Exactly ${n} scene(s), each ${per} seconds, telling the idea from start to end as one story.
- "character": one sentence describing the main character(s) and setting in fixed visual detail (clothes, colors, age, species), reused so every shot looks the same.
- "visual" (English): one rich shot description for a text-to-video model: subject, action, camera move, lighting, mood. Repeat the key character details in every visual. No text, logos, brand or real people names.
${voice ? `- "narration" (${LANGS[voice.lang] || "English"}): what a narrator says during that shot, about ${words} words, natural spoken language.` : ""}
- "title": short title in the language of the user's idea.`;
  const raw = await llm(`Idea: ${prompt}\nVisual style: ${STYLES[style] || STYLES.cinema}`, system);
  const m = raw.match(/\{[\s\S]*\}/);
  const p = JSON.parse(m ? m[0] : raw);
  const scenes = (p.scenes || []).slice(0, n).map((s: any) => ({
    visual: `${String(s.visual || prompt)} ${p.character ? "Characters: " + p.character + "." : ""} Style: ${STYLES[style] || STYLES.cinema}.`.slice(0, 2400),
    narration: voice ? String(s.narration || "") : "",
  }));
  while (scenes.length < n) scenes.push({ visual: `${prompt}. Style: ${STYLES[style] || STYLES.cinema}.`, narration: "" });
  return { title: String(p.title || prompt).slice(0, 80), scenes, per };
}

/* ------------------------------------------------------------------ handlers */
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    if (!FAL) return json({ error: "FAL_KEY missing: add it in Edge Functions → Secrets" }, 500);
    const url = Deno.env.get("SUPABASE_URL")!;
    const asUser = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
    const { data: { user } } = await asUser.auth.getUser();
    if (!user) return json({ error: "login" }, 401);
    const db = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const body = await req.json().catch(() => ({}));

    if (body.action === "wallet") {
      const { data } = await db.from("roc_wallet").select("credits").eq("user_id", user.id).maybeSingle();
      return json({ credits: data?.credits ?? 0 });
    }

    if (body.action === "create") {
      const prompt = String(body.prompt || "").trim().slice(0, 2000);
      const style = STYLES[body.style] ? body.style : "cinema";
      const ratio = ["9:16", "16:9", "1:1"].includes(body.ratio) ? body.ratio : "9:16";
      const seconds = LENGTHS.includes(+body.seconds) ? +body.seconds : 10;
      const voice = body.voice && LANGS[body.voice.lang] ? { lang: body.voice.lang, name: String(body.voice.name || "Aria").slice(0, 30) } : null;
      if (prompt.length < 3) return json({ error: "prompt" }, 400);
      const cost = seconds + (voice ? Math.ceil(seconds * 0.2) : 0);
      // take the credits first (refunded if it fails to start)
      const { data: w } = await db.from("roc_wallet").select("credits").eq("user_id", user.id).maybeSingle();
      if ((w?.credits ?? 0) < cost) return json({ error: "credits", need: cost, have: w?.credits ?? 0 }, 402);
      const { error: we } = await db.from("roc_wallet").update({ credits: (w!.credits - cost), updated_at: new Date().toISOString() }).eq("user_id", user.id).eq("credits", w!.credits);
      if (we) return json({ error: "busy" }, 409);
      try {
        const p = await plan(prompt, style, seconds, voice);
        const scenes = [];
        for (const s of p.scenes) {
          const job = await falSubmit(VIDEO_MODEL, { prompt: s.visual, duration: String(p.per >= 10 ? 10 : 5), aspect_ratio: ratio, negative_prompt: "blur, distort, low quality, text, watermark" });
          scenes.push({ ...s, ...job });
        }
        let audio = null;
        const text = voice ? p.scenes.map((s: any) => s.narration).filter(Boolean).join(" ") : "";
        if (voice && text) audio = await falSubmit(TTS(voice.lang), { text: text.slice(0, 4500), voice: voice.name });
        const { data: proj, error } = await db.from("roc_projects").insert({
          user_id: user.id, prompt, style, ratio, seconds, voice, title: p.title, status: "rendering", scenes, audio, cost,
        }).select("*").single();
        if (error) throw error;
        return json({ project: proj });
      } catch (e) {
        const { data: w2 } = await db.from("roc_wallet").select("credits").eq("user_id", user.id).maybeSingle();
        await db.from("roc_wallet").update({ credits: (w2?.credits ?? 0) + cost }).eq("user_id", user.id);
        return json({ error: String((e as Error).message || e).slice(0, 400) }, 500);
      }
    }

    if (body.action === "status") {
      const { data: p } = await db.from("roc_projects").select("*").eq("id", body.id).eq("user_id", user.id).maybeSingle();
      if (!p) return json({ error: "not found" }, 404);
      if (p.status === "done" || p.status === "failed") return json({ project: p });
      const up: any = {};
      const vurl = (o: any) => o?.video?.url;
      // 1. scenes
      const scenes = await Promise.all((p.scenes || []).map((s: any) => falCheck(s, vurl)));
      up.scenes = scenes;
      let audio = p.audio ? await falCheck(p.audio, (o: any) => o?.audio?.url) : null;
      if (audio) up.audio = audio;
      const failed = scenes.find((s: any) => s.status === "failed") || (audio?.status === "failed" ? audio : null);
      if (failed) {
        up.status = "failed"; up.error = failed.error || "failed";
        // give the credits back
        const { data: w } = await db.from("roc_wallet").select("credits").eq("user_id", user.id).maybeSingle();
        await db.from("roc_wallet").update({ credits: (w?.credits ?? 0) + p.cost }).eq("user_id", user.id);
      } else if (scenes.every((s: any) => s.status === "done")) {
        // 2. join the scenes
        let merged = scenes.length === 1 ? { status: "done", url: scenes[0].url } : p.merge;
        if (!merged) { merged = await falSubmit(MERGE, { video_urls: scenes.map((s: any) => s.url), resolution_aspect_ratio_video_index: 0 }); up.status = "merging"; }
        else if (merged.status !== "done") merged = await falCheck(merged, vurl);
        up.merge = merged;
        if (merged.status === "failed") { up.status = "failed"; up.error = merged.error; }
        else if (merged.status === "done") {
          // 3. the narration over the video
          if (!audio) { up.status = "done"; up.video_url = merged.url; }
          else if (audio.status === "done") {
            let fin = p.final;
            if (!fin) { fin = await falSubmit(MUX, { video_url: merged.url, audio_url: audio.url, video_fill: "freeze" }); up.status = "voicing"; }
            else fin = await falCheck(fin, vurl);
            up.final = fin;
            if (fin.status === "done") { up.status = "done"; up.video_url = fin.url; }
            if (fin.status === "failed") { up.status = "failed"; up.error = fin.error; }
          }
        }
      }
      up.updated_at = new Date().toISOString();
      const { data: p2 } = await db.from("roc_projects").update(up).eq("id", p.id).select("*").single();
      return json({ project: p2 });
    }
    return json({ error: "action" }, 400);
  } catch (e) {
    return json({ error: String((e as Error).message || e).slice(0, 400) }, 500);
  }
});
