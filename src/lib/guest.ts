import { supabase } from "@/integrations/supabase/client";

// Guest sessions use the same owner-scoped RPCs as registered players.
export async function signInGuest() {
  const { data: current, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw sessionError;
  if (current.session) return current.session;

  const { data, error } = await supabase.auth.signInAnonymously();
  if (error) throw error;
  if (!data.session) throw new Error("게스트 입장에 실패했습니다. 다시 시도해 주세요.");
  return data.session;
}