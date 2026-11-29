import { type Location, locationSchema, type Passage } from "@/lib/schema";

export type LocationType = Location["type"];

export const LOCATION_TYPES = [
  "page",
  "line",
  "heading",
] as const satisfies readonly LocationType[];

/** Fields of a location as typed, which keep their values while the type changes. */
export interface LocationDraft {
  /** No location while null. */
  type: LocationType | null;
  from: string;
  to: string;
  text: string;
}

/** Draft of a location, of the given type if there is none yet. */
export function locationDraft(
  location: Location | undefined,
  type: LocationType | null = null,
): LocationDraft {
  const draft = { type: location?.type ?? type, from: "", to: "", text: "" };

  switch (location?.type) {
    case undefined:
      return draft;
    case "page":
    case "line":
      return { ...draft, from: String(location.from), to: String(location.to) };
    case "heading":
      return { ...draft, text: location.text };
  }
}

function draftValue({ type, from, to, text }: LocationDraft) {
  switch (type) {
    case null:
      return undefined;
    case "page":
    case "line":
      return from.trim() || to.trim()
        ? { type, from: Number(from), to: Number(to.trim() ? to : from) }
        : undefined;
    case "heading":
      return text.trim() ? { type, text } : undefined;
  }
}

/**
 * Validate a draft against the schema, undefined without type or with blank fields.
 * An empty end repeats the start, and the metadata of `previous` is kept if the type stays.
 *
 * @example parseLocation({ ...locationDraft(undefined, "page"), from: "4" }).data // { type: "page", from: 4, to: 4 }
 */
export function parseLocation(draft: LocationDraft, previous?: Location) {
  const value = draftValue(draft);
  const metadata = previous?.type === value?.type ? previous?.metadata : undefined;

  return locationSchema.optional().safeParse(value && metadata ? { ...value, metadata } : value);
}

/** Whether two locations point to the same place, ignoring their metadata. */
export function sameLocation(a: Location | undefined, b: Location | undefined): boolean {
  return JSON.stringify(locationDraft(a)) === JSON.stringify(locationDraft(b));
}

/** The passage with `location`, or without one if it is undefined. */
export function withLocation(passage: Passage, location: Location | undefined): Passage {
  const { location: _, ...rest } = passage;
  return location ? { ...rest, location } : rest;
}
