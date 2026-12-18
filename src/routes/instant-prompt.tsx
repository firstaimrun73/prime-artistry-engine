import { createFileRoute } from "@tanstack/react-router";
import { Header } from "@/components/Header";
import { InstantPrompt } from "@/components/instant-prompt/InstantPrompt";

export const Route = createFileRoute("/instant-prompt")({
  head: () => ({
    meta: [
      { title: "Instant Prompt — Motio2edit" },
      {
        name: "description",
        content:
          "Custom prompts that make AI understand you better and follow instructions more precisely.",
      },
    ],
  }),
  component: InstantPromptPage,
});

function InstantPromptPage() {
  return (
    <div className="min-h-[100dvh] bg-background">
      <Header />
      <InstantPrompt />
    </div>
  );
}
