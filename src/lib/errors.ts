import type { TFunction } from "i18next";
import { z } from "zod";
import { isIssueCode } from "@/lib/schema";

type ErrorCode =
  | "archiveTooLarge"
  | "archiveUnreadable"
  | "dataMissing"
  | "versionUnsupported"
  | "fileMissing"
  | "fileMismatch"
  | "fileTooLarge"
  | "documentInvalid";

/** Expected failure, translated by `describeError` from `errors.<code>` with its params. */
export class AppError extends Error {
  constructor(
    readonly code: ErrorCode,
    readonly params: Record<string, string | number> = {},
  ) {
    super(`${code} ${JSON.stringify(params)}`);
    this.name = "AppError";
  }
}

export function issueText(issue: z.core.$ZodIssue, t: TFunction): string {
  return issue.code === "custom" && isIssueCode(issue.message)
    ? t(`issues.${issue.message}`)
    : t("issues.invalid", { detail: issue.message });
}

/** Text of an issue of a form field, where an empty value is missing and a format failure is malformed. */
function fieldIssueText(issue: z.core.$ZodIssue, t: TFunction): string {
  if (issue.code === "custom") {
    return issueText(issue, t);
  }

  if (issue.input === "" || issue.input === null || issue.input === undefined) {
    return t("form.required");
  }

  return issue.code === "invalid_format" ? t("form.invalidFormat") : issueText(issue, t);
}

/** Text of an issue of a form field with its path, such as `["passages", 0, "text"]`. */
export interface FieldIssue {
  path: readonly PropertyKey[];
  text: string;
}

/** Texts of the issues of form fields with their paths. */
export function fieldErrors(issues: readonly z.core.$ZodIssue[], t: TFunction): FieldIssue[] {
  return issues.map((issue) => ({ path: issue.path, text: fieldIssueText(issue, t) }));
}

/** Text of the first issue at `path` or within it. */
export function fieldError(
  errors: readonly FieldIssue[],
  ...path: PropertyKey[]
): string | undefined {
  return errors.find((error) => path.every((key, i) => error.path[i] === key))?.text;
}

/** Path and text of an issue, the path names the record and field. */
export function issueLine(issue: z.core.$ZodIssue, t: TFunction): string {
  return `${z.core.toDotPath(issue.path) || "/"}: ${issueText(issue, t)}`;
}

/** Message of an unknown thrown value. */
export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** Translated message of an error, schema issues are listed with their paths, which name the records. */
export function describeError(error: unknown, t: TFunction): string {
  if (error instanceof AppError) {
    return t(`errors.${error.code}`, error.params);
  }

  if (error instanceof z.ZodError) {
    return error.issues.map((issue) => issueLine(issue, t)).join("\n");
  }

  return errorMessage(error);
}
