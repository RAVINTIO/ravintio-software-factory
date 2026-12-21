import { fakeDependencies } from "@ravintio/test-support";
import { runDemoWalk } from "./demo-walk.ts";

const result = await runDemoWalk(fakeDependencies());
for (const line of result.lines) {
  console.log(line);
}
process.exitCode = result.exitCode;
