import { useEffect, type ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/auth";

export function Polaroid({
  src,
  name,
  rotate = 0,
  className,
  imgClassName,
  children,
}: {
  src: string;
  name: string;
  rotate?: number | undefined;
  className?: string | undefined;
  imgClassName?: string | undefined;
  children?: ReactNode;
}) {
  return (
    <div className={cn("polaroid relative", className)} style={{ transform: `rotate(${rotate}deg)` }}>
      <div className="aspect-square overflow-hidden bg-walnut-dark">
        <img
          src={src}
          alt={name}
          width={816}
          height={816}
          loading="lazy"
          className={cn("h-full w-full scale-[1.18] object-cover object-[50%_40%] transition", imgClassName)}
        />
      </div>
      <div className="absolute inset-x-0 bottom-1 text-center font-hand text-2xl leading-8 text-ink">{name}</div>
      {children}
    </div>
  );
}

export function Stamp({ tone, children, className }: { tone: "red" | "orange" | "blue"; children: ReactNode; className?: string }) {
  const color = tone === "red" ? "text-stamp-red" : tone === "orange" ? "text-stamp-orange" : "text-stamp-blue";
  return <span className={cn("stamp text-lg", color, className)}>{children}</span>;
}

export function DeskShell({ children }: { children: ReactNode }) {
  return <div className="desk min-h-screen text-foreground">{children}</div>;
}

export function RequireAuth({ children, needProfile = true }: { children: ReactNode; needProfile?: boolean }) {
  const { session, loading, profile, profileLoading } = useAuth();
  const nav = useNavigate();
  useEffect(() => {
    if (!loading && !session) nav({ to: "/auth" });
  }, [loading, session, nav]);
  if (loading || !session || (needProfile && profileLoading)) {
    return (
      <DeskShell>
        <div className="flex min-h-screen items-center justify-center font-type text-brass">수사 기록을 불러오는 중…</div>
      </DeskShell>
    );
  }
  if (needProfile && !profile) return null;
  return <>{children}</>;
}
