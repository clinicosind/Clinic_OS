# How the introduction video was made

86.4 seconds, 1920x1080. Made on 2026-12-30 with Claude Code (Claude Opus 5.6) and free tools on a Mac. The video itself is not in git.

- **Website copy:** `saarthi-intro-2026-12-30.mp4` (30 frames a second, 5 MB) in the public Supabase storage bucket `website-media`. Its address is `INTRO_VIDEO_URL` in `apps/web/src/lib/site-pages.ts`.
- **Full quality:** two 60 frames a second files, with and without the voice, are with the owner.
- **Captions and still picture:** `intro-captions.vtt` and `intro-poster.jpg` in `apps/web/public/`.

## Files here
| File | What it does |
| --- | --- |
| `film.html` | Every scene. `seek(t)` draws the picture at `t` seconds. Expects the Inter, Noto Sans Devanagari and Kalam fonts (from Fontsource) in a folder named `f/`. |
| `render.mjs` | Saves frames `a` to `b` as a silent video, with Playwright and ffmpeg. |
| `music.py` | Makes the music and sound effects from scratch. |
| `say.py` | Speaks the lines with Kokoro, a free voice model that runs on the computer. Voice `hf_alpha`. Run it in a folder named `tts/`. |
| `vo.py` | Puts the spoken lines at their times. |

## Steps
1. Render 5,184 frames with `render.mjs`, in eight parts at once, and join them.
2. Run `music.py`, `say.py` and `vo.py`, then mix the voice over the music with ffmpeg.
3. Make the website copy: `ffmpeg -i full.mp4 -vf fps=30 -c:v libx264 -preset slow -tune animation -crf 28 -pix_fmt yuv420p -c:a aac -b:a 112k -movflags +faststart out.mp4`

## To replace it
Upload the new file under a new dated name, change `INTRO_VIDEO_URL`, and update the captions if the words change. The names and numbers in the video are made up.
