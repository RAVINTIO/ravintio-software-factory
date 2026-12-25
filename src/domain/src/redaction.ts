export type Redacted<T> = { readonly value: T; readonly redactions: number };

const REDACTED_MARKER = "[REDACTED]";
const JWT_MARKER = "[REDACTED:jwt]";
const EMAIL_MARKER = "[REDACTED:email]";
const KEY_MARKER = "[REDACTED:key]";
const BEARER_REPLACEMENT = "Bearer [REDACTED]";

// Header names whose whole value is a credential. Compared lower-cased.
const SECRET_HEADER_NAMES: ReadonlySet<string> = new Set([
  "authorization",
  "proxy-authorization",
  "cookie",
  "set-cookie",
  "x-api-key",
  "x-auth-token",
  "x-csrf-token",
]);

// A query parameter is secret when its lower-cased, decoded name contains one of these words.
const SECRET_QUERY_NAME_PATTERN = /token|key|secret|password|session|auth|code|signature/;

const URL_PATTERN = /https?:\/\/[^\s"'<>]+/gi;
const JWT_PATTERN = /eyJ[A-Za-z0-9_-]*\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g;
// The lookahead skips a value that is already redacted, so a second pass does not count it again.
const BEARER_PATTERN = /\bBearer\s+(?!\[REDACTED\])[A-Za-z0-9._~+/-]+=*/gi;
// Known provider key formats: GitHub tokens, Anthropic and OpenAI keys, AWS access key ids, and Slack tokens.
const KEY_PATTERN =
  /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{22,}|sk-(?:ant-)?[A-Za-z0-9_-]{20,}|AKIA[0-9A-Z]{16}|xox[abprs]-[A-Za-z0-9-]{10,})/g;
