export const VIEWPORTS = Object.freeze(["mobile", "tablet", "desktop"] as const);
export type Viewport = (typeof VIEWPORTS)[number];

export const VIEWPORT_SIZES: Readonly<Record<Viewport, { readonly width: number; readonly height: number }>> =
  Object.freeze({
    mobile: Object.freeze({ width: 390, height: 844 }),
    tablet: Object.freeze({ width: 820, height: 1180 }),
    desktop: Object.freeze({ width: 1440, height: 900 }),
  });

export const BROWSERS = Object.freeze(["chromium", "firefox", "webkit"] as const);
export type Browser = (typeof BROWSERS)[number];

export const CHECKS = Object.freeze(["functional", "console", "network", "accessibility", "layout"] as const);
export type Check = (typeof CHECKS)[number];

export const LEVELS = Object.freeze(["low", "medium", "high"] as const);
export type Level = (typeof LEVELS)[number];

export type CoverageAuth =
  | { readonly method: "none" }
  | { readonly method: "test-account"; readonly accountRef: string };

export interface CoverageEntry {
  readonly id: string;
  readonly environment: string;
  readonly allowedHosts: readonly string[];
  readonly auth: CoverageAuth;
  readonly startRoute: string;
  readonly setup: readonly string[];
  readonly cleanup: readonly string[];
  readonly viewports: readonly Viewport[];
  readonly browsers: readonly Browser[];
  readonly checks: readonly Check[];
  readonly risk: Level;
  readonly traffic: Level;
  readonly businessPriority: Level;
  readonly owner: string;
  readonly reviewBy: string;
}

export interface Catalogue {
  readonly version: number;
  readonly entries: readonly CoverageEntry[];
}

export interface CatalogueError {
  readonly path: string;
  readonly code: string;
}

export type CatalogueResult =
  | { readonly kind: "valid"; readonly catalogue: Catalogue }
  | { readonly kind: "invalid"; readonly errors: CatalogueError[] };

type Errors = CatalogueError[];
type Parser<T> = (value: unknown, path: string, errors: Errors) => T;

const ID_PATTERN = /^[a-z0-9][a-z0-9-]*$/;
const HOST_PATTERN = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*$/;
const ACCOUNT_REF_PATTERN = /^[A-Z][A-Z0-9_]*$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const NO_AUTH: CoverageAuth = Object.freeze({ method: "none" });

export function parseCatalogue(input: unknown): CatalogueResult {
  if (!isObject(input)) {
    return { kind: "invalid", errors: [{ path: "", code: "not-object" }] };
  }
  const errors: Errors = [];
  const version = field(input, "version", "", errors, parseVersion, 0);
  const entries = field(input, "entries", "", errors, parseEntries, []);
  if (errors.length > 0) {
    return { kind: "invalid", errors };
  }
  return { kind: "valid", catalogue: Object.freeze({ version, entries }) };
}

export function isHostAllowed(entry: CoverageEntry, url: string): boolean {
  const parsed = toUrl(url);
  if (parsed === undefined) {
    return false;
  }
  return (
    parsed.protocol === "https:" &&
    parsed.username === "" &&
    parsed.password === "" &&
    entry.allowedHosts.includes(parsed.hostname)
  );
}

