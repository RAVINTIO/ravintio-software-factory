// req-032: RecordingSecuritySink runs the shared contract.
import { RecordingSecuritySink, securityEventStoreContract } from "@ravintio/test-support";

securityEventStoreContract("RecordingSecuritySink", async () => new RecordingSecuritySink());
