"use client";

// A dropdown with a search box (a combobox), for lists too long to scroll through: host e-mails, property
// types. Same component and behaviour as the guest/host site's (user.website components/ui/searchable-select).
//
// It replaces "a search <input> placed inside a Radix <Select>", which cannot work reliably: the Select moves
// focus to the row under the mouse (typing stops), types ahead on letters, locks the page scroll while open
// and shows the chosen value only while its row is rendered (filter the list and the field goes blank).
// Here the field always shows the chosen label itself, the search text lives in this component (cleared every
// time it opens or closes), mouse movement only changes the highlighted row, and the popover flips above the
// field or shrinks to the space it has. Touch devices get a bottom sheet with the search pinned on top.
// cmdk supplies the combobox / listbox / option semantics and the arrow, Enter and Home/End keys; matching is
// "contains" on the label (and any keywords), the same as the old lists.
import * as React from "react";
import { Check, ChevronDown } from "lucide-react";
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

export type SearchableOption = string | { value: string; label?: string; keywords?: string[] };

type Item = { id: string; value: string; label: string; keywords: string[] };

// cmdk identifies a row by its `value`, so rows get an index-based id: two options may legitimately share a
// value or a label.
function toItems(options: SearchableOption[]): Item[] {
  return options.map((o, i) => {
    const value = typeof o === "string" ? o : o.value;
    const label = typeof o === "string" ? o : (o.label ?? o.value);
    return { id: `${i}:${value}`, value, label, keywords: [label, ...(typeof o === "string" ? [] : (o.keywords ?? []))] };
  });
}

const contains = (id: string, search: string, keywords?: string[]) => {
  const q = search.trim().toLowerCase();
  if (!q) return 1;
  return (keywords ?? [id]).some((k) => k.toLowerCase().includes(q)) ? 1 : 0;
};

/** True on touch-first devices (phones, tablets): they get the sheet, not a popover. */
function useCoarsePointer() {
  const [coarse, setCoarse] = React.useState(false);
  React.useEffect(() => {
    const mq = window.matchMedia("(pointer: coarse)");
    const update = () => setCoarse(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return coarse;
}

export type SearchableSelectProps = {
  value?: string | null;
  onValueChange: (value: string) => void;
  options: SearchableOption[];
  /** Shown in the field while nothing is chosen. */
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  /** Names for assistive tech: the field ("Host") and its search box ("Search host e-mail"). */
  triggerLabel?: string;
  searchLabel?: string;
  /** Heading of the sheet on phones; defaults to the field's name. */
  title?: string;
  disabled?: boolean;
  id?: string;
  /** Becomes data-testid on the field (for tests). */
  testId?: string;
  /** Show a value that is not one of the options as it is (free text saved earlier), instead of the placeholder. */
  showUnknownValue?: boolean;
  /** Classes for the field itself (width, height, background). */
  triggerClassName?: string;
};

export function SearchableSelect({
  value,
  onValueChange,
  options,
  placeholder = "Select",
  searchPlaceholder = "Search",
  emptyText = "No match found",
  triggerLabel,
  searchLabel,
  title,
  disabled,
  id,
  testId,
  showUnknownValue,
  triggerClassName,
}: SearchableSelectProps) {
  const items = React.useMemo(() => toItems(options), [options]);
  // With showUnknownValue, a value that is not in the list (free text saved earlier) still shows in the field.
  const chosen: Item | undefined = items.find((i) => i.value === value) ?? (showUnknownValue && value ? { id: "", value, label: value, keywords: [value] } : undefined);
  const coarse = useCoarsePointer();
  const [open, setOpen] = React.useState(false);
  const [search, setSearch] = React.useState("");
  const [active, setActive] = React.useState("");
  const listId = React.useId();

  // Opening or closing always starts clean: no old search text, the chosen row highlighted (and scrolled to).
  const show = (next: boolean) => {
    setOpen(next);
    setSearch("");
    setActive(chosen?.id ?? "");
  };
  const choose = (item: Item) => {
    onValueChange(item.value);
    show(false);
  };

  const panel = (sheet: boolean) => (
    <Command
      shouldFilter
      filter={contains}
      value={active}
      onValueChange={setActive}
      loop
      className={cn("rounded-none bg-white", "min-h-0 flex-1")}
    >
      <CommandInput
        aria-label={searchLabel ?? searchPlaceholder}
        placeholder={searchPlaceholder}
        value={search}
        onValueChange={setSearch}
        // 16px on every input: smaller text makes iOS zoom the page when the box takes focus
        className={sheet ? "h-12 text-base" : "h-10 text-sm"}
      />
      <CommandList id={listId} className={cn("min-h-0 flex-1 max-h-none overscroll-contain", !sheet && "max-h-[16rem]")}>
        <CommandEmpty>{emptyText}</CommandEmpty>
        {items.map((item) => {
          const isChosen = item.id === chosen?.id;
          return (
            <CommandItem
              key={item.id}
              value={item.id}
              keywords={item.keywords}
              onSelect={() => choose(item)}
              data-checked={isChosen ? "true" : undefined}
              className={cn(
                "gap-3 px-3 data-[selected=true]:bg-gray-100 data-[selected=true]:text-foreground",
                sheet ? "min-h-[48px] py-3 text-base" : "min-h-[36px] py-1.5 text-sm",
                isChosen && "font-semibold",
              )}
            >
              <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{item.label}</span>
              {isChosen ? <Check className="h-4 w-4 shrink-0 text-primaryGreen" aria-hidden="true" /> : null}
            </CommandItem>
          );
        })}
      </CommandList>
    </Command>
  );

  const fieldName = triggerLabel ?? placeholder;
  return (
    <>
      <Popover open={open && !coarse} onOpenChange={show}>
        <PopoverTrigger asChild>
          <button
            type="button"
            id={id}
            data-testid={testId}
            role="combobox"
            aria-haspopup="listbox"
            aria-expanded={open}
            aria-controls={open ? listId : undefined}
            aria-label={chosen ? `${fieldName}, ${chosen.label}` : fieldName}
            disabled={disabled}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                e.preventDefault();
                show(true);
              }
            }}
            className={cn(
              "flex h-10 w-full items-center justify-between gap-2 rounded-md border border-input bg-white px-3 text-left text-sm ring-offset-background transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
              triggerClassName,
            )}
          >
            <span className={cn("min-w-0 flex-1 truncate", !chosen && "text-muted-foreground")}>{chosen ? chosen.label : placeholder}</span>
            <ChevronDown className={cn("h-4 w-4 shrink-0 opacity-50 transition-transform duration-150 motion-reduce:transition-none", open && "rotate-180")} aria-hidden="true" />
          </button>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          sideOffset={4}
          collisionPadding={8}
          // the width of the field (at least 220px), never taller than the room the browser window leaves for it
          className="flex w-[max(var(--radix-popover-trigger-width),220px)] max-w-[calc(100vw-1rem)] max-h-[min(22rem,var(--radix-popover-content-available-height))] flex-col overflow-hidden p-0"
        >
          {panel(false)}
        </PopoverContent>
      </Popover>
      {coarse ? (
        <Sheet open={open} onOpenChange={show}>
          <SheetContent side="bottom" className="flex h-[85dvh] flex-col gap-0 rounded-t-2xl p-0">
            <SheetTitle className="border-b px-4 py-3 text-base">{title ?? fieldName}</SheetTitle>
            <SheetDescription className="sr-only">Type to search, then choose one.</SheetDescription>
            {panel(true)}
          </SheetContent>
        </Sheet>
      ) : null}
    </>
  );
}
