/**
 * 3D Studio generation via fal.ai (Tripo H3.1 / Trellis 2).
 * Server-authoritative: plan gate + credit deduct. Never expose FAL key.
 *
 * Verified model IDs (fal docs, Dec 2026):
 * - tripo3d/h3.1/text-to-3d   (~$0.10–$0.30)
 * - tripo3d/h3.1/image-to-3d  (~$0.20–$0.40)
 * - fal-ai/trellis-2          (~$0.25–$0.35)
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { isAdminClaims } from "@/lib/admin-guard.server";
import { canAccess3D } from "@/lib/policy";
import { CREDIT_COST, type PlanId } from "@/lib/plans";
import { videoCogsStaircaseCredits } from "@/lib/billing/customer-pricing";

/** Verified fal COGS USD (Dec 2026 docs) — inlined so plans.ts export is optional */
const MODEL_3D_PROVIDER_COGS_USD = {
  textTo3dStandard: 0.2,
  imageTo3dStandard: 0.3,
  imageTo3dBudget: 0.3,
  imageTo3dHd: 0.4,
} as const;

const FAL_QUEUE = "https://queue.fal.run/";

export const TRIPO_TEXT_TO_3D = "tripo3d/h3.1/text-to-3d";
export const TRIPO_IMAGE_TO_3D = "tripo3d/h3.1/image-to-3d";
export const TRELLIS_2 = "fal-ai/trellis-2";

const Generate3dSchema = z.object({
  mode: z.enum(["text-to-3d", "image-to-3d"]),
  prompt: z.string().max(1024).optional().nullable(),
  imageUrl: z.string().url().optional().nullable(),
  budget: z.boolean().optional().nullable(),
});

function quote3dCredits(mode: "text-to-3d" | "image-to-3d", budget?: boolean | null): number {
  const cogs =
    mode === "image-to-3d" && budget
      ? MODEL_3D_PROVIDER_COGS_USD.imageTo3dBudget
      : mode === "image-to-3d"
        ? MODEL_3D_PROVIDER_COGS_USD.imageTo3dStandard
        : MODEL_3D_PROVIDER_COGS_USD.textTo3dStandard;
  try {
    return videoCogsStaircaseCredits(cogs);
  } catch {
    return (CREDIT_COST as { model3d?: number }).model3d ?? 150;
  }
}

async function falSubscribe(
  model: string,
  input: Record<string, unknown>,
  falKey: string,
): Promise<{
  model_mesh?: { url?: string };
  model_urls?: { glb?: string };
  model_glb?: { url?: string };
  glb_url?: string;
}> {
  const submit = await fetch(`${FAL_QUEUE}${model}`, {
    method: "POST",
    headers: {
      Authorization: `Key ${falKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(input),
  });
  if (!submit.ok) {
    const body = await submit.text().catch(() => "");
    throw new Error(`3D provider submit failed (${submit.status}): ${body.slice(0, 240)}`);
  }
  const submitted = (await submit.json()) as {
    status_url?: string;
    response_url?: string;
  };
  if (!submitted.status_url || !submitted.response_url) {
    throw new Error("3D provider did not return a status URL.");
  }

  const deadline = Date.now() + 10 * 60 * 1000;
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 2500));
    const st = await fetch(submitted.status_url, {
      headers: { Authorization: `Key ${falKey}` },
    });
    if (!st.ok) continue;
    const status = (await st.json()) as { status?: string };
    if (status.status === "COMPLETED") break;
    if (status.status === "FAILED" || status.status === "ERROR") {
      throw new Error("3D generation failed at the provider.");
    }
  }

  const res = await fetch(submitted.response_url, {
    headers: { Authorization: `Key ${falKey}` },
  });
  if (!res.ok) throw new Error(`3D provider result failed (${res.status})`);
  return (await res.json()) as {
    model_mesh?: { url?: string };
    model_urls?: { glb?: string };
    model_glb?: { url?: string };
    glb_url?: string;
  };
}

export const generate3d = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(Generate3dSchema)
  .handler(async ({ data, context }) => {
    const { supabase, userId, claims } = context as {
      supabase: any;
      userId: string;
      claims: unknown;
    };
    const isAdmin = isAdminClaims(claims as any);

    const falKeyRaw = process.env.FAL_API_KEY || process.env.FAL_KEY || "";
    const falKey = falKeyRaw.trim().replace(/^['"]|['"]$/g, "");
    if (!falKey) throw new Error("FAL API key is not configured.");

    const { data: profile, error: profileErr } = await supabase
      .from("profiles")
      .select("plan, credits, email")
      .eq("id", userId)
      .single();
    if (profileErr || !profile) throw new Error("Could not load your profile.");

    const plan = (profile.plan || "free") as PlanId;
    const credits = profile.credits ?? 0;
    const email = profile.email as string | null;

    if (!canAccess3D({ plan, email, isAdmin })) {
      throw new Error(
        "3D Studio generation requires Plus ($9.99) or a higher plan. Starter and Free are locked for cost protection.",
      );
    }

    if (data.mode === "text-to-3d" && !(data.prompt || "").trim()) {
      throw new Error("Enter a prompt describing the 3D model.");
    }
    if (data.mode === "image-to-3d" && !data.imageUrl?.startsWith("https://")) {
      throw new Error("Upload an image first (HTTPS URL required).");
    }

    const cost = isAdmin ? 0 : quote3dCredits(data.mode, data.budget);
    if (!isAdmin && credits < cost) {
      throw new Error(`Not enough credits. This 3D generation costs about ${cost} credits.`);
    }

    if (!isAdmin && cost > 0) {
      const { error: debitErr } = await supabase
        .from("profiles")
        .update({ credits: credits - cost })
        .eq("id", userId)
        .gte("credits", cost);
      if (debitErr) throw new Error("Could not reserve credits for 3D generation.");
    }

    try {
      let model = TRIPO_TEXT_TO_3D;
      let input: Record<string, unknown> = {};
      if (data.mode === "image-to-3d") {
        if (data.budget) {
          model = TRELLIS_2;
          input = { image_url: data.imageUrl, resolution: 1024 };
        } else {
          model = TRIPO_IMAGE_TO_3D;
          input = {
            image_url: data.imageUrl,
            texture: true,
            pbr: true,
            texture_quality: "standard",
          };
        }
      } else {
        model = TRIPO_TEXT_TO_3D;
        input = {
          prompt: (data.prompt || "").trim(),
          texture: true,
          pbr: true,
          texture_quality: "standard",
          geometry_quality: "standard",
        };
      }

      const result = await falSubscribe(model, input, falKey);
      const url =
        result.model_mesh?.url ||
        result.model_glb?.url ||
        result.model_urls?.glb ||
        result.glb_url ||
        null;
      if (!url) throw new Error("3D provider returned no model file.");

      return {
        outputUrl: url,
        creditsCharged: cost,
        model,
        remainingCredits: isAdmin ? credits : Math.max(0, credits - cost),
      };
    } catch (err) {
      if (!isAdmin && cost > 0) {
        try {
          await supabase.from("profiles").update({ credits }).eq("id", userId);
        } catch {
          /* ignore */
        }
      }
      throw err instanceof Error ? err : new Error("3D generation failed.");
    }
  });

export const quote3dCost = createServerFn({ method: "GET" }).handler(async () => {
  return {
    textTo3d: quote3dCredits("text-to-3d"),
    imageTo3d: quote3dCredits("image-to-3d"),
    imageTo3dBudget: quote3dCredits("image-to-3d", true),
    providerCogsUsd: MODEL_3D_PROVIDER_COGS_USD,
  };
});
