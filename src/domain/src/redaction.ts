export type Redacted<T> = { readonly value: T; readonly redactions: number };

const REDACTED = "[REDACTED]";

const SECRET_HEADER_NAMES = new Set([
  "authorization",
  "proxy-authorization",
  "cookie",
  "set-cookie",
  "x-api-key",
  "x-auth-token",
  "x-csrf-token",
]);

const SECRET_QUERY_WORDS = /token|key|secret|password|session|auth|code|signature/;

const URL_PATTERN = /https?:\/\/[^\s"'<>]+/gi;
const JWT_PATTERN = /eyJ[A-Za-z0-9_-]*\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g;
const BEARER_PATTERN = /\bBearer\s+(?!\[REDACTED\])[A-Za-z0-9._~+/-]+=*/gi;
const EMAIL_PATTERN = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;

function safeDecode(part: string): string {
  try {
    return decodeURIComponent(part);
  } catch {
    return part;
  }
}

// Secret rules that apply to plain text. Does not apply the URL rule,
// so redactUrl can fall back here without recursing into itself.
function redactSecretTokens(input: string): Redacted<string> {
  let redactions = 0;
  const count = (): void => {
    redactions += 1;
  };

  const jwted = input.replace(JWT_PATTERN, () => {
    count();
    return "[REDACTED:jwt]";
  });
  const bearered = jwted.replace(BEARER_PATTERN, () => {
    count();
    return "Bearer [REDACTED]";
  });
  const emailed = bearered.replace(EMAIL_PATTERN, () => {
    count();
    return "[REDACTED:email]";
  });

  return { value: emailed, redactions };
}

export function redactUrl(input: string): Redacted<string> {
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    return redactSecretTokens(input);
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return redactSecretTokens(input);
  }

  let redactions = 0;
  if (url.username !== "" || url.password !== "") {
    redactions += 1;
  }

  const pairs = url.search === "" ? [] : url.search.slice(1).split("&");
  const rebuilt = pairs.map((pair) => {
    const eq = pair.indexOf("=");
    const rawName = eq === -1 ? pair : pair.slice(0, eq);
    if (!SECRET_QUERY_WORDS.test(safeDecode(rawName).toLowerCase())) {
      return pair;
    }
    redactions += 1;
    return `${rawName}=${REDACTED}`;
  });

  if (redactions === 0) {
    return { value: input, redactions: 0 };
  }

  const search = rebuilt.length === 0 ? "" : `?${rebuilt.join("&")}`;
  const value = `${url.protocol}//${url.host}${url.pathname}${search}${url.hash}`;
  return { value, redactions };
}

export function redactText(input: string): Redacted<string> {
  let redactions = 0;
  const withUrls = input.replace(URL_PATTERN, (match) => {
    const result = redactUrl(match);
    redactions += result.redactions;
    return result.value;
  });
  const rest = redactSecretTokens(withUrls);
  return { value: rest.value, redactions: redactions + rest.redactions };
}

export function redactHeaders(
  headers: Readonly<Record<string, string>>,
): Redacted<Readonly<Record<string, string>>> {
  const out: Record<string, string> = {};
  let redactions = 0;
  for (const [name, raw] of Object.entries(headers)) {
    if (SECRET_HEADER_NAMES.has(name.toLowerCase())) {
      out[name] = REDACTED;
      redactions += 1;
    } else {
      const result = redactText(raw);
      out[name] = result.value;
      redactions += result.redactions;
    }
  }
  return { value: Object.freeze(out), redactions };
}
