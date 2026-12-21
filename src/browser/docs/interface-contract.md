# Browser - interface contract

Import from `@ravintio/browser`.

| Export | Contract |
|--------|----------|
| `PlaywrightJourneyRunner(options)` | Implements `JourneyRunner` from `@ravintio/application`. `run(request)` resolves to a `RawJourney` |
| `PlaywrightJourneyRunnerOptions` | `executablePath`, `launchArgs`, `fulfil`, and `locale`. Each one is optional |
| `RouteFulfil` | Tests use it to serve fixture responses for allowed URLs. It never sees a blocked URL |

Outcomes: `completed`, `timeout`, `navigation-failed`, and `page-crashed`. Only `completed` carries a screenshot.
