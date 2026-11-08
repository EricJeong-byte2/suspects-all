import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/evidence-review")({
  server: { handlers: { POST: async ({ request }) => {
    const { handleEvidenceReview } = await import("@/lib/ai/evidence.server");
    return handleEvidenceReview(request);
  } } },
});