/**
 * 3D Studio workspace — import/preview + fal Tripo H3.1 / Trellis 2 generation.
 * Generation locked for free/starter; import/preview available when signed in.
 * Image-to-3D uploads via existing uploadToStorage (HTTPS signed URL for fal).
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Box, Download, Loader2, Upload, Wand2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth";
import { canAccess3D } from "@/lib/policy";
import { isAdminEmail } from "@/lib/admin-config";
import { CREDIT_COST } from "@/lib/plans";
import { generate3d } from "@/lib/generate-3d.functions";
import { uploadToStorage } from "@/lib/editor/editor.utils";
import { ModelViewer } from "./ModelViewer";
import {
  MAX_MODEL_BYTES,
  MODEL_3D_ACCEPT,
  canPreviewInViewer,
  isModel3dFile,
  modelKindLabel,
} from "./model-formats";
import { cn } from "@/lib/utils";

const ACCENT = "#7C3AED";
const COST_HINT = (CREDIT_COST as { model3d?: number }).model3d ?? 150;

export function Studio3DWorkspace() {
  const { user, profile, loading, refreshProfile } = useAuth();
  const generate = useServerFn(generate3d);
  const fileRef = useRef<HTMLInputElement>(null);
  const imageRef = useRef<HTMLInputElement>(null);

  const [modelUrl, setModelUrl] = useState<string | null>(null);
  const [localBlob, setLocalBlob] = useState<string | null>(null);
  const [fileLabel, setFileLabel] = useState<string | null>(null);
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [genMode, setGenMode] = useState<"text-to-3d" | "image-to-3d">("text-to-3d");
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageRemote, setImageRemote] = useState<string | null>(null);
  const generatingRef = useRef(false);

  const isAdmin = isAdminEmail(profile?.email);
  const isGuest = !user;
  const threeOk = canAccess3D({
    plan: profile?.plan,
    email: profile?.email,
    isAdmin,
  });

  useEffect(() => {
    return () => {
      if (localBlob?.startsWith("blob:")) URL.revokeObjectURL(localBlob);
      if (imagePreview?.startsWith("blob:")) URL.revokeObjectURL(imagePreview);
    };
  }, [localBlob, imagePreview]);

  const onImport = useCallback(
    (file: File) => {
      if (!isModel3dFile(file)) {
        toast.error("Use GLB, GLTF, OBJ, STL, FBX, or USDZ.");
        return;
      }
      if (file.size > MAX_MODEL_BYTES) {
        toast.error("File is too large (max 80 MB).");
        return;
      }
      if (localBlob?.startsWith("blob:")) URL.revokeObjectURL(localBlob);
      const url = URL.createObjectURL(file);
      setLocalBlob(url);
      setFileLabel(`${modelKindLabel(file)} · ${file.name}`);
      if (canPreviewInViewer(file)) {
        setModelUrl(url);
      } else {
        setModelUrl(null);
        toast.message(
          `${modelKindLabel(file)} imported. Live preview works best with GLB/GLTF/USDZ.`,
        );
      }
    },
    [localBlob],
  );

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const list = Array.from(input.files ?? []);
    input.value = "";
    if (list[0]) onImport(list[0]);
  };

  const onImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const f = input.files?.[0];
    input.value = "";
    if (!f) return;
    if (!f.type.startsWith("image/")) {
      toast.error("Choose an image file.");
      return;
    }
    if (f.size > 25 * 1024 * 1024) {
      toast.error("Image is too large (max 25 MB).");
      return;
    }
    if (isGuest || !user?.id) {
      toast.error("Sign in to upload a reference image.");
      return;
    }
    if (imagePreview?.startsWith("blob:")) URL.revokeObjectURL(imagePreview);
    const preview = URL.createObjectURL(f);
    setImagePreview(preview);
    setUploading(true);
    try {
      const httpsUrl = await uploadToStorage(f, user.id);
      if (!httpsUrl?.startsWith("https://")) throw new Error("Upload did not return HTTPS URL.");
      setImageRemote(httpsUrl);
      toast.success("Image uploaded for 3D generation");
    } catch (err) {
      setImageRemote(null);
      toast.error(err instanceof Error ? err.message : "Image upload failed");
    } finally {
      setUploading(false);
    }
  };

  const runGenerate = async () => {
    if (generatingRef.current) return;
    if (isGuest) {
      toast.error("Sign in to generate 3D models.");
      return;
    }
    if (!threeOk) {
      toast.error("3D generation requires Plus or higher. Upgrade on Pricing.");
      return;
    }
    if (genMode === "text-to-3d" && !prompt.trim()) {
      toast.error("Describe the 3D model you want.");
      return;
    }
    if (genMode === "image-to-3d" && !imageRemote?.startsWith("https://")) {
      toast.error("Upload a reference image first.");
      return;
    }
    generatingRef.current = true;
    setBusy(true);
    try {
      const res = await generate({
        data: {
          mode: genMode,
          prompt: prompt.trim() || null,
          imageUrl: imageRemote,
          budget: false,
        },
      });
      const url = (res as { outputUrl?: string })?.outputUrl;
      if (!url) throw new Error("No model returned.");
      setModelUrl(url);
      setFileLabel("Generated GLB");
      await refreshProfile?.();
      toast.success("3D model ready");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "3D generation failed");
    } finally {
      generatingRef.current = false;
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="relative min-h-[280px] overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-b from-[#121218] to-[#0a0a0c] sm:min-h-[360px]">
        <div className="absolute left-3 top-3 z-10 inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-black/50 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-white/70 backdrop-blur">
          <Box className="h-3 w-3" style={{ color: ACCENT }} />
          3D Viewport
        </div>
        <div className="h-[280px] w-full sm:h-[360px]">
          <ModelViewer src={modelUrl} />
        </div>
        {fileLabel && (
          <p className="absolute bottom-2 left-3 right-3 truncate text-[11px] text-white/50">{fileLabel}</p>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-white/90 hover:bg-white/10"
        >
          <Upload className="h-3.5 w-3.5" />
          Import model
        </button>
        <input
          ref={fileRef}
          type="file"
          accept={MODEL_3D_ACCEPT}
          className="hidden"
          onChange={onFileChange}
        />
        {modelUrl?.startsWith("https://") && (
          <a
            href={modelUrl}
            download
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-white/90 hover:bg-white/10"
          >
            <Download className="h-3.5 w-3.5" />
            Download
          </a>
        )}
      </div>

      <div className="rounded-2xl border border-violet-500/25 bg-violet-500/5 p-3 sm:p-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold text-violet-300">Generate with AI</p>
          <p className="text-[11px] text-white/45">~{COST_HINT} credits · Plus+</p>
        </div>

        {!threeOk && !isGuest && (
          <p className="mb-3 text-xs text-amber-200/90">
            3D generation is locked on Free and Starter ($4.99).{" "}
            <Link to="/pricing" className="underline" style={{ color: ACCENT }}>
              Upgrade to Plus
            </Link>{" "}
            for access. You can still import and preview models.
          </p>
        )}
        {isGuest && (
          <p className="mb-3 text-xs text-white/55">
            <Link to="/auth" className="font-semibold underline" style={{ color: ACCENT }}>
              Sign in
            </Link>{" "}
            to generate and upload references.
          </p>
        )}

        <div className="mb-2 flex gap-1 rounded-full border border-white/10 bg-black/30 p-0.5 text-[11px] font-semibold">
          <button
            type="button"
            className={cn(
              "flex-1 rounded-full px-2 py-1.5",
              genMode === "text-to-3d" ? "bg-violet-600 text-white" : "text-white/60",
            )}
            onClick={() => setGenMode("text-to-3d")}
          >
            Text → 3D
          </button>
          <button
            type="button"
            className={cn(
              "flex-1 rounded-full px-2 py-1.5",
              genMode === "image-to-3d" ? "bg-violet-600 text-white" : "text-white/60",
            )}
            onClick={() => setGenMode("image-to-3d")}
          >
            Image → 3D
          </button>
        </div>

        {genMode === "text-to-3d" ? (
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            rows={3}
            placeholder="A small ceramic coffee mug, studio lighting…"
            className="mb-2 w-full resize-none rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-sm text-white placeholder:text-white/35 focus:outline-none focus:ring-1 focus:ring-violet-500/50"
            disabled={busy}
          />
        ) : (
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => imageRef.current?.click()}
              disabled={uploading || isGuest}
              className="rounded-full border border-white/15 px-3 py-1.5 text-xs font-medium text-white/80 disabled:opacity-50"
            >
              {uploading ? "Uploading…" : "Upload reference image"}
            </button>
            <input
              ref={imageRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => void onImageChange(e)}
            />
            {imagePreview && (
              <img src={imagePreview} alt="" className="h-12 w-12 rounded-lg object-cover" />
            )}
            {imageRemote && (
              <span className="text-[10px] text-emerald-300/90">Ready for generation</span>
            )}
          </div>
        )}

        <button
          type="button"
          disabled={busy || loading || uploading || isGuest || !threeOk}
          onClick={() => void runGenerate()}
          className="inline-flex w-full items-center justify-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50 sm:w-auto"
          style={{ backgroundColor: ACCENT }}
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
          {busy ? "Generating…" : "Generate 3D model"}
        </button>
      </div>

      <p className="text-center text-[11px] text-white/35">
        Import GLB, GLTF, OBJ, STL, FBX, USDZ. AI uses fal.ai Tripo H3.1 (server-side).
      </p>
    </div>
  );
}
