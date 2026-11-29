import { useVirtualizer } from "@tanstack/react-virtual";
import { Search } from "lucide-react";
import { type ReactNode, useDeferredValue, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

interface ItemsProps<T> {
  items: readonly T[];
  getKey: (item: T) => string;
  /** Height of an item in pixels until it is measured. */
  estimateSize: number;
  children: (item: T) => ReactNode;
}

/** Scroll area that renders only the items in view, which may differ in height. */
function VirtualList<T>({ items, getKey, estimateSize, children }: ItemsProps<T>) {
  // The virtualizer changes in place, which memoization would miss.
  "use no memo";
  const ref = useRef<HTMLDivElement>(null);
  // oxlint-disable-next-line react/incompatible-library -- Opted out of memoization above.
  const virtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => ref.current,
    estimateSize: () => estimateSize,
    getItemKey: (index) => getKey(items[index]),
    // Items in a hidden tab keep their size rather than collapsing the list to nothing.
    measureElement: (element) => element.getBoundingClientRect().height || estimateSize,
    gap: 12,
    overscan: 4,
  });

  return (
    <div ref={ref} className="max-h-[75vh] overflow-y-auto">
      <div className="relative" style={{ height: virtualizer.getTotalSize() }}>
        {virtualizer.getVirtualItems().map(({ key, index, start }) => (
          <div
            key={key}
            ref={virtualizer.measureElement}
            data-index={index}
            className="absolute inset-x-0 top-0"
            style={{ transform: `translateY(${start}px)` }}
          >
            {children(items[index])}
          </div>
        ))}
      </div>
    </div>
  );
}

interface LibraryProps<T> extends ItemsProps<T> {
  title: string;
  /** Texts of an item that the search looks at. */
  searchTexts: (item: T) => readonly (string | undefined)[];
  /** Shown while there are no items at all. */
  empty: ReactNode;
}

/** Card with a searchable, virtualized list of records. */
export function Library<T>({ title, searchTexts, empty, items, ...list }: LibraryProps<T>) {
  const { t } = useTranslation();
  const [query, setQuery] = useState("");
  const search = useDeferredValue(query.trim().toLocaleLowerCase());
  // Lowercased once per items, the line breaks keep a search from spanning two texts.
  const texts = items.map((item) => searchTexts(item).join("\n").toLocaleLowerCase());
  const shown = search ? items.filter((_, i) => texts[i].includes(search)) : items;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {items.length > 0 && (
          <CardAction className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("common.search")}
              aria-label={t("common.search")}
              className="w-44 pl-9 sm:w-64"
            />
          </CardAction>
        )}
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          empty
        ) : shown.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">{t("common.noMatches")}</p>
        ) : (
          <VirtualList items={shown} {...list} />
        )}
      </CardContent>
    </Card>
  );
}
