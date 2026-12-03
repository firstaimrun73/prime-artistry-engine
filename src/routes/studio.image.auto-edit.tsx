/**
 * Maluto AI — Auto Edit product page
 * Ukraine visitors get the parallel pay-per-generation flow.
 * All other countries keep the original credit + login behavior.
 */
import { createFileRoute } from "@tanstack/react-router";
import { AutoEditPage } from "@/components/auto-edit/AutoEditPage";
import { UkraineMalutoGate } from "@/components/auto-edit/UkraineMalutoGate";

function MalutoRoute() {
  return (
    <UkraineMalutoGate>
      <AutoEditPage />
    </UkraineMalutoGate>
  );
}

export const Route = createFileRoute("/studio/image/auto-edit")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Maluto AI — Motio2edit" },
      {
        name: "description",
        content:
          "Maluto AI — upload one photo for automatic intelligent restoration powered by Motio2edit.",
      },
    ],
  }),
  component: MalutoRoute,
});
