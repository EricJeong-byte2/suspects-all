import { Languages } from "lucide-react";
import { useLang } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { stopVoice } from "@/lib/sound";
import { Button } from "@/components/ui/button";

export function LanguageToggle() {
  const { lang, setLang } = useLang();
  return (
    <div role="group" aria-label="Language / 언어" className="flex shrink-0 items-center gap-1 border border-brass/50 px-1.5 py-0.5 font-type text-xs text-brass">
      <Languages className="h-3.5 w-3.5" aria-hidden />
      {(["ko", "en"] as const).map((l) => (
        <Button variant="ghost" key={l} type="button" aria-pressed={lang === l} onClick={() => { stopVoice(); setLang(l); }}
          className={cn("h-auto rounded-none px-1.5 py-0.5 text-xs transition-colors", lang === l ? "bg-brass text-background" : "hover:text-foreground")}>
          {l === "ko" ? "한국어" : "EN"}
        </Button>
      ))}
    </div>
  );
}
