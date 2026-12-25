# Test support - test coverage

The application tests exercise every fake. `test/test-req-034-in-memory-operator-directory.test.ts` checks the directory fake, and `test/test-req-036-model-call-spend-in-memory.test.ts` runs the spend contract. This component has no mutation run of its own, because it holds no production logic.

`test/test-req-037-security-event-limit-in-memory.test.ts` and `test/test-req-038-security-event-retention-in-memory.test.ts` run the limit and retention contracts on the recording security sink.
