import { CalendarDays, MapPin, Search, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/input";
import { DatePicker } from "@/components/ui/date-picker";
import { SelectField } from "@/components/ui/select-field";
import { CategoryIcon } from "@/components/ui/category-icon";
import { TRAVEL_CATEGORIES, TRAVELLER_COUNTS } from "@/lib/constants";

export type PlannerDestinationOption = { id: string; name: string; country: string };

export function TripPlanner({
  destinations,
  title = "Find your next journey",
  hint = "Search real destinations and travel dates",
  defaults,
}: {
  destinations: PlannerDestinationOption[];
  title?: string;
  hint?: string;
  defaults?: {
    destinationId?: string;
    category?: string;
    travellers?: string;
    date?: string;
    returnDate?: string;
  };
}) {
  const fieldLabelClass = "flex items-center gap-1.5 text-xs text-on-image-muted";
  const fieldClass =
    "on-image-field h-11 !border-white/25 !bg-white/10 !text-on-image placeholder:!text-on-image-muted backdrop-blur-md hover:!bg-white/15 sm:h-12";

  return (
    <div className="rounded-panel border border-white/20 bg-white/10 p-4 shadow-floating backdrop-blur-md sm:p-5">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-1 sm:mb-4">
        <div className="flex items-center gap-2">
          <span className="flex size-8 items-center justify-center rounded-pill bg-white/15 text-on-image">
            <CategoryIcon category="adventure" className="size-[18px]" />
          </span>
          <h2 className="text-base font-semibold text-on-image">{title}</h2>
        </div>
        <p className="text-xs text-on-image-muted">{hint}</p>
      </div>

      <form action="/destinations" method="get" className="grid grid-cols-2 gap-3 lg:grid-cols-[1.5fr_1fr_1fr_0.8fr_1fr_auto] lg:items-end">
        <div className="col-span-2 space-y-1.5 sm:col-span-1 lg:col-span-1">
          <Label htmlFor="planner-destination" className={fieldLabelClass}>
            <MapPin className="size-3.5" aria-hidden="true" /> Destination
          </Label>
          <SelectField
            id="planner-destination"
            name="destinationId"
            defaultValue={defaults?.destinationId ?? ""}
            ariaLabel="Destination"
            placeholder="Anywhere"
            placement="top"
            buttonClassName={fieldClass}
            options={[
              { value: "", label: "Anywhere" },
              ...destinations.map((destination) => ({
                value: destination.id,
                label: `${destination.name}, ${destination.country}`,
              })),
            ]}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="planner-date" className={fieldLabelClass}>
            <CalendarDays className="size-3.5" aria-hidden="true" /> Travel date
          </Label>
          <DatePicker id="planner-date" name="date" defaultValue={defaults?.date ?? ""} placeholder="Select date" placement="top" buttonClassName={fieldClass} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="planner-return" className={fieldLabelClass}>
            <CalendarDays className="size-3.5" aria-hidden="true" /> Return date
          </Label>
          <DatePicker id="planner-return" name="returnDate" defaultValue={defaults?.returnDate ?? ""} placeholder="Select date" placement="top" buttonClassName={fieldClass} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="planner-travellers" className={fieldLabelClass}>
            <Users className="size-3.5" aria-hidden="true" /> Travellers
          </Label>
          <SelectField
            id="planner-travellers"
            name="travellers"
            defaultValue={defaults?.travellers ?? "2"}
            ariaLabel="Number of travellers"
            placement="top"
            buttonClassName={fieldClass}
            options={TRAVELLER_COUNTS.map((count) => ({
              value: String(count),
              label: `${count} ${count === 1 ? "traveller" : "travellers"}`,
            }))}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="planner-category" className={fieldLabelClass}>
            <Search className="size-3.5" aria-hidden="true" /> Travel style
          </Label>
          <SelectField
            id="planner-category"
            name="category"
            defaultValue={defaults?.category ?? ""}
            ariaLabel="Travel category"
            placeholder="Any style"
            placement="top"
            buttonClassName={fieldClass}
            options={[{ value: "", label: "Any style" }, ...TRAVEL_CATEGORIES.map((category) => ({ value: category, label: category }))]}
          />
        </div>

        <Button type="submit" size="lg" className="col-span-2 h-11 w-full px-6 sm:col-span-2 sm:h-12 lg:col-span-1 lg:w-auto">
          <Search className="size-4" aria-hidden="true" />
          Search
        </Button>
      </form>
    </div>
  );
}
