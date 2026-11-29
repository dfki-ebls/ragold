import { Import } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Badge } from "@/components/ui/badge";
import type { Origin } from "@/lib/schema";
import { isWebUrl } from "@/lib/utils";

/** Name of the system a record was produced by, linking to its source, nothing for records created in RAGold. */
export function OriginBadge({ origin }: { origin: Origin | undefined }) {
  const { t } = useTranslation();

  if (origin === undefined) {
    return null;
  }

  const { name, version, url } = origin;
  const system = version === undefined ? name : `${name} ${version}`;
  const badge = (
    <Badge variant="outline" title={t("common.origin", { system })}>
      <Import />
      {name}
    </Badge>
  );

  return url !== undefined && isWebUrl(url) ? (
    <a href={url} target="_blank" rel="noreferrer" className="inline-flex hover:opacity-80">
      {badge}
    </a>
  ) : (
    badge
  );
}