const EMAIL_PATTERN = /(?<![A-Za-z0-9._%+-])[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;

// A route with a query, at the start of the text, after white space, or after a double quote. Captures the query.
const ROUTE_QUERY_PATTERN = /(?<=^|[\s"])\/[^\s"'<>?#]*(\?[^\s"'<>#]*)/g;

const HTTP_PROTOCOLS: ReadonlySet<string> = new Set(["http:", "https:"]);

// Replaces every match of pattern with a fixed replacement and returns the count.
function replaceAndCount(
  input: string,
  pattern: RegExp,
  replacement: string,
): Redacted<string> {
  let redactions = 0;
  const value = input.replace(pattern, () => {
    redactions += 1;
    return replacement;
  });
  return { value, redactions };
}

// Decodes a percent-encoded fragment, returning it unchanged when it is malformed.
function safeDecode(part: string): string {
  try {
    return decodeURIComponent(part);
  } catch {
    return part;
  }
}

// Plain-text secret rules: JWT, then provider key, then bearer value, then email. Never applies the URL rule,
// so redactUrl can fall back here without recursing into itself.
function redactSecretTokens(input: string): Redacted<string> {
  const jwts = replaceAndCount(input, JWT_PATTERN, JWT_MARKER);
  const keys = replaceAndCount(jwts.value, KEY_PATTERN, KEY_MARKER);
  const bearers = replaceAndCount(keys.value, BEARER_PATTERN, BEARER_REPLACEMENT);
  const emails = replaceAndCount(bearers.value, EMAIL_PATTERN, EMAIL_MARKER);
  return {
    value: emails.value,
    redactions: jwts.redactions + keys.redactions + bearers.redactions + emails.redactions,
  };
}

function isHttpUrl(url: URL): boolean {
  return HTTP_PROTOCOLS.has(url.protocol);
}

function hasUserInfo(url: URL): boolean {
  return url.username !== "" || url.password !== "";
}

// Splits "a=1&b=2" into its raw pairs. An empty query yields no pairs.
function splitQueryPairs(search: string): string[] {
  return search === "" ? [] : search.slice(1).split("&");
}

function isSecretQueryName(rawName: string): boolean {
  return SECRET_QUERY_NAME_PATTERN.test(safeDecode(rawName).toLowerCase());
}

// Returns the pair with its value replaced when its name is secret, otherwise the pair as given.
function redactQueryPair(pair: string): { pair: string; redacted: boolean } {
  const eq = pair.indexOf("=");
  const rawName = eq === -1 ? pair : pair.slice(0, eq);
  if (!isSecretQueryName(rawName)) {
    return { pair, redacted: false };
  }
  return { pair: `${rawName}=${REDACTED_MARKER}`, redacted: true };
}

// Rebuilds the URL from its parts: no userinfo, redacted query values, and the hash kept.
function rebuildUrl(url: URL, pairs: readonly string[], hash: string): string {
  const search = pairs.length === 0 ? "" : `?${pairs.join("&")}`;
  return `${url.protocol}//${url.host}${url.pathname}${search}${hash}`;
}

// URL rule. Strips userinfo, redacts secret query and fragment values, then applies the text rules. Returns the input unchanged
// when nothing is redacted, and falls back to the text rules when input is not an http(s) URL.
export function redactUrl(input: string): Redacted<string> {
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    return redactSecretTokens(input);
  }
  if (!isHttpUrl(url)) {
    return redactSecretTokens(input);
  }

  let redactions = hasUserInfo(url) ? 1 : 0;
  const redactPairs = (pairs: readonly string[]): string[] =>
    pairs.map((pair) => {
      const result = redactQueryPair(pair);
      if (result.redacted) {
        redactions += 1;
      }
      return result.pair;
    });
  const rebuiltPairs = redactPairs(splitQueryPairs(url.search));
  // A fragment such as "#access_token=x" carries secrets in the same pair form as a query.
  const hash = url.hash.includes("=") ? `#${redactPairs(splitQueryPairs(url.hash)).join("&")}` : url.hash;

  const rebuilt = redactions === 0 ? input : rebuildUrl(url, rebuiltPairs, hash);
  // The path and fragment can still hold a JWT, a bearer value, or an email.
  const rest = redactSecretTokens(rebuilt);
  return { value: rest.value, redactions: redactions + rest.redactions };
}

// Text rule. Applies the URL rule to each http(s) URL in the text, then the plain-text rules.
export function redactText(input: string): Redacted<string> {
  let urlRedactions = 0;
  const withUrlsRedacted = input.replace(URL_PATTERN, (match) => {
    const result = redactUrl(match);
    urlRedactions += result.redactions;
    return result.value;
  });
  const routes = redactRouteQueries(withUrlsRedacted);
  const rest = redactSecretTokens(routes.value);
  return { value: rest.value, redactions: urlRedactions + routes.redactions + rest.redactions };
}

// Replaces the value of each secret query pair in a route that has no scheme or host.
function redactRouteQueries(input: string): Redacted<string> {
  let redactions = 0;
  const value = input.replace(ROUTE_QUERY_PATTERN, (match: string, search: string) => {
    const pairs = splitQueryPairs(search).map((pair) => {
      const result = redactQueryPair(pair);
      if (result.redacted) redactions += 1;
      return result.pair;
    });
    return `${match.slice(0, match.length - search.length)}?${pairs.join("&")}`;
  });
  return { value, redactions };
}

function hasSecretQueryName(search: string): boolean {
  return splitQueryPairs(search).some((pair) => redactQueryPair(pair).redacted);
}

function isCredentialUrl(input: string): boolean {
  if (!URL.canParse(input)) return false;
  const url = new URL(input);
  return hasUserInfo(url) || hasSecretQueryName(url.search);
}

// Detection rule. String search ignores the global flag, so no match position carries over between calls.
export function hasCredential(input: string): boolean {
  return (
    [JWT_PATTERN, KEY_PATTERN, BEARER_PATTERN].some((pattern) => input.search(pattern) !== -1) ||
    (input.match(URL_PATTERN) ?? []).some(isCredentialUrl) ||
    [...input.matchAll(ROUTE_QUERY_PATTERN)].some((match) => hasSecretQueryName(match[1] ?? ""))
  );
}

// Header rule. Redacts the value of each listed header name and runs the other values through redactText.
// Header names are kept exactly as given.
export function redactHeaders(
  headers: Readonly<Record<string, string>>,
): Redacted<Readonly<Record<string, string>>> {
  const out: Record<string, string> = {};
  let redactions = 0;
  for (const [name, raw] of Object.entries(headers)) {
    if (SECRET_HEADER_NAMES.has(name.toLowerCase())) {
      out[name] = REDACTED_MARKER;
      redactions += 1;
    } else {
      const result = redactText(raw);
      out[name] = result.value;
      redactions += result.redactions;
    }
  }
  return { value: Object.freeze(out), redactions };
}
