import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({ getSession: vi.fn(), signInAnonymously: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth } }));
import { signInGuest } from "@/lib/guest";

describe("guest access", () => {
  beforeEach(() => vi.resetAllMocks());

  it("creates a guest session without email or password", async () => {
    const session = { user: { id: "guest", is_anonymous: true } };
    auth.getSession.mockResolvedValue({ data: { session: null }, error: null });
    auth.signInAnonymously.mockResolvedValue({ data: { session }, error: null });
    expect(await signInGuest()).toEqual(session);
    expect(auth.signInAnonymously).toHaveBeenCalledWith();
  });

  it("keeps an existing player's session instead of replacing their records", async () => {
    const session = { user: { id: "existing" } };
    auth.getSession.mockResolvedValue({ data: { session }, error: null });
    expect(await signInGuest()).toEqual(session);
    expect(auth.signInAnonymously).not.toHaveBeenCalled();
  });

  it("does not enter the game when guest creation is denied", async () => {
    auth.getSession.mockResolvedValue({ data: { session: null }, error: null });
    auth.signInAnonymously.mockResolvedValue({ data: { session: null }, error: new Error("denied") });
    await expect(signInGuest()).rejects.toThrow("denied");
  });
});