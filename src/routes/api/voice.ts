import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/voice")({
  server: { handlers: { POST: async ({ request }) => {
    const { handleVoice } = await import("@/lib/ai/voice.server");
    return handleVoice(request);
  } } },
});
