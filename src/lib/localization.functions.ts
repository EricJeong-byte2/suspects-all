import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

/** Only translations of facts already returned to this caller may leave the server. */
export const discoveredTranslations = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { caseId: string }) => z.object({ caseId: z.enum(["case1", "case2", "case3", "case4", "case5"]) }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: state, error } = await context.supabase.rpc("get_case_state", { p_case: data.caseId });
    if (error) throw error;
    const { translationsForDiscovered } = await import("./localization.server");
    return translationsForDiscovered(state);
  });