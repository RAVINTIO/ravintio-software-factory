// REGRESSION-CANDIDATE: covers the pure coverage catalogue parser (every error code, all-errors reporting, frozen output, no input mutation) and the HTTPS host check, tagged for human review
import { describe, expect, it } from "vitest";
import {
  isHostAllowed,
  parseCatalogue,
  type Catalogue,
  type CatalogueError,
  type CoverageEntry,
} from "../src/index.ts";
import { exampleCatalogueText } from "@ravintio/test-support";

const EXAMPLE_TEXT = exampleCatalogueText();

const LEVEL_FIELDS = ["risk", "traffic", "businessPriority"] as const;
const ENTRY_FIELDS = [
  "id",
  "environment",
  "allowedHosts",
  "auth",
  "startRoute",
  "setup",
  "cleanup",
  "viewports",
  "browsers",
  "checks",
  "risk",
  "traffic",
  "businessPriority",
  "owner",
  "reviewBy",
] as const;

// A fresh, mutable copy of the example catalogue for each call.
const freshExample = (): any => JSON.parse(EXAMPLE_TEXT);

// Mutates entries[index] of a fresh example catalogue.
const withEntry = (index: number, mutate: (entry: any) => void): any => {
  const input = freshExample();
  mutate(input.entries[index]);
  return input;
};

const entryOf = (): CoverageEntry => freshExample().entries[0];

const sortErrors = (errors: CatalogueError[]): CatalogueError[] =>
  [...errors].sort((a, b) => a.path.localeCompare(b.path) || a.code.localeCompare(b.code));

const validCatalogue = (input: unknown): Catalogue => {
  const result = parseCatalogue(input);
  if (result.kind !== "valid") {
    throw new Error(`expected a valid catalogue, got ${JSON.stringify(result.errors)}`);
  }
  return result.catalogue;
};

const errorsOf = (input: unknown): CatalogueError[] => {
  const result = parseCatalogue(input);
  if (result.kind !== "invalid") {
    throw new Error(`expected an invalid catalogue, got kind ${result.kind}`);
  }
  return sortErrors(result.errors);
};

const single = (path: string, code: string): CatalogueError[] => [{ path, code }];

