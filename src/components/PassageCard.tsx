import { Check, FileText, Link, MapPin, ScanSearch, Trash2, TriangleAlert } from "lucide-react";
import type { TFunction } from "i18next";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { GradePicker } from "@/components/choices";
import { FieldError } from "@/components/FieldError";
import { IconButton } from "@/components/IconButton";
import { LocationEditor, useLocationDraft } from "@/components/LocationEditor";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useMatchQualities } from "@/components/viewers/quality";
import { type LocationDraft, locationDraft, withLocation } from "@/lib/location";
import type { MatchQuality } from "@/lib/match";
import type { Document, Location, Passage, PassageGrade } from "@/lib/schema";
import { useDocuments } from "@/lib/store";
import { cn } from "cn";

/** Translated location, such as `pages 4-5`. */
function locationLabel(location: Location | undefined, t: TFunction): string {
  switch (location?.type) {
    case undefined:
      return t("passages.noLocation");
    case "page":
    case "line": {
      const { type, from, to } = location;
      return from === to ? t(`viewer.${type}`, { from }) : t(`viewer.${type}s`, { from, to });
    }
    case "heading":
      return location.text;
  }
}

/** Icon of a document, a file or a reference without file. */
export function DocumentIcon({
  document,
  className,
}: {
  document: Pick<Document, "file"> | undefined;
  className?: string;
}) {
  const Icon = document && !document.file ? Link : FileText;
  return <Icon className={className} />;
}

const GRADE_STYLES: Record<PassageGrade, string> = {
  needed: "border-l-grade-needed",
  helpful: "border-l-grade-helpful",
  irrelevant: "border-l-grade-irrelevant",
  misleading: "border-l-grade-misleading",
};

const QUALITY_BADGES = {
  exact: { variant: "outline", Icon: Check },
  fuzzy: { variant: "secondary", Icon: TriangleAlert },
  none: { variant: "destructive", Icon: TriangleAlert },
  incomplete: { variant: "secondary", Icon: TriangleAlert },
} as const satisfies Record<MatchQuality, unknown>;

/** How well the passage was found in the file of its document. */
function QualityBadge({ quality }: { quality: MatchQuality }) {
  const { t } = useTranslation();
  const { variant, Icon } = QUALITY_BADGES[quality];

  return (
    <Badge variant={variant} title={t(`matchQualities.${quality}.description`)}>
      <Icon />
      {t(`matchQualities.${quality}.label`)}
    </Badge>
  );
}

interface PassageCardProps {
  passage: Passage;
  document: Document | undefined;
  /** How well the passage was found in the file of its document, undefined if that is unknown. */
  quality?: MatchQuality;
  error?: string;
  /** Editing actions, the card is read-only without them. */
  onChange?: (passage: Passage) => void;
  onShow?: () => void;
  onRemove?: () => void;
}

function PassageCard({
  passage,
  document: doc,
  quality,
  error,
  onChange,
  onShow,
  onRemove,
}: PassageCardProps) {
  const { t } = useTranslation();
  const id = useId();
  const location = useLocationDraft<LocationDraft | null>(null);

  const saveLocation = () => {
    const checked = location.check(passage.location);

    if (checked?.ok) {
      onChange?.(withLocation(passage, checked.location));
      location.reset(null);
    }
  };

  return (
    <div className={cn("space-y-2 rounded-xl border border-l-4 p-3", GRADE_STYLES[passage.grade])}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <div className="flex min-w-48 flex-1 flex-wrap items-center gap-2 text-sm">
          <DocumentIcon document={doc} className="size-4 shrink-0 text-muted-foreground" />
          <span className={cn("min-w-0 truncate font-medium", !doc && "text-destructive")}>
            {doc?.name ?? t("passages.deletedDocument")}
          </span>
          <span className="min-w-0 truncate text-xs text-muted-foreground">
            {locationLabel(passage.location, t)}
          </span>
          {quality && <QualityBadge quality={quality} />}
        </div>
        {onChange ? (
          <GradePicker
            value={passage.grade}
            onChange={(grade) => onChange({ ...passage, grade })}
          />
        ) : (
          <Badge variant="outline">{t(`passageGrades.${passage.grade}.label`)}</Badge>
        )}
        {onChange && (
          <div className="flex gap-1">
            <IconButton
              label={t("location.edit")}
              onClick={() =>
                location.reset(location.draft ? null : locationDraft(passage.location))
              }
            >
              <MapPin />
            </IconButton>
            {onShow && doc && (
              <IconButton label={t("passages.showInDocument")} onClick={onShow}>
                <ScanSearch />
              </IconButton>
            )}
            {onRemove && (
              <IconButton label={t("common.remove")} onClick={onRemove}>
                <Trash2 />
              </IconButton>
            )}
          </div>
        )}
      </div>
      {location.draft && (
        <div className="flex flex-wrap items-start gap-2">
          <LocationEditor
            id={id}
            draft={location.draft}
            onChange={location.setDraft}
            error={location.error}
            onSubmit={saveLocation}
          />
          <Button type="button" size="sm" onClick={saveLocation}>
            {t("common.apply")}
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => location.reset(null)}>
            {t("common.cancel")}
          </Button>
        </div>
      )}
      <blockquote className="line-clamp-4 border-l-2 pl-3 text-sm wrap-break-word whitespace-pre-wrap text-muted-foreground">
        {passage.text}
      </blockquote>
      <FieldError message={error} />
    </div>
  );
}

/** Keys of passages by their content, numbered among equal ones, which stay with a passage when others are removed. */
function passageKeys(passages: readonly Passage[]): string[] {
  const counts = new Map<string, number>();

  return passages.map(({ documentId, text, location }) => {
    const key = JSON.stringify([documentId, text, location]);
    const count = counts.get(key) ?? 0;
    counts.set(key, count + 1);

    return `${key}#${count}`;
  });
}

interface PassageListProps {
  passages: readonly Passage[];
  /** Indices of the passages to show, all by default. */
  shown?: readonly number[];
  /** Editing actions, the cards are read-only without them. */
  onChange?: (passages: Passage[]) => void;
  onShow?: (passage: Passage) => void;
  errorOf?: (index: number) => string | undefined;
}

/** Cards of passages, whose changes apply to the full list. */
export function PassageList({ passages, shown, onChange, onShow, errorOf }: PassageListProps) {
  const { t } = useTranslation();
  const documents = useDocuments();
  const keys = passageKeys(passages);
  const indices = shown ?? passages.map((_, i) => i);
  const qualities = useMatchQualities(
    indices.map((i) => passages[i]),
    documents,
  );

  if (indices.length === 0) {
    return <p className="text-sm text-muted-foreground/70 italic">{t("passages.empty")}</p>;
  }

  return (
    <div className="space-y-2">
      {indices.map((i, j) => (
        <PassageCard
          key={keys[i]}
          passage={passages[i]}
          document={documents[passages[i].documentId]}
          quality={qualities[j]}
          error={errorOf?.(i)}
          onChange={onChange && ((passage) => onChange(passages.with(i, passage)))}
          onShow={onShow && (() => onShow(passages[i]))}
          onRemove={onChange && (() => onChange(passages.filter((_, j) => j !== i)))}
        />
      ))}
    </div>
  );
}
