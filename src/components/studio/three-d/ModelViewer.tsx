/**
 * GLB/GLTF preview via @google/model-viewer (CDN).
 * Touch orbit + zoom. No Three.js package required.
 */
import { useEffect } from "react";
import { cn } from "@/lib/utils";

declare global {
  namespace JSX {
    interface IntrinsicElements {
      "model-viewer": React.DetailedHTMLProps<
        React.HTMLAttributes<HTMLElement> &
          {
            src?: string;
            alt?: string;
            "camera-controls"?: boolean;
            "touch-action"?: string;
            "shadow-intensity"?: string;
            exposure?: string;
            loading?: string;
            reveal?: string;
            style?: React.CSSProperties;
          },
        HTMLElement
      >;
    }
  }
}

let scriptPromise: Promise<void> | null = null;
function ensureModelViewer(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (customElements.get("model-viewer")) return Promise.resolve();
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.type = "module";
    s.src = "https://unpkg.com/@google/model-viewer@4.0.0/dist/model-viewer.min.js";
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("Failed to load model-viewer"));
    document.head.appendChild(s);
  });
  return scriptPromise;
}

export function ModelViewer({
  src,
  className,
  alt = "3D model",
}: {
  src: string | null;
  className?: string;
  alt?: string;
}) {
  useEffect(() => {
    void ensureModelViewer();
  }, []);

  if (!src) {
    return (
      <div
        className={cn(
          "flex h-full min-h-[240px] w-full items-center justify-center rounded-2xl border border-dashed border-white/15 bg-black/30 text-sm text-white/45",
          className,
        )}
      >
        Import a GLB / GLTF model or generate one
      </div>
    );
  }

  return (
    <model-viewer
      src={src}
      alt={alt}
      camera-controls
      touch-action="pan-y"
      shadow-intensity="1"
      exposure="1"
      loading="eager"
      reveal="auto"
      className={cn("h-full min-h-[280px] w-full rounded-2xl bg-[#0a0a0c]", className)}
      style={{ width: "100%", height: "100%", minHeight: 280, background: "#0a0a0c" }}
    />
  );
}
