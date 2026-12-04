import { useTranslation } from "react-i18next";
import Markdown, { type Components } from "react-markdown";
import { Card, CardContent } from "@/components/ui/card";
import faqDe from "@/content/de/faq.md?raw";
import faqEn from "@/content/en/faq.md?raw";

const contactInfo = import.meta.env.VITE_CONTACT_INFO;

const faqContent: Record<string, string> = {
  en: faqEn,
  de: faqDe,
};

/** Links open in a new tab, so that leaving the page does not lose unsaved changes. */
const components: Components = {
  a: ({ href, children }) => (
    <a href={href} target="_blank" rel="noreferrer">
      {children}
    </a>
  ),
};

export default function FaqPage() {
  const { t, i18n } = useTranslation();
  const content = faqContent[i18n.language] ?? faqContent.en;

  return (
    <Card>
      <CardContent className="pt-6 prose dark:prose-invert max-w-none">
        <Markdown components={components}>{content}</Markdown>
        {contactInfo && <p>{t("faq.contact", { contact: contactInfo })}</p>}
      </CardContent>
    </Card>
  );
}
