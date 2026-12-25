// req-037: RecordingSecuritySink runs the shared event limit contract.
import { RecordingSecuritySink } from "@ravintio/test-support";
import { securityEventLimitContract } from "../src/security-event-limit-contract.ts";

securityEventLimitContract("RecordingSecuritySink", async () => new RecordingSecuritySink());
