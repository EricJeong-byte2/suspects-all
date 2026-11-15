import { tr, useLang as useLocale, localize } from "@/lib/i18n";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { DeskShell } from "@/components/noir";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { UserRound, LoaderCircle } from "lucide-react";
import { signInGuest } from "@/lib/guest";
import { LanguageToggle } from "@/components/LanguageToggle";
import { useLang } from "@/lib/i18n";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "형사 신분 확인 — 누구든 범인이 될 수 있다" },
      { name: "description", content: "이메일로 로그인하거나 게스트로 한국형 추리 수사를 시작하세요." },
      { property: "og:title", content: "형사 신분 확인 — 누구든 범인이 될 수 있다" },
      { property: "og:description", content: "이메일로 로그인하거나 게스트로 한국형 추리 수사를 시작하세요." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const { lang: locale, tr } = useLocale();
  const { session } = useAuth();
  const { t } = useLang();
  const nav = useNavigate();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [guestBusy, setGuestBusy] = useState(false);

  const enterGuest = async () => {
    if (busy || guestBusy) return;
    setGuestBusy(true);
    try {
      await signInGuest();
      await nav({ to: "/" });
    } catch {
      toast.error(tr("게스트로 입장하지 못했습니다. 잠시 후 다시 시도해 주세요."));
    } finally {
      setGuestBusy(false);
    }
  };

  useEffect(() => {
    if (session) nav({ to: "/" });
  }, [session, nav]);

  const submit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email)) { toast.error(tr("올바른 이메일을 입력하세요.")); return; }
    if (pw.length < 6) { toast.error(tr("비밀번호는 6자 이상이어야 합니다.")); return; }
    setBusy(true);
    try {
      if (mode === "up") {
        if (pw !== pw2) throw new Error(tr("비밀번호 확인이 일치하지 않습니다."));
        const { data, error } = await supabase.auth.signUp({
          email,
          password: pw,
          options: { emailRedirectTo: window.location.origin },
        });
        if (error) throw error;
        if (data.user && data.user.identities?.length === 0) throw new Error(tr("이미 가입된 이메일입니다."));
        setSent(true);
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password: pw });
        if (error) throw new Error(tr("이메일 또는 비밀번호가 올바르지 않습니다."));
      }
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <DeskShell>
      <div className="relative flex min-h-screen items-center justify-center p-4">
        <div className="absolute right-4 top-4">
          <LanguageToggle />
        </div>
        <div className="paper clip w-full max-w-md -rotate-1 p-8">
          <p className="font-type text-xs tracking-widest text-muted-foreground">{t("authTag")}</p>
          <h1 className="mt-2 font-type text-3xl text-ink">{t("title")}</h1>
          <p className="mt-2 font-hand text-2xl text-redpen">{t("authVerify")}</p>
          {sent ? (
            <div className="mt-6 space-y-3 font-type text-sm">
              <p>{t("mailSent")}</p>
              <Button variant="outline" onClick={() => { setSent(false); setMode("in"); }}>{t("backToLogin")}</Button>
            </div>
          ) : (
            <form onSubmit={submit} className="mt-6 space-y-4">
              <div className="space-y-1">
                <Label htmlFor="email" className="font-type">{t("email")}</Label>
                <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="bg-paper" />
              </div>
              <div className="space-y-1">
                <Label htmlFor="pw" className="font-type">{t("password")}</Label>
                <Input id="pw" type="password" value={pw} onChange={(e) => setPw(e.target.value)} className="bg-paper" />
              </div>
              {mode === "up" && (
                <div className="space-y-1">
                  <Label htmlFor="pw2" className="font-type">{t("passwordConfirm")}</Label>
                  <Input id="pw2" type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} className="bg-paper" />
                </div>
              )}
              <Button type="submit" disabled={busy || guestBusy} className="w-full font-type">
                {mode === "in" ? t("enterHQ") : t("register")}
              </Button>
              <button
                type="button"
                className="w-full text-center font-hand text-xl text-ink underline"
                onClick={() => setMode(mode === "in" ? "up" : "in")}
              >
                {mode === "in" ? t("firstTime") : t("alreadyRegistered")}
              </button>
            </form>
          )}
          <div className="mt-5 border-t border-border pt-5">
            <Button type="button" variant="secondary" disabled={busy || guestBusy} onClick={enterGuest} className="w-full font-type">
              {guestBusy ? <LoaderCircle className="mr-2 h-4 w-4 animate-spin" /> : <UserRound className="mr-2 h-4 w-4" />}
              {guestBusy ? t("guestEntering") : t("guest")}
            </Button>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{t("guestNote")}</p>
          </div>
        </div>
      </div>
    </DeskShell>
  );
}
