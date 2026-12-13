// Analyse d'un repas décrit en texte (ou dicté) ou pris en photo.
// La clé Claude reste ici, côté serveur (secret ANTHROPIC_API_KEY).
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import Anthropic from "npm:@anthropic-ai/sdk@1.20.0";

// Une clé personnelle « limitée à l'organisation » exige l'ID d'espace de travail
// (secret facultatif ANTHROPIC_WORKSPACE_ID, format wrkspc_...).
const workspaceId = Deno.env.get("ANTHROPIC_WORKSPACE_ID");
const client = new Anthropic({
  apiKey: Deno.env.get("ANTHROPIC_API_KEY"),
  defaultHeaders: workspaceId ? { "anthropic-workspace-id": workspaceId } : undefined,
});

const SYSTEM = `Tu es un nutritionniste. On te décrit un repas (texte, dictée vocale ou photo).
Décompose-le en aliments et estime pour chacun le poids en grammes et les valeurs nutritionnelles.
Règles :
- Si l'utilisateur donne un poids, utilise-le exactement. Sinon estime une portion réaliste.
- Base-toi sur les valeurs de la table Ciqual (ANSES) pour les aliments génériques, et sur les valeurs habituelles des marques françaises pour les produits de marque.
- Les aliments sont considérés cuits s'ils sont habituellement consommés cuits, sauf mention contraire.
- Noms en français, courts et précis (ex. "Riz basmati cuit").
- confidence : "high" si l'utilisateur a donné aliment et poids, "medium" si portion estimée, "low" si photo peu claire.
- Si rien d'alimentaire n'est décrit, renvoie une liste vide et explique pourquoi dans note.`;

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["items", "note"],
  properties: {
    items: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["name", "grams", "kcal", "protein_g", "carbs_g", "fat_g", "confidence"],
        properties: {
          name: { type: "string" },
          grams: { type: "number" },
          kcal: { type: "number" },
          protein_g: { type: "number" },
          carbs_g: { type: "number" },
          fat_g: { type: "number" },
          confidence: { type: "string", enum: ["high", "medium", "low"] },
        },
      },
    },
    note: { type: "string" },
  },
};

// CORS : nécessaire pour la version web (navigateur), sans effet sur l'appli mobile.
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

const MEDIA = new Set(["image/jpeg", "image/png", "image/webp"]);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "POST attendu" }, 405);
  let body: { text?: string; imageBase64?: string; mediaType?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: "JSON invalide" }, 400);
  }
  const text = (body.text ?? "").trim().slice(0, 2000);
  const image = body.imageBase64;
  if (!text && !image) return json({ error: "Décris le repas ou envoie une photo." }, 400);
  if (image && (image.length > 7_000_000 || !MEDIA.has(body.mediaType ?? ""))) {
    return json({ error: "Photo trop lourde ou format non pris en charge." }, 400);
  }

  const content: Anthropic.Beta.BetaContentBlockParam[] = [];
  if (image) {
    content.push({
      type: "image",
      source: { type: "base64", media_type: body.mediaType as "image/jpeg", data: image },
    });
  }
  content.push({
    type: "text",
    text: text ? `Repas : ${text}` : "Analyse le repas sur cette photo.",
  });

  try {
    const response = await client.beta.messages.create({
      model: "claude-opus-5-5",
      max_tokens: 4000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: SYSTEM,
      output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA } },
      messages: [{ role: "user", content }],
    });

    if (response.stop_reason === "refusal") {
      return json({ error: "Analyse impossible pour ce contenu." }, 422);
    }
    const block = response.content.find((b) => b.type === "text");
    if (!block || block.type !== "text") return json({ error: "Réponse vide." }, 502);
    return json(JSON.parse(block.text));
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) {
      return json({ error: "Clé Claude manquante ou invalide côté serveur." }, 500);
    }
    if (e instanceof Anthropic.RateLimitError) {
      return json({ error: "Trop de demandes, réessaie dans un instant." }, 429);
    }
    if (e instanceof Anthropic.APIError) {
      console.error("Claude API", e.status, e.message);
      const hint = e.status === 400 && /workspace/i.test(e.message)
        ? "La clé Claude doit être limitée à un espace de travail (ou ajouter ANTHROPIC_WORKSPACE_ID)."
        : e.status === 403 || e.status === 402 || /credit/i.test(e.message)
        ? "Crédit Claude insuffisant ou accès refusé : vérifie la facturation sur la console Claude."
        : "Le service d'analyse est indisponible.";
      return json({ error: hint }, 502);
    }
    console.error(e);
    return json({ error: "Erreur inattendue." }, 500);
  }
});
