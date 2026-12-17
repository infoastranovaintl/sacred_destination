"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { HeartOff, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toggleSavedDestinationAction, toggleSavedPackageAction } from "@/server/actions/customer-actions";

export function RemoveSavedButton({ itemType, itemId }: { itemType: "destination" | "package"; itemId: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleClick() {
    setPending(true);
    setError(null);
    const result = itemType === "destination"
      ? await toggleSavedDestinationAction({ destinationId: itemId })
      : await toggleSavedPackageAction({ packageId: itemId });
    setPending(false);
    if (result.ok) router.refresh();
    else setError(result.error);
  }

  return (
    <div>
      <Button type="button" variant="ghost" size="sm" onClick={handleClick} disabled={pending}>
        {pending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <HeartOff className="size-4" aria-hidden="true" />}
        {pending ? "Removing…" : "Remove"}
      </Button>
      {error ? <p className="mt-1 text-xs text-danger" role="alert">{error}</p> : null}
    </div>
  );
}
