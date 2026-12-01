export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin");
    const allowed = env.ALLOWED_ORIGIN;
    const cors = {
      "Access-Control-Allow-Origin": origin === allowed ? origin : allowed,
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Vary": "Origin"
    };
    const json = (data, status=200) => new Response(JSON.stringify(data), {
      status, headers:{...cors,"Content-Type":"application/json","Cache-Control":"no-store"}
    });
    if (origin && origin !== allowed) return json({error:"Origin not allowed."},403);
    if (request.method === "OPTIONS") return new Response(null,{status:204,headers:cors});
    if (request.method !== "POST") return json({error:"Method not allowed."},405);

    try {
      const path = new URL(request.url).pathname;

      if (path === "/analyze") {
        const {placeId} = await request.json();
        if (!/^\d{1,20}$/.test(String(placeId || ""))) return json({error:"Invalid Roblox game ID."},400);

        const universeRes = await fetch(`https://apis.roblox.com/universes/v1/places/${placeId}/universe`);
        if (!universeRes.ok) return json({error:"Could not find that Roblox experience. It may be private or unavailable."},404);
        const universe = await universeRes.json();
        if (!universe.universeId) return json({error:"Roblox did not return a universe ID."},404);

        const detailsRes = await fetch(`https://games.roblox.com/v1/games?universeIds=${universe.universeId}`);
        if (!detailsRes.ok) return json({error:"Could not retrieve Roblox game details."},502);
        const details = await detailsRes.json();
        const game = details.data?.[0];
        if (!game) return json({error:"No public game details were returned."},404);

        const iconRes = await fetch(`https://thumbnails.roblox.com/v1/games/icons?universeIds=${universe.universeId}&size=512x512&format=Png&isCircular=false`);
        let icon = "";
        if (iconRes.ok) {
          const iconData = await iconRes.json();
          icon = iconData.data?.[0]?.imageUrl || "";
        }
        return json({
          placeId:String(placeId), universeId:String(universe.universeId),
          name:game.name || "Unknown game",
          description:game.description || "",
          creator:game.creator?.name || "Unknown",
          genre:game.genre || game.genreL1 || "Unknown",
          icon
        });
      }

      if (path === "/generate") {
        const {game} = await request.json();
        if (!game || typeof game.name !== "string" || typeof game.description !== "string" || typeof game.genre !== "string") {
          return json({error:"Missing game name, description or genre."},400);
        }
        if (game.name.length>150 || game.description.length>5000 || game.genre.length>80) {
          return json({error:"Game details exceed the allowed length."},400);
        }

        const prompt = `Create a polished, genuinely playable browser game inspired by the Roblox experience described below. Do not claim to have accessed the original game's private map, scripts or assets. Use original designs. Make the result a complete single HTML document with clear start/restart flow, responsive HUD, meaningful objectives and mechanics appropriate to the genre. Prefer a 3D Three.js experience with WASD movement, mouse-look camera, collisions, lighting, detailed level geometry and interactive objects when suitable. Three.js may be loaded from a public CDN; disclose in the in-game instructions that internet is needed for the 3D library. Do not output a static mockup or a trivial collect-a-square demo. Avoid external image assets where possible; create environment objects procedurally. Return only HTML, no Markdown fences.

Game name: ${game.name}
Creator: ${String(game.creator || "Unknown").slice(0,150)}
Genre selected by user: ${game.genre}
Description: ${game.description}`;

        const aiRes = await fetch("https://api.openai.com/v1/chat/completions", {
          method:"POST",
          headers:{"Authorization":`Bearer ${env.OPENAI_API_KEY}`,"Content-Type":"application/json"},
          body:JSON.stringify({
            model:env.OPENAI_MODEL || "gpt-4o-mini",
            temperature:0.7,
            max_tokens:12000,
            messages:[
              {role:"system",content:"You are an expert game developer. Output complete, working HTML game documents only."},
              {role:"user",content:prompt}
            ]
          })
        });
        if (!aiRes.ok) {
          const err = await aiRes.text();
          console.error("OpenAI error:",err.slice(0,1500));
          return json({error:"AI provider error. Check your API key, API billing, model access and Worker logs."},502);
        }
        const result = await aiRes.json();
        let html = result.choices?.[0]?.message?.content?.trim() || "";
        html = html.replace(/^```(?:html)?\s*/i,"").replace(/\s*```$/,"").trim();
        if (!/^<!doctype html/i.test(html) && !/^<html/i.test(html)) return json({error:"AI did not return a complete HTML document. Try again."},502);
        if (html.length > 500000) return json({error:"Generated game is too large. Try a simpler prompt."},502);
        return json({html});
      }

      if (path === "/download") {
        const body = await request.json();
        if (!env.DOWNLOAD_PASSCODE || body.passcode !== env.DOWNLOAD_PASSCODE) return json({error:"Incorrect passcode."},401);
        if (typeof body.html !== "string" || body.html.length>500000 || !/<html[\s>]/i.test(body.html)) {
          return json({error:"Invalid HTML download."},400);
        }
        return new Response(body.html,{
          status:200,
          headers:{...cors,"Content-Type":"text/html;charset=utf-8","Content-Disposition":'attachment; filename="GAMEFORGE-GAME.html"',"Cache-Control":"no-store"}
        });
      }
      return json({error:"Endpoint not found."},404);
    } catch (error) {
      console.error(error);
      return json({error:"Server error. Check your Cloudflare Worker logs."},500);
    }
  }
};
