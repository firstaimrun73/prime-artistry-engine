import { createFileRoute } from "@tanstack/react-router";
import { Header } from "@/components/Header";
import { Photoshopper } from "@/components/photoshopper/Photoshopper";

export const Route = createFileRoute("/photoshopper")({
  head: () => ({
    meta: [
      { title: "Instant Photoshopper — Motio2edit" },
      {
        name: "description",
        content:
          "Paid human photo and video editing. Submit a request, get a price, then chat and upload with a permanent ticket ID.",
      },
    ],
  }),
  component: PhotoshopperPage,
});

function PhotoshopperPage() {
  return (
    <div className="min-h-[100dvh] bg-background">
      <Header />
      <Photoshopper />
    </div>
  );
}
