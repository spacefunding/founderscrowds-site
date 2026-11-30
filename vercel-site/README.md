# Founderscrowd — Vercel site

## What's inside
- index.html        → founderscrowd.com/          (main site)
- join.html         → founderscrowd.com/join      (signup landing page)
- media-kit.html    → founderscrowd.com/media-kit (sponsor media kit)
- api/subscribe.js  → POST /api/subscribe  (adds emails to Beehiiv)
- api/health.js     → GET  /api/health     (tests the Beehiiv connection)
- data/valuations.json (Private Company Index data, edit to update)
- logo.svg, hero-skyline.jpg, deck-stage.js (assets)

## Deploy (no terminal needed)
1. Vercel dashboard → your project → Settings → Environment Variables. Add:
   - BEEHIIV_API_KEY = your Beehiiv API key (create a NEW one in Beehiiv → Settings → API)
   - BEEHIIV_PUBLICATION_ID = 6dfbba4d-1b4b-4b53-bdaf-252d7fb872bd   (the "pub_" prefix is added automatically)
   Tick Production, Preview and Development.
2. Upload / push this whole folder as the project root (index.html must be at the top level, not inside a subfolder).
3. Framework preset: "Other". Build command: empty. Output directory: empty.
4. Deploy. If you added the env vars after deploying, click Redeploy.

## Test it works
1. Open https://YOUR-SITE.vercel.app/api/health
   You want: {"apiKeySet":true,"publicationIdSet":true,"beehiiv":"connected",...}
2. Subscribe on the homepage with a test email.
3. Beehiiv → Audience → Subscribers. The email appears within a minute.
   (If double opt-in is on, it shows as "pending" until the confirmation email is clicked.)

## Troubleshooting
- health shows apiKeySet:false → env var missing or not redeployed.
- beehiiv: "error 401" → API key wrong or revoked. Make a new key.
- beehiiv: "error 404" → publication ID wrong.
- Page loads but /api/health is 404 → the api folder wasn't uploaded at the root.
- Vercel → Project → Logs shows any "Beehiiv error" details.


## Subscriber questionnaire → Beehiiv
When someone subscribes (or clicks any Premium button) they go through a short questionnaire, see a personalized plan, then go to checkout.
Answers are saved to each subscriber in Beehiiv as custom fields. Already created in Beehiiv (Audience → Custom fields):
first_name, investor_type, experience, accredited, annual_amount, check_size, assets, sectors, goal, sources, timeline, company, persona, chosen_plan
Fields that don't exist in Beehiiv are ignored, so create them before going live.
