/**
 * Instant Photoshopper — professional human photo-editing service (not AI).
 * Multi-step guest-friendly flow. Paid jobs require server-verified PayPal capture.
 */
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Header } from "@/components/Header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/lib/auth";
import {
  pageHead,
  SITE_NAME,
  instantPhotoshopperServiceJsonLd,
  breadcrumbJsonLd,
  faqPageJsonLd,
  INSTANT_PHOTOSHOPPER_FAQS,
} from "@/lib/seo";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import {
  submitPhotoshopperRequest,
  quotePhotoshopperUsd,
  createPhotoshopperPaypalOrder,
  capturePhotoshopperPaypalPayment,
} from "@/lib/photoshopper.functions";
import { getPaypalClientId } from "@/lib/payments.handlers";
import { supabase } from "@/integrations/supabase/client";
import {
  Check,
  ChevronRight,
  ImagePlus,
  Loader2,
  Shield,
  Sparkles,
  Timer,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/instant-photoshopper")({
  head: () => {
    const title = `Instant Photoshopper | Professional Online Photo Editing — ${SITE_NAME}`;
    const description =
      "Professional human photo editing online. Restore old photos, remove objects, change backgrounds, and retouch portraits. Free standard queue or paid priority — not AI generation.";
    const base = pageHead({ title, description, path: "/instant-photoshopper" });
    const schemas = [
      instantPhotoshopperServiceJsonLd(),
      breadcrumbJsonLd([
        { name: "Home", path: "/" },
        { name: "Instant Photoshopper", path: "/instant-photoshopper" },
      ]),
      faqPageJsonLd(INSTANT_PHOTOSHOPPER_FAQS),
    ];
    return {
      ...base,
      scripts: schemas.map((data) => ({
        type: "application/ld+json",
        children: JSON.stringify(data),
      })),
    };
  },
  component: InstantPhotoshopperPage,
});
