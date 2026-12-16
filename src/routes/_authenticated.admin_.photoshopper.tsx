import { createFileRoute } from "@tanstack/react-router";
import { AdminGate } from "@/components/admin/AdminGate";
import { PhotoshopperAdmin } from "@/components/photoshopper/Photoshopper";

export const Route = createFileRoute("/_authenticated/admin_/photoshopper")({
  head: () => ({
    meta: [{ title: "Photoshopper Admin — Motio2edit" }],
  }),
  component: () => (
    <AdminGate>
      <PhotoshopperAdmin />
    </AdminGate>
  ),
});
