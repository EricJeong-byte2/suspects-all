import { Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSound } from "@/lib/sound";

export function SoundToggle() {
  const [on, setOn] = useSound();
  const label = on ? "음성 끄기" : "음성 켜기";
  return <Button variant="ghost" size="icon" aria-label={label} title={label} aria-pressed={on} onClick={() => setOn(!on)} className="shrink-0 text-brass hover:bg-sidebar-accent hover:text-brass">
    {on ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
  </Button>;
}