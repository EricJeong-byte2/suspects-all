import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { DeskShell } from "@/components/noir";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "형사 신분 확인 — 누구든 범인이 될 수 있다" },
      { name: "description", content: "이메일로 로그인하고 수사를 시작하세요." },
      { property: "og:title", content: "형사 신분 확인 — 누구든 범인이 될 수 있다" },
      { property: "og:description", content: "이메일로 로그인하고 수사를 시작하세요." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const { session } = useAuth();
  const nav = useNavigate();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    if (session) nav({ to: "/" });
  }, [session, nav]);

  const submit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email)) { toast.error("올바른 이메일을 입력하세요."); return; }
    if (pw.length < 6) { toast.error("비밀번호는 6자 이상이어야 합니다."); return; }
    setBusy(true);
    try {
      if (mode === "up") {
        if (pw !== pw2) throw new Error("비밀번호 확인이 일치하지 않습니다.");
        const { data, error } = await supabase.auth.signUp({
          email,
          password: pw,
          options: { emailRedirectTo: window.location.origin },
        });
        if (error) throw error;
        if (data.user && data.user.identities?.length === 0) throw new Error("이미 가입된 이메일입니다.");
        setSent(true);
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password: pw });
        if (error) throw new Error("이메일 또는 비밀번호가 올바르지 않습니다.");
      }
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <DeskShell>
      <div className="flex min-h-screen items-center justify-center p-4">
        <div className="paper clip w-full max-w-md -rotate-1 p-8">
          <p className="font-type text-xs tracking-widest text-muted-foreground">CONFIDENTIAL · 수사과</p>
          <h1 className="mt-2 font-type text-3xl text-ink">누구든 범인이<br />될 수 있다</h1>
          <p className="mt-2 font-hand text-2xl text-redpen">형사 신분을 확인합니다.</p>
          {sent ? (
            <div className="mt-6 space-y-3 font-type text-sm">
              <p>확인 메일을 보냈습니다. 메일의 링크를 누르면 수사본부로 들어올 수 있습니다.</p>
              <Button variant="outline" onClick={() => { setSent(false); setMode("in"); }}>로그인으로</Button>
            </div>
          ) : (
            <form onSubmit={submit} className="mt-6 space-y-4">
              <div className="space-y-1">
                <Label htmlFor="email" className="font-type">이메일</Label>
                <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="bg-paper" />
              </div>
              <div className="space-y-1">
                <Label htmlFor="pw" className="font-type">비밀번호</Label>
                <Input id="pw" type="password" value={pw} onChange={(e) => setPw(e.target.value)} className="bg-paper" />
              </div>
              {mode === "up" && (
                <div className="space-y-1">
                  <Label htmlFor="pw2" className="font-type">비밀번호 확인</Label>
                  <Input id="pw2" type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} className="bg-paper" />
                </div>
              )}
              <Button type="submit" disabled={busy} className="w-full font-type">
                {mode === "in" ? "수사본부 입장" : "형사 등록"}
              </Button>
              <button
                type="button"
                className="w-full text-center font-hand text-xl text-ink underline"
                onClick={() => setMode(mode === "in" ? "up" : "in")}
              >
                {mode === "in" ? "처음이신가요? 형사 등록하기" : "이미 등록했나요? 로그인"}
              </button>
            </form>
          )}
        </div>
      </div>
    </DeskShell>
  );
}