describe("req-008-catalogue-validation: parser", () => {
  describe("AC-1: a valid catalogue parses", () => {
    it("returns valid with the three example entries in order", () => {
      const catalogue = validCatalogue(freshExample());

      expect(catalogue.version).toBe(1);
      expect(catalogue.entries.map((entry) => entry.id)).toEqual([
        "account-settings",
        "checkout-guest",
        "search-results",
      ]);
    });

    it("keeps every field value of the example entries", () => {
      const catalogue = validCatalogue(freshExample());

      expect(JSON.parse(JSON.stringify(catalogue))).toEqual(freshExample());
    });

    it("returns a frozen catalogue with a frozen entries list", () => {
      const catalogue = validCatalogue(freshExample());

      expect(Object.isFrozen(catalogue)).toBe(true);
      expect(Object.isFrozen(catalogue.entries)).toBe(true);
    });

    it("freezes every entry, its auth object and its nested lists", () => {
      const catalogue = validCatalogue(freshExample());

      expect(catalogue.entries).toHaveLength(3);
      for (const entry of catalogue.entries) {
        expect(Object.isFrozen(entry)).toBe(true);
        expect(Object.isFrozen(entry.auth)).toBe(true);
        for (const list of [
          entry.allowedHosts,
          entry.setup,
          entry.cleanup,
          entry.viewports,
          entry.browsers,
          entry.checks,
        ]) {
          expect(Object.isFrozen(list)).toBe(true);
        }
      }
    });

    it("accepts empty setup and cleanup lists", () => {
      const catalogue = validCatalogue(
        withEntry(0, (entry) => {
          entry.setup = [];
          entry.cleanup = [];
        }),
      );

      expect(catalogue.entries[0]?.setup).toEqual([]);
      expect(catalogue.entries[0]?.cleanup).toEqual([]);
    });
  });

  describe("AC-2: the parser lists every error", () => {
    it("returns all three errors for a duplicate id, a wildcard host and a bad review date", () => {
      const input = freshExample();
      input.entries[0].allowedHosts = ["*.staging.example.com"];
      input.entries[1].id = "account-settings";
      input.entries[2].reviewBy = "2027-02-30";

      expect(errorsOf(input)).toEqual(
        sortErrors([
          { path: "entries[0].allowedHosts[0]", code: "invalid-host" },
          { path: "entries[1].id", code: "duplicate-id" },
          { path: "entries[2].reviewBy", code: "invalid-date" },
        ]),
      );
    });

    it("returns both a root-level and an entry-level error together", () => {
      const input = withEntry(0, (entry) => {
        entry.startRoute = "account/settings";
      });
      input.version = 0;

      expect(errorsOf(input)).toEqual(
        sortErrors([
          { path: "version", code: "invalid-version" },
          { path: "entries[0].startRoute", code: "invalid-route" },
        ]),
      );
    });
  });

  describe("input is not mutated", () => {
    it("leaves a valid input unchanged", () => {
      const input = freshExample();
      const before = JSON.stringify(input);

      parseCatalogue(input);

      expect(JSON.stringify(input)).toBe(before);
    });

    it("leaves an invalid input unchanged", () => {
      const input = withEntry(0, (entry) => {
        entry.id = "BAD ID";
        entry.reviewBy = "2027-02-30";
      });
      const before = JSON.stringify(input);

      parseCatalogue(input);

      expect(JSON.stringify(input)).toBe(before);
    });
  });

  describe("error code: not-object", () => {
    it.each([null, "catalogue", 42])("rejects a root that is not an object: %j", (input) => {
      expect(errorsOf(input)).toEqual(single("", "not-object"));
    });

    it("rejects an entry that is not an object, by its index", () => {
      const input = freshExample();
      input.entries[1] = "checkout-guest";

      expect(errorsOf(input)).toEqual(single("entries[1]", "not-object"));
    });
  });

  describe("error code: invalid-version", () => {
    it.each([0, -1, 1.5, "1"])("rejects version %j", (version) => {
      const input = freshExample();
      input.version = version;

      expect(errorsOf(input)).toEqual(single("version", "invalid-version"));
    });
  });

  describe("error code: missing-field", () => {
    it("reports a missing root version", () => {
      const input = freshExample();
      delete input.version;

      expect(errorsOf(input)).toEqual(single("version", "missing-field"));
    });

    it.each(ENTRY_FIELDS)("reports a missing entry field %s by its path", (field) => {
      const input = withEntry(1, (entry) => {
        delete entry[field];
      });

      expect(errorsOf(input)).toEqual(single(`entries[1].${field}`, "missing-field"));
    });
  });

  describe("error code: invalid-id", () => {
    it.each(["Account", "account_settings", "-account", "has space", "", "a".repeat(65)])(
      "rejects id %j",
      (id) => {
        const input = withEntry(0, (entry) => {
          entry.id = id;
        });

        expect(errorsOf(input)).toEqual(single("entries[0].id", "invalid-id"));
      },
    );

    it("accepts an id of exactly 64 characters", () => {
      const catalogue = validCatalogue(
        withEntry(0, (entry) => {
          entry.id = "a".repeat(64);
        }),
      );

      expect(catalogue.entries[0]?.id).toBe("a".repeat(64));
    });
  });

  describe("error code: duplicate-id", () => {
    it("reports the id of the second occurrence", () => {
      const input = freshExample();
      input.entries[2].id = input.entries[0].id;

      expect(errorsOf(input)).toEqual(single("entries[2].id", "duplicate-id"));
    });
  });

  describe("error code: invalid-host", () => {
    it.each([
      ["uppercase", "Shop.staging.example.com"],
      ["wildcard", "*.staging.example.com"],
      ["scheme", "https://shop.staging.example.com"],
      ["port", "x.com:443"],
    ])("rejects a %s host", (_label, host) => {
      const input = withEntry(0, (entry) => {
        entry.allowedHosts = [host];
      });

      expect(errorsOf(input)).toEqual(single("entries[0].allowedHosts[0]", "invalid-host"));
    });

    it("reports the index of a bad host in a list", () => {
      const input = withEntry(0, (entry) => {
        entry.allowedHosts = ["shop.staging.example.com", "*.example.com"];
      });

      expect(errorsOf(input)).toEqual(single("entries[0].allowedHosts[1]", "invalid-host"));
    });

    it("rejects an empty allowedHosts list", () => {
      const input = withEntry(0, (entry) => {
        entry.allowedHosts = [];
      });

      expect(errorsOf(input)).toEqual(single("entries[0].allowedHosts", "invalid-host"));
    });
  });

  describe("error code: invalid-auth", () => {
    it.each([
      ["unknown method", { method: "oauth" }],
      ["test-account without accountRef", { method: "test-account" }],
      ["lowercase accountRef", { method: "test-account", accountRef: "staging_shopper" }],
      ["accountRef starting with a digit", { method: "test-account", accountRef: "1SHOPPER" }],
      ["none with an accountRef", { method: "none", accountRef: "STAGING_SHOPPER" }],
    ])("rejects auth: %s", (_label, auth) => {
      const input = withEntry(0, (entry) => {
        entry.auth = auth;
      });
      const errors = errorsOf(input);

      expect(errors).toHaveLength(1);
      expect(errors[0]?.code).toBe("invalid-auth");
      expect(errors[0]?.path.startsWith("entries[0].auth")).toBe(true);
    });
  });

  describe("error code: invalid-route", () => {
    it.each(["account/settings", "//evil.example.com/", "https://shop.staging.example.com/", ""])(
      "rejects startRoute %j",
      (startRoute) => {
        const input = withEntry(0, (entry) => {
          entry.startRoute = startRoute;
        });

        expect(errorsOf(input)).toEqual(single("entries[0].startRoute", "invalid-route"));
      },
    );
  });

  describe("error code: invalid-list", () => {
    it.each([
      ["setup that is not an array", "setup", "seed-shopper"],
      ["setup with a blank string", "setup", ["  "]],
      ["cleanup with a non-string", "cleanup", [42]],
      ["viewports that is empty", "viewports", []],
      ["viewports with an unknown value", "viewports", ["phone"]],
      ["browsers with a duplicate value", "browsers", ["chromium", "chromium"]],
      ["checks that is empty", "checks", []],
      ["checks with an unknown value", "checks", ["security"]],
    ])("rejects %s", (_label, field, value) => {
      const input = withEntry(0, (entry) => {
        entry[field] = value;
      });
      const errors = errorsOf(input);

      expect(errors).toHaveLength(1);
      expect(errors[0]?.code).toBe("invalid-list");
      expect(errors[0]?.path.startsWith(`entries[0].${field}`)).toBe(true);
    });

    it("reports entries that are not an array", () => {
      const input = freshExample();
      input.entries = {};

      expect(errorsOf(input)).toEqual(single("entries", "invalid-list"));
    });
  });

  describe("error code: invalid-level", () => {
    it.each(LEVEL_FIELDS)("rejects an unknown %s level", (field) => {
      const input = withEntry(0, (entry) => {
        entry[field] = "critical";
      });

      expect(errorsOf(input)).toEqual(single(`entries[0].${field}`, "invalid-level"));
    });

    it.each(LEVEL_FIELDS)("rejects an uppercase %s level", (field) => {
      const input = withEntry(0, (entry) => {
        entry[field] = "HIGH";
      });

      expect(errorsOf(input)).toEqual(single(`entries[0].${field}`, "invalid-level"));
    });
  });

  describe("error code: invalid-date", () => {
    it.each(["2027-6-30", "30-06-2027", "2027-02-30", "2027-06-30T00:00:00Z", "2027-13-01"])(
      "rejects reviewBy %j",
      (reviewBy) => {
        const input = withEntry(0, (entry) => {
          entry.reviewBy = reviewBy;
        });

        expect(errorsOf(input)).toEqual(single("entries[0].reviewBy", "invalid-date"));
      },
    );

    it("accepts 29 February in a leap year", () => {
      const catalogue = validCatalogue(
        withEntry(0, (entry) => {
          entry.reviewBy = "2028-02-29";
        }),
      );

      expect(catalogue.entries[0]?.reviewBy).toBe("2028-02-29");
    });
  });

  describe("error code: blank-field", () => {
    it.each(["", "   ", "\t\n"])("rejects a blank environment %j", (environment) => {
      const input = withEntry(0, (entry) => {
        entry.environment = environment;
      });

      expect(errorsOf(input)).toEqual(single("entries[0].environment", "blank-field"));
    });

    it.each(["", "   ", "\t\n"])("rejects a blank owner %j", (owner) => {
      const input = withEntry(0, (entry) => {
        entry.owner = owner;
      });

      expect(errorsOf(input)).toEqual(single("entries[0].owner", "blank-field"));
    });
  });
});

