// REGRESSION-CANDIDATE: covers the pure redaction rules for headers, URLs, and text (name lists, query key substrings, userinfo removal, bearer, JWT, email, embedded URLs, counts, frozen output, no input mutation), tagged for human review
import { describe, expect, it } from "vitest";
import { hasCredential, redactHeaders, redactText, redactUrl } from "../src/index.ts";

const REDACTED = "[REDACTED]";

function queryEntries(url: string): Array<[string, string]> {
  return [...new URL(url).searchParams.entries()];
}

describe("req-011-redaction-rules", () => {
  describe("AC-1: secrets in headers and URLs disappear", () => {
    it("redacts Authorization, Cookie, X-Api-Key and the URL token and userinfo, keeps page=2, and totals 5", () => {
      const headers = redactHeaders({
        Authorization: "Bearer abc",
        Cookie: "sid=1",
        "X-Api-Key": "k1",
      });
      const url = redactUrl("https://user:pw@shop.example.com/a?token=abc&page=2");

      expect(headers.value).toEqual({
        Authorization: REDACTED,
        Cookie: REDACTED,
        "X-Api-Key": REDACTED,
      });
      expect(queryEntries(url.value)).toEqual([
        ["token", REDACTED],
        ["page", "2"],
      ]);
      expect(new URL(url.value).username).toBe("");
      expect(new URL(url.value).password).toBe("");
      expect(headers.redactions + url.redactions).toBe(5);
    });
  });

  describe("AC-2: secrets in text disappear", () => {
    it("replaces the bearer token, JWT, and email, and counts 3", () => {
      const result = redactText(
        "token: Bearer abc123 jwt eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2ln mail ana@example.com",
      );

      expect(result.value).toBe(
        "token: Bearer [REDACTED] jwt [REDACTED:jwt] mail [REDACTED:email]",
      );
      expect(result.redactions).toBe(3);
    });
  });

  describe("AC-3: clean input stays the same", () => {
    it("returns text, headers, and URL unchanged with a count of 0", () => {
      const text = "The build passed in 4 seconds.";
      const headers = { Accept: "text/html", "X-Trace": "plain" };
      const url = "https://shop.example.com/a?page=2";

      expect(redactText(text)).toEqual({ value: text, redactions: 0 });
      expect(redactHeaders(headers)).toEqual({ value: headers, redactions: 0 });
      expect(redactUrl(url)).toEqual({ value: url, redactions: 0 });
    });
  });

  describe("header rule", () => {
    it("redacts each listed header name in any case, keeps the names as given, and counts each", () => {
      const result = redactHeaders({
        AUTHORIZATION: "a",
        "Proxy-Authorization": "b",
        coOkIe: "c",
        "Set-Cookie": "d",
        "x-API-key": "e",
        "X-Auth-Token": "f",
        "X-CSRF-Token": "g",
      });

      expect(result.value).toEqual({
        AUTHORIZATION: REDACTED,
        "Proxy-Authorization": REDACTED,
        coOkIe: REDACTED,
        "Set-Cookie": REDACTED,
        "x-API-key": REDACTED,
        "X-Auth-Token": REDACTED,
        "X-CSRF-Token": REDACTED,
      });
      expect(result.redactions).toBe(7);
    });

    it("matches header names exactly, so a longer name that contains a listed name is kept", () => {
      const result = redactHeaders({ "X-Api-Key-Id": "plain" });

      expect(result.value).toEqual({ "X-Api-Key-Id": "plain" });
      expect(result.redactions).toBe(0);
    });

    it("passes other header values through redactText", () => {
      const result = redactHeaders({
        "X-Note": "mail ana@example.com",
        "X-Bearer": "Bearer xyz",
      });

      expect(result.value).toEqual({
        "X-Note": "mail [REDACTED:email]",
        "X-Bearer": "Bearer [REDACTED]",
      });
      expect(result.redactions).toBe(2);
    });

    it("returns a frozen header record", () => {
      const result = redactHeaders({ Cookie: "a=b", Accept: "text/html" });

      expect(Object.isFrozen(result.value)).toBe(true);
    });

    it("does not mutate the input headers", () => {
      const input = Object.freeze({ Cookie: "a=b", "X-Note": "ana@example.com" });
      const snapshot = { ...input };

      expect(() => redactHeaders(input)).not.toThrow();
      expect(input).toEqual(snapshot);
    });
  });

  describe("URL rule", () => {
    it("removes a user name and password as one redaction", () => {
      const result = redactUrl("https://user:pw@shop.example.com/");

      expect(new URL(result.value).username).toBe("");
      expect(new URL(result.value).password).toBe("");
      expect(new URL(result.value).hostname).toBe("shop.example.com");
      expect(result.redactions).toBe(1);
    });

    it("removes a user name without a password as one redaction", () => {
      const result = redactUrl("https://user@shop.example.com/");

      expect(new URL(result.value).username).toBe("");
      expect(result.redactions).toBe(1);
    });

    it("redacts query values whose lower-cased name contains a key word, in any case, and keeps the other params in order", () => {
      const result = redactUrl(
        "https://shop.example.com/a?api_key=1&SessionId=2&q=3&Access_CODE=4&X-Signature=5&Password=6&client_secret=7&Auth=8&sort=asc",
      );

      expect(queryEntries(result.value)).toEqual([
        ["api_key", REDACTED],
        ["SessionId", REDACTED],
        ["q", "3"],
        ["Access_CODE", REDACTED],
        ["X-Signature", REDACTED],
        ["Password", REDACTED],
        ["client_secret", REDACTED],
        ["Auth", REDACTED],
        ["sort", "asc"],
      ]);
      expect(result.redactions).toBe(7);
    });

    it("returns a text that does not parse as a URL through redactText", () => {
      const result = redactUrl("not a url, mail ana@example.com");

      expect(result).toEqual({
        value: "not a url, mail [REDACTED:email]",
        redactions: 1,
      });
    });

    it("does not mutate the input URL string", () => {
      const input = "https://user:pw@shop.example.com/a?token=abc";
      const before = input;

      redactUrl(input);

      expect(input).toBe(before);
    });
  });

  describe("text rules", () => {
    it("replaces the bearer value, matching Bearer in any case", () => {
      const result = redactText("auth bearer xyz");

      expect(result.value).toMatch(/^auth bearer \[REDACTED\]$/i);
      expect(result.value).not.toContain("xyz");
      expect(result.redactions).toBe(1);
    });

    it("replaces every bearer value and every email in one text", () => {
      const result = redactText(
        "Bearer aaa and Bearer bbb, ana@example.com and ben@example.org",
      );

      expect(result.value).toBe(
        "Bearer [REDACTED] and Bearer [REDACTED], [REDACTED:email] and [REDACTED:email]",
      );
      expect(result.redactions).toBe(4);
    });

    it("replaces a JWT that has three base64url parts and starts with eyJ", () => {
      const result = redactText("x eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2ln_-x y");

      expect(result.value).toBe("x [REDACTED:jwt] y");
      expect(result.redactions).toBe(1);
    });

    it("leaves a two-part dotted token that is not a JWT unchanged", () => {
      const result = redactText("eyJabc.def");

      expect(result).toEqual({ value: "eyJabc.def", redactions: 0 });
    });

    it("replaces each known provider key format with the key marker", () => {
      const keys = [
        "ghp_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
        "gho_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
        "ghu_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
        "ghs_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
        "ghr_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
        "github_pat_xxxxxxxxxxxxxxxxxxxxxx",
        "sk-ant-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
        "sk-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
        "AKIAAAAAAAAAAAAAAAAA",
        "xoxb-111111111111-xxxxxxxxxxxxxxxxxxxxxx",
      ];
      for (const key of keys) {
        const result = redactText(`token: ${key} end`);
        expect(result).toEqual({ value: "token: [REDACTED:key] end", redactions: 1 });
      }
    });

    it("leaves a short or unprefixed lookalike of a provider key unchanged", () => {
      for (const text of ["ghp_short", "sk-12", "AKIA123", "my_ghp_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx", "risk-free"]) {
        expect(redactText(text)).toEqual({ value: text, redactions: 0 });
      }
    });

    it("redacts a long run of address characters in linear time", () => {
      const text = "x".repeat(60_000);
      const started = performance.now();
      expect(redactText(text)).toEqual({ value: text, redactions: 0 });
      expect(performance.now() - started).toBeLessThan(200);
    });

    it("finds an email that follows a long run of other characters", () => {
      expect(redactText(`${"x ".repeat(1000)}ana@example.com`).value.endsWith("[REDACTED:email]")).toBe(true);
    });

    it("replaces an email address with the email marker", () => {
      const result = redactText("contact ana.b+tag@example.com today");

      expect(result.value).toBe("contact [REDACTED:email] today");
      expect(result.redactions).toBe(1);
    });

    it("applies the URL rule to each http and https URL inside the text", () => {
      const result = redactText(
        "see https://user:pw@shop.example.com/a?token=abc&page=2 and http://b.example.com/?secret=9 now",
      );

      expect(result.value).not.toContain("pw@");
      expect(result.value).not.toContain("abc");
      expect(result.value).not.toContain("secret=9");
      expect(result.value).toContain("shop.example.com/a?");
      expect(result.value).toContain("page=2");
      expect(result.value).toContain("b.example.com/?");
      expect(result.value).toContain(" now");
      expect(result.redactions).toBe(3);
    });

    it("leaves text with no secret unchanged", () => {
      const text = "The build passed in 4 seconds.";

      expect(redactText(text)).toEqual({ value: text, redactions: 0 });
    });
  });

  describe("edge cases of the URL and text rules", () => {
    it("returns a URL with no query and no user info unchanged", () => {
      expect(redactUrl("https://shop.example.com")).toEqual({
        value: "https://shop.example.com",
        redactions: 0,
      });
    });

    it("drops user info from a URL without a query and adds no empty query marker", () => {
      expect(redactUrl("https://user:pw@shop.example.com/a")).toEqual({
        value: "https://shop.example.com/a",
        redactions: 1,
      });
    });

    it("removes a password that has no user name as one redaction", () => {
      const result = redactUrl("https://:pw@shop.example.com/");

      expect(result).toEqual({ value: "https://shop.example.com/", redactions: 1 });
    });

    it("redacts a secret query name that has no value", () => {
      const result = redactUrl("https://shop.example.com/a?token&page=2");

      expect(result).toEqual({
        value: "https://shop.example.com/a?token=[REDACTED]&page=2",
        redactions: 1,
      });
    });

    it("checks only the name before the first equals sign, so a secret word in the value does not count", () => {
      const result = redactUrl("https://shop.example.com/a?q=session&page=2");

      expect(result).toEqual({
        value: "https://shop.example.com/a?q=session&page=2",
        redactions: 0,
      });
    });

    it("does not throw on a malformed percent-encoded query name and still checks the raw name", () => {
      const result = redactUrl("https://shop.example.com/a?%E0=1&%E0token=abc");

      expect(result).toEqual({
        value: "https://shop.example.com/a?%E0=1&%E0token=[REDACTED]",
        redactions: 1,
      });
    });

    it("applies the text rules to a parsed URL that is not http or https", () => {
      expect(redactUrl("ftp://files.example.com/a?token=abc")).toEqual({
        value: "ftp://files.example.com/a?token=abc",
        redactions: 0,
      });
      expect(redactUrl("mailto:ana@example.com")).toEqual({
        value: "mailto:[REDACTED:email]",
        redactions: 1,
      });
    });

    it("matches a bearer value after a run of several spaces", () => {
      const result = redactText("auth Bearer   abc");

      expect(result).toEqual({ value: "auth Bearer [REDACTED]", redactions: 1 });
    });
  });

  describe("improvement: fragments and paths", () => {
    it("redacts a secret value in the fragment and keeps other fragment pairs", () => {
      expect(redactUrl("https://shop.example.com/cb#access_token=abc&state=xyz")).toEqual({
        value: "https://shop.example.com/cb#access_token=[REDACTED]&state=xyz",
        redactions: 1,
      });
    });

    it("keeps a plain fragment unchanged", () => {
      expect(redactUrl("https://shop.example.com/a?token=t#top")).toEqual({
        value: "https://shop.example.com/a?token=[REDACTED]#top",
        redactions: 1,
      });
    });

    it("redacts an email and a JWT in the path", () => {
      expect(
        redactUrl("https://shop.example.com/users/ann@example.com/eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2ln"),
      ).toEqual({
        value: "https://shop.example.com/users/[REDACTED:email]/[REDACTED:jwt]",
        redactions: 2,
      });
    });

    it("counts a path email once inside text", () => {
      expect(redactText("see https://shop.example.com/u/ann@example.com now")).toEqual({
        value: "see https://shop.example.com/u/[REDACTED:email] now",
        redactions: 1,
      });
    });
  });
});

