# Roc AI – Video Studio

Write an idea, pick a style (3D film, cartoon, anime, cinematic, realistic, clay, toy bricks, watercolor), a format (TikTok 9:16, YouTube 16:9, Instagram 1:1) and a length (5 s – 3 min): Roc AI writes the scenes, renders them with AI video models on fal.ai, joins them and can add a narrator voice.

- Web app: `web/` (GitHub Pages) – https://edmondmeidani-jpg.github.io/roc-ai/
- Android app: `android/` – built by GitHub Actions, APK in Releases (`Roc-AI.apk`)
- Server: Supabase Edge Function `supabase/functions/roc` (secret `FAL_KEY`) and `supabase/schema.sql`