describe("req-008-catalogue-validation: AC-3: only listed HTTPS hosts pass", () => {
  it.each([
    ["https://shop.staging.example.com/checkout"],
    ["https://shop.staging.example.com:8443/"],
    ["https://SHOP.staging.example.com/"],
  ])("returns true for %s", (url) => {
    expect(isHostAllowed(entryOf(), url)).toBe(true);
  });

  it.each([
    ["http://shop.staging.example.com/checkout"],
    ["https://user:pw@shop.staging.example.com/"],
    ["https://shop.staging.example.com.evil.com/"],
    ["https://evil.com/?shop.staging.example.com"],
    ["https://other.staging.example.com/"],
    ["not a url"],
  ])("returns false for %s", (url) => {
    expect(isHostAllowed(entryOf(), url)).toBe(false);
  });

  it.each([["https://user@shop.staging.example.com/"], ["https://:pw@shop.staging.example.com/"]])(
    "returns false for a URL with only one credential part: %s",
    (url) => {
      expect(isHostAllowed(entryOf(), url)).toBe(false);
    },
  );
});

describe("req-008-catalogue-validation: boundary and type guards", () => {
  it.each([123, null, ["shop"]])("rejects a non-string id %j", (id) => {
    const input = withEntry(0, (entry) => {
      entry.id = id;
    });

    expect(errorsOf(input)).toEqual(single("entries[0].id", "invalid-id"));
  });

  it.each([123, null, ["shop.staging.example.com"]])("rejects a non-string host %j", (host) => {
    const input = withEntry(0, (entry) => {
      entry.allowedHosts = [host];
    });

    expect(errorsOf(input)).toEqual(single("entries[0].allowedHosts[0]", "invalid-host"));
  });

  it("accepts a host of exactly 253 characters and rejects one of 254", () => {
    const label = "a".repeat(63);
    const host253 = [label, label, label, "a".repeat(61)].join(".");
    const host254 = [label, label, label, "a".repeat(62)].join(".");

    const catalogue = validCatalogue(
      withEntry(0, (entry) => {
        entry.allowedHosts = [host253];
      }),
    );

    expect(catalogue.entries[0]?.allowedHosts).toEqual([host253]);
    expect(
      errorsOf(
        withEntry(0, (entry) => {
          entry.allowedHosts = [host254];
        }),
      ),
    ).toEqual(single("entries[0].allowedHosts[0]", "invalid-host"));
  });

  it("accepts single-character labels at the start and in the middle of a host", () => {
    const catalogue = validCatalogue(
      withEntry(0, (entry) => {
        entry.allowedHosts = ["a", "shop.a.example.com"];
      }),
    );

    expect(catalogue.entries[0]?.allowedHosts).toEqual(["a", "shop.a.example.com"]);
  });

  it("reports an auth value that is not an object at the auth path", () => {
    const input = withEntry(0, (entry) => {
      entry.auth = "none";
    });

    expect(errorsOf(input)).toEqual(single("entries[0].auth", "invalid-auth"));
  });

  it("reports an unknown method at the method path, even when an accountRef is present", () => {
    const input = withEntry(0, (entry) => {
      entry.auth = { method: "oauth", accountRef: "STAGING_SHOPPER" };
    });

    expect(errorsOf(input)).toEqual(single("entries[0].auth.method", "invalid-auth"));
  });

  it.each([
    ["none with an accountRef", { method: "none", accountRef: "STAGING_SHOPPER" }],
    ["test-account with a lowercase accountRef", { method: "test-account", accountRef: "staging_shopper" }],
    ["test-account with a hyphen in accountRef", { method: "test-account", accountRef: "STAGING-SHOPPER" }],
    ["test-account with a non-string accountRef", { method: "test-account", accountRef: ["STAGING_SHOPPER"] }],
  ])("reports the accountRef path for %s", (_label, auth) => {
    const input = withEntry(0, (entry) => {
      entry.auth = auth;
    });

    expect(errorsOf(input)).toEqual(single("entries[0].auth.accountRef", "invalid-auth"));
  });

  it.each([42, null, ["/account"]])("rejects a non-string startRoute %j", (startRoute) => {
    const input = withEntry(0, (entry) => {
      entry.startRoute = startRoute;
    });

    expect(errorsOf(input)).toEqual(single("entries[0].startRoute", "invalid-route"));
  });

  it.each(["x2027-06-30", "2027-06-30x", "2027-06-30 ", " 2027-06-30", ["2027-06-30"]])("rejects a malformed reviewBy %j", (reviewBy) => {
    const input = withEntry(0, (entry) => {
      entry.reviewBy = reviewBy;
    });

    expect(errorsOf(input)).toEqual(single("entries[0].reviewBy", "invalid-date"));
  });
});
