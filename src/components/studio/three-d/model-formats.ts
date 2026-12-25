/** Accepted 3D upload formats for Motio2edit 3D Studio */

export const MODEL_3D_ACCEPT =
  ".glb,.gltf,.obj,.stl,.fbx,.usdz,model/gltf-binary,model/gltf+json,model/obj,model/stl,model/vnd.usdz+zip,application/octet-stream";

export const MODEL_3D_EXT = [".glb", ".gltf", ".obj", ".stl", ".fbx", ".usdz"] as const;

export const MAX_MODEL_BYTES = 80 * 1024 * 1024; // 80 MB

export function isModel3dFile(file: File): boolean {
  const name = file.name.toLowerCase();
  if (MODEL_3D_EXT.some((ext) => name.endsWith(ext))) return true;
  const t = (file.type || "").toLowerCase();
  return (
    t.includes("gltf") ||
    t.includes("glb") ||
    t.includes("obj") ||
    t.includes("stl") ||
    t.includes("fbx") ||
    t.includes("usdz") ||
    t === "application/octet-stream"
  );
}

/** model-viewer natively displays GLB/GLTF/USDZ; others need conversion notice */
export function canPreviewInViewer(file: File): boolean {
  const n = file.name.toLowerCase();
  return n.endsWith(".glb") || n.endsWith(".gltf") || n.endsWith(".usdz");
}

export function modelKindLabel(file: File): string {
  const n = file.name.toLowerCase();
  for (const ext of MODEL_3D_EXT) {
    if (n.endsWith(ext)) return ext.slice(1).toUpperCase();
  }
  return "3D";
}
