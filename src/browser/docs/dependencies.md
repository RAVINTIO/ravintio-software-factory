# Browser - dependencies

- Runtime: `@ravintio/application` for port types, `@ravintio/domain` for `isHostAllowed` and `VIEWPORT_SIZES`, and `playwright` 1.66.1.
- Dev: `@ravintio/test-support`.
- Browser: Chromium. CI installs it with `playwright install --with-deps chromium`. Local runs can set `CHROMIUM_EXECUTABLE_PATH`.