function toUrl(url: string): URL | undefined {
  try {
    return new URL(url);
  } catch {
    return undefined;
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isOneOf<T extends string>(allowed: readonly T[], value: unknown): value is T {
  return typeof value === "string" && (allowed as readonly string[]).includes(value);
}

function childPath(parent: string, key: string): string {
  return parent === "" ? key : `${parent}.${key}`;
}

// Reads one field: a missing field is reported and the fallback is used.
function field<T>(
  obj: Record<string, unknown>,
  key: string,
  path: string,
  errors: Errors,
  parse: Parser<T>,
  fallback: T,
): T {
  const at = childPath(path, key);
  if (!(key in obj)) {
    errors.push({ path: at, code: "missing-field" });
    return fallback;
  }
  return parse(obj[key], at, errors);
}

function parseVersion(value: unknown, path: string, errors: Errors): number {
  if (Number.isInteger(value) && (value as number) >= 1) {
    return value as number;
  }
  errors.push({ path, code: "invalid-version" });
  return 0;
}

function parseEntries(value: unknown, path: string, errors: Errors): readonly CoverageEntry[] {
  if (!Array.isArray(value)) {
    errors.push({ path, code: "invalid-list" });
    return [];
  }
  const ids = new Set<string>();
  const parsed = value.map((raw, index) => parseEntry(raw, `${path}[${index}]`, ids, errors));
  return Object.freeze(parsed.filter((entry): entry is CoverageEntry => entry !== undefined));
}

function parseEntry(
  raw: unknown,
  path: string,
  ids: Set<string>,
  errors: Errors,
): CoverageEntry | undefined {
  if (!isObject(raw)) {
    errors.push({ path, code: "not-object" });
    return undefined;
  }
  const before = errors.length;
  const entry: CoverageEntry = {
    id: field(raw, "id", path, errors, (v, p, e) => parseId(v, p, e, ids), ""),
    environment: field(raw, "environment", path, errors, parseText, ""),
    allowedHosts: field(raw, "allowedHosts", path, errors, parseHosts, []),
    auth: field(raw, "auth", path, errors, parseAuth, NO_AUTH),
    startRoute: field(raw, "startRoute", path, errors, parseRoute, ""),
    setup: field(raw, "setup", path, errors, parseTextList, []),
    cleanup: field(raw, "cleanup", path, errors, parseTextList, []),
    viewports: field(raw, "viewports", path, errors, (v, p, e) => parseChoices(VIEWPORTS, v, p, e), []),
    browsers: field(raw, "browsers", path, errors, (v, p, e) => parseChoices(BROWSERS, v, p, e), []),
    checks: field(raw, "checks", path, errors, (v, p, e) => parseChoices(CHECKS, v, p, e), []),
    risk: field(raw, "risk", path, errors, parseLevel, LEVELS[0]),
    traffic: field(raw, "traffic", path, errors, parseLevel, LEVELS[0]),
    businessPriority: field(raw, "businessPriority", path, errors, parseLevel, LEVELS[0]),
    owner: field(raw, "owner", path, errors, parseText, ""),
    reviewBy: field(raw, "reviewBy", path, errors, parseDate, ""),
  };
  return errors.length === before ? Object.freeze(entry) : undefined;
}

function parseId(value: unknown, path: string, errors: Errors, ids: Set<string>): string {
  if (typeof value !== "string" || value.length > 64 || !ID_PATTERN.test(value)) {
    errors.push({ path, code: "invalid-id" });
    return "";
  }
  if (ids.has(value)) {
    errors.push({ path, code: "duplicate-id" });
    return value;
  }
  ids.add(value);
  return value;
}

function parseText(value: unknown, path: string, errors: Errors): string {
  return parseNonBlank(value, path, errors, "blank-field");
}

function parseNonBlank(value: unknown, path: string, errors: Errors, code: string): string {
  if (typeof value === "string" && value.trim() !== "") {
    return value;
  }
  errors.push({ path, code });
  return "";
}

function parseHosts(value: unknown, path: string, errors: Errors): readonly string[] {
  if (!Array.isArray(value) || value.length === 0) {
    errors.push({ path, code: "invalid-host" });
    return [];
  }
  return Object.freeze(value.map((host, index) => parseHost(host, `${path}[${index}]`, errors)));
}

function parseHost(value: unknown, path: string, errors: Errors): string {
  if (typeof value === "string" && value.length <= 253 && HOST_PATTERN.test(value)) {
    return value;
  }
  errors.push({ path, code: "invalid-host" });
  return "";
}

function parseAuth(value: unknown, path: string, errors: Errors): CoverageAuth {
  if (!isObject(value)) {
    errors.push({ path, code: "invalid-auth" });
    return NO_AUTH;
  }
  if (value["method"] === "none") {
    return parseNoAuth(value, path, errors);
  }
  if (value["method"] === "test-account") {
    return parseTestAccount(value, path, errors);
  }
  errors.push({ path: childPath(path, "method"), code: "invalid-auth" });
  return NO_AUTH;
}

function parseNoAuth(value: Record<string, unknown>, path: string, errors: Errors): CoverageAuth {
  if ("accountRef" in value) {
    errors.push({ path: childPath(path, "accountRef"), code: "invalid-auth" });
  }
  return NO_AUTH;
}

function parseTestAccount(value: Record<string, unknown>, path: string, errors: Errors): CoverageAuth {
  const ref = value["accountRef"];
  if (typeof ref === "string" && ACCOUNT_REF_PATTERN.test(ref)) {
    return Object.freeze({ method: "test-account", accountRef: ref });
  }
  errors.push({ path: childPath(path, "accountRef"), code: "invalid-auth" });
  return Object.freeze({ method: "test-account", accountRef: "" });
}

function parseRoute(value: unknown, path: string, errors: Errors): string {
  if (typeof value === "string" && value.startsWith("/") && !value.startsWith("//")) {
    return value;
  }
  errors.push({ path, code: "invalid-route" });
  return "";
}

function parseTextList(value: unknown, path: string, errors: Errors): readonly string[] {
  if (!Array.isArray(value)) {
    errors.push({ path, code: "invalid-list" });
    return [];
  }
  return Object.freeze(
    value.map((item, index) => parseNonBlank(item, `${path}[${index}]`, errors, "invalid-list")),
  );
}

function parseChoices<T extends string>(
  allowed: readonly T[],
  value: unknown,
  path: string,
  errors: Errors,
): readonly T[] {
  if (!Array.isArray(value) || value.length === 0) {
    errors.push({ path, code: "invalid-list" });
    return [];
  }
  const chosen: T[] = [];
  value.forEach((item, index) => {
    const itemPath = `${path}[${index}]`;
    if (!isOneOf(allowed, item) || chosen.includes(item)) {
      errors.push({ path: itemPath, code: "invalid-list" });
    } else {
      chosen.push(item);
    }
  });
  return Object.freeze(chosen);
}

function parseLevel(value: unknown, path: string, errors: Errors): Level {
  if (isOneOf(LEVELS, value)) {
    return value;
  }
  errors.push({ path, code: "invalid-level" });
  return LEVELS[0];
}

function parseDate(value: unknown, path: string, errors: Errors): string {
  if (typeof value === "string" && DATE_PATTERN.test(value) && isCalendarDate(value)) {
    return value;
  }
  errors.push({ path, code: "invalid-date" });
  return "";
}

function isCalendarDate(text: string): boolean {
  const [year = 0, month = 0, day = 0] = text.split("-").map(Number);
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}
