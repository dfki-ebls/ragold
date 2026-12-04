import { useVirtualizer } from "@tanstack/react-virtual";
import { Search } from "lucide-react";
import { type ReactNode, useDeferredValue, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

interface ItemsProps<T> {
  /** Records with their ids. */
  items: readonly (readonly [id: string, record: T])[];
  /** Height of an item in pixels until it is measured. */
  estimateSize: number;
  children: (id: string, record: T) => ReactNode;
}

/** Scroll area that renders only the items in view, which may differ in height. */
function VirtualList<T>({ items, estimateSize, children }: ItemsProps<T>) {
  // The virtualizer changes in place, which memoization would miss.
  "use no memo";
  const ref = useRef<HTMLDivElement>(null);
  // oxlint-disable-next-line react/incompatible-library -- Opted out of memoization above.
  const virtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => ref.current,
    estimateSize: () => estimateSize,
    getItemKey: (index) => items[index][0],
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
            {children(...items[index])}
          </div>
        ))}
      </div>
    </div>
  );
}

interface LibraryProps<T> extends Omit<ItemsProps<T>, "items"> {
  title: string;
  /** Records by id, listed with the last edited first. */
  records: Readonly<Record<string, T>>;
  /** Texts of a record that the search looks at. */
  searchTexts: (record: T) => readonly (string | undefined)[];
  /** Shown while there are no records at all. */
  empty: ReactNode;
}

/** Card with a searchable, virtualized list of records. */
export function Library<T extends { updatedAt: string }>({
  title,
  records,
  searchTexts,
  estimateSize,
  empty,
  children,
}: LibraryProps<T>) {
  const { t } = useTranslation();
  const [query, setQuery] = useState("");
  const search = useDeferredValue(query.trim().toLocaleLowerCase());
  const items = Object.entries(records).toSorted(
    ([, a], [, b]) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt),
  );
  // Lowercased once per items, the line breaks keep a search from spanning two texts.
  const texts = items.map(([, record]) => searchTexts(record).join("\n").toLocaleLowerCase());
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
              className="w-36 pl-9 sm:w-64"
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
          <VirtualList items={shown} estimateSize={estimateSize}>
            {children}
          </VirtualList>
        )}
      </CardContent>
    </Card>
  );
}