describe("req-043 route credentials in free text", () => {
  it("req-043 redactText redacts a secret query value of a route after a space, and counts it", () => {
    expect(redactText("GET /checkout?session=test-session-1&step=2 failed")).toEqual({
      value: `GET /checkout?session=${REDACTED}&step=2 failed`,
      redactions: 1,
    });
  });

  it("req-043 redactText redacts a route at the start and inside quotes", () => {
    expect(redactText("/cart?token=test-token-2").value).toBe(`/cart?token=${REDACTED}`);
    expect(redactText('{"path":"/cart?api_key=test-key-3"}').value).toBe(`{"path":"/cart?api_key=${REDACTED}"}`);
  });

  it("req-043 redactText keeps a route query with no secret name, and an absolute URL is redacted once", () => {
    expect(redactText("GET /search?q=shoes failed")).toEqual({ value: "GET /search?q=shoes failed", redactions: 0 });
    expect(redactText("see https://shop.example/a?token=test-token-4 now")).toEqual({
      value: `see https://shop.example/a?token=${REDACTED} now`,
      redactions: 1,
    });
  });

  it("req-043 hasCredential flags a route credential after a space, and not a plain route", () => {
    expect(hasCredential("GET /checkout?session=test-session-5 failed")).toBe(true);
    expect(hasCredential("GET /search?q=shoes failed")).toBe(false);
  });
});
