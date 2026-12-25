// req-038: RecordingSecuritySink runs the shared retention contract.
import { RecordingSecuritySink } from "@ravintio/test-support";
import { securityEventRetentionContract } from "../src/security-event-retention-contract.ts";

securityEventRetentionContract("RecordingSecuritySink", async () => new RecordingSecuritySink());
