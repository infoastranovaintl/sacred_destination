"use client";

import { useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Heart, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toggleSavedDestinationAction, toggleSavedPackageAction } from "@/server/actions/customer-actions";
import { cn } from "@/lib/utils";

export function SaveButton({
  itemType,
  itemId,
  initiallySaved,
  isAuthenticated,
  variant = "outline",
  className,
}: {
  itemType: "destination" | "package";
  itemId: string;
  initiallySaved: boolean;
  isAuthenticated: boolean;
  variant?: "outline" | "ghost" | "soft";
  className?: string;
}) {
  const [saved, setSaved] = useState(initiallySaved);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const pathname = usePathname();

  function handleClick() {
    setError(null);
    if (!isAuthenticated) {
      router.push(`/login?next=${encodeURIComponent(pathname)}`);
      return;
    }
    startTransition(async () => {
      const result = itemType === "destination"
        ? await toggleSavedDestinationAction({ destinationId: itemId })
        : await toggleSavedPackageAction({ packageId: itemId });
      if (result.ok) {
        setSaved(Boolean(result.data?.saved));
      } else {
        if (result.code === "UNAUTHENTICATED") {
          router.push(`/login?next=${encodeURIComponent(pathname)}`);
        } else {
          setError(result.error);
        }
      }
    });
  }

  return (
    <div className={cn("inline-flex flex-col items-start gap-1", className)}>
      <Button type="button" variant={saved ? "soft" : variant} size="md" onClick={handleClick} disabled={pending} aria-pressed={saved}>
        {pending ? (
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        ) : (
          <Heart className={cn("size-4", saved && "fill-current")} aria-hidden="true" />
        )}
        {saved ? "Saved" : "Save for later"}
      </Button>
      {error ? <span className="text-xs font-medium text-danger">{error}</span> : null}
    </div>
  );
}
