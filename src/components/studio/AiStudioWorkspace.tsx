   
/**
 * Motio2edit AI Studio — guests + signed-in. generateMedia backend.
 * Theme-aware (light/dark), agent-style replies, multi-ref UI, compact prompt bar.
 * Guests explore UI; upload/generate require sign-in.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  Download,
  Loader2,
  RotateCcw,
  Sparkles,
  Upload,
  X,
  Maximize2,
  Settings2,
} from "lucide-react";
import { toast } from "sonner";

import { Header } from "@/components/Header";
import { StudioModeSwitch, type StudioMode } from "@/components/studio/StudioModeSwitch";
import { PixelBlockProgress } from "@/components/studio/PixelBlockProgress";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { generateMedia } from "@/lib/generate.functions";
import { isAdminEmail } from "@/lib/admin-config";
import { canAccessVideo } from "@/lib/policy";
import { quoteStandardCredits } from "@/lib/studio/image/standard";
import { triggerBrowserDownload } from "@/lib/secure-image-download";
import { uploadToStorage as uploadToStorageUtil } from "@/lib/editor/editor.utils";
import { cn } from "@/lib/utils";
import { startGeneration, endGeneration } from "@/lib/generation-status";
import { planHasPremiumAccess, type PlanId } from "@/lib/plans";
import { useTheme } from "@/lib/theme";
import { getDiscoverImageSamples } from "@/lib/discover-r2-samples";
import { VoiceInputButton } from "@/components/VoiceInputButton";

type Intelligence = "standard" | "premium";
type ComposerMode = "auto" | "composer";

type StudioMessage = {
  id: string;
  role: "user" | "ai";
  prompt?: string;
  mediaPreview?: string | null;
  mediaKind?: "image" | "video" | null;
  status?: "preparing" | "submitting" | "generating" | "finalizing" | "completed" | "error" | "reply";
  statusText?: string;
  resultUrl?: string | null;
  resultKind?: "image" | "video";
  error?: string;
  replyText?: string;
  genKind?: "image" | "video";
  showUpgrade?: boolean;
};

type RefItem = {
  id: string;
  file?: File;
  preview: string;
  kind: "image" | "video";
};

const DISCOVER_ITEMS = getDiscoverImageSamples()
  .slice(0, 12)
  .map((s) => ({
    id: s.id,
    kind: "image" as const,
    url: s.url,
    info: s.title,
    prompt: s.prompt,
  }));
