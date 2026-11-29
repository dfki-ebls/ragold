import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import type { ViewerProps } from "@/components/viewers/types";

/** Preview of an image, whose passages are entered by hand. */
export default function ImageViewer({ file, name }: ViewerProps) {
  const { t } = useTranslation();
  const ref = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const url = URL.createObjectURL(file.blob);

    if (ref.current) {
      ref.current.src = url;
    }

    return () => URL.revokeObjectURL(url);
  }, [file.blob]);

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">{t("viewer.image")}</p>
      <img ref={ref} alt={name} className="mx-auto max-w-full" />
    </div>
  );
}
