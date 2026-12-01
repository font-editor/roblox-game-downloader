# GAMEFORGE AI

A GitHub Pages frontend plus a Cloudflare Worker backend for looking up public Roblox experience metadata and requesting an AI-generated HTML game inspired by the submitted description.

## Files

- `index.html` — static website; publish this with GitHub Pages.
- `worker.js` — Cloudflare Worker backend; deploy separately.

## 1. Deploy the Worker

1. Sign in to Cloudflare and open **Workers & Pages**.
2. Create a Worker named `gameforge-api`.
3. Replace its starter code with `worker.js` from this project.
4. Deploy it.
5. In Worker Settings → Variables and Secrets, add:
   - `OPENAI_API_KEY` — mark as a secret.
   - `DOWNLOAD_PASSCODE` — set to the passcode you want; do not publish it.
   - `ALLOWED_ORIGIN` — your GitHub Pages origin only, e.g. `https://USERNAME.github.io`.
   - Optional `OPENAI_MODEL` — defaults to `gpt-4o-mini`.
6. Redeploy after changing secrets.

The OpenAI API is billed separately from ChatGPT. Set a spending limit in your API account.

## 2. Connect the frontend

In `index.html`, replace:

`PASTE_YOUR_CLOUDFLARE_WORKER_URL_HERE`

with your deployed Worker URL, for example:

`https://gameforge-api.YOUR-SUBDOMAIN.workers.dev`

Do not add a trailing slash.

## 3. Publish on GitHub Pages

1. Create a GitHub repository.
2. Upload `index.html` to the repository root.
3. Open Settings → Pages.
4. Choose **Deploy from a branch**, branch `main`, folder `/ (root)`.
5. Save and wait for the published URL.

For a project site such as `https://USERNAME.github.io/gameforge-ai/`, set `ALLOWED_ORIGIN` to `https://USERNAME.github.io` (no path).

## Important limitations and security

- Roblox endpoints provide public metadata and an icon, not the original place's private scripts, map, models, or gameplay. The AI recreates an interpretation based on the public description and the details the user edits.
- Generated games may load Three.js from a CDN and therefore need internet access.
- The download passcode is checked by the Worker, not exposed in the frontend source. However, a shared passcode is not per-user authentication. Add rate limiting and abuse protection before making the service public.
- The `/generate` endpoint currently has no user authentication or quota enforcement. Restrict access/rate-limit it before public launch to avoid unexpected API charges.
- The Worker returns generated HTML as a file. Only download and run HTML from sources you trust.
