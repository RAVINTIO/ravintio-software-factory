import { describe, expect, it } from "vitest";
import { hasCredential } from "../src/index.ts";

// Fake fixtures: the required prefix followed by a repeated character. None is a real credential.
const FAKE_JWT = `eyJ${"x".repeat(12)}.${"x".repeat(12)}.${"x".repeat(12)}`;
const FAKE_BEARER = `Bearer ${"x".repeat(24)}`;
const FAKE_PROVIDER_KEY = `sk-${"x".repeat(32)}`;

describe("req-030-step-credential-check: AC-1 each credential kind is found", () => {
  it.each([
    ["a JWT", `value ${FAKE_JWT} end`],
    ["a bearer value", `Authorization: ${FAKE_BEARER}`],
    ["a provider key", `key ${FAKE_PROVIDER_KEY}`],
    ["a URL with a user name and password", "https://test-user:test-password@example.test/repo.git"],
    ["a URL with only a user name", "https://test-user@example.test/repo.git"],
    ["a URL with only a password", "https://:test-password@example.test/repo.git"],
    ["a URL with ?token=x", "https://example.test/checkout?token=x"],
    ["a secret name among other params", "https://example.test/a?page=2&session=x&sort=up"],
    ["an uppercase secret name", "https://example.test/a?TOKEN=x"],
    ["a route with a secret name", "/checkout?token=abc"],
    ["a route with a secret name after another param", "/a?page=2&session=x"],
    ["a JSON string that holds a route", JSON.stringify({ startRoute: "/a?session=x" })],
  ])("req-030 %s is a credential", (_label, input) => {
    expect(hasCredential(input)).toBe(true);
  });

  it("req-030 the same input gives the same answer on a second call", () => {
    const input = `Authorization: ${FAKE_BEARER}`;

    expect([hasCredential(input), hasCredential(input)]).toEqual([true, true]);
  });
});

describe("req-030-step-credential-check: AC-2 safe text is ignored", () => {
  it.each([
    ["an email address", "contact operator@example.test today"],
    ["a [REDACTED] marker", "the value is [REDACTED]"],
    ["a redacted bearer value", "Authorization: Bearer [REDACTED]"],
    ["typed redaction markers", "[REDACTED:jwt] [REDACTED:key] [REDACTED:email]"],
    ["a URL with ?page=2", "https://example.test/a?page=2"],
    ["a route with ?page=2", "/a?page=2"],
    ["a route with no query", "/checkout"],
    ["a JSON string that holds a safe route", JSON.stringify({ startRoute: "/a?page=2" })],
    ["an empty string", ""],
  ])("req-030 %s is not a credential", (_label, input) => {
    expect(hasCredential(input)).toBe(false);
  });
});
