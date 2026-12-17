import { Badge } from "@/components/ui/badge";
import { BOOKING_STATUS_BADGE, BOOKING_STATUS_LABELS } from "@/lib/permissions";
import type { BookingStatus } from "@/types/booking";

export function BookingStatusBadge({ status }: { status: BookingStatus }) {
  return <Badge variant={BOOKING_STATUS_BADGE[status]}>{BOOKING_STATUS_LABELS[status]}</Badge>;
}
