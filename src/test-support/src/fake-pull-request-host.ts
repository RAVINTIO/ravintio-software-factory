import type { OpenPullRequest, PullRequestHost, PullRequestRef } from "@ravintio/application";

export class FakePullRequestHost implements PullRequestHost {
  readonly opened: (OpenPullRequest & PullRequestRef)[] = [];
  readonly findOpenCalls: string[] = [];
  private readonly byBranchMap = new Map<string, PullRequestRef>();
  private next = 1;
  private failing: "findOpen" | "open" | undefined;

  seed(branch: string): PullRequestRef {
    return this.create(branch);
  }

  failNext(call: "findOpen" | "open"): void {
    this.failing = call;
  }

  byBranch(branch: string): PullRequestRef | undefined {
    return this.byBranchMap.get(branch);
  }

  async findOpen(branch: string): Promise<PullRequestRef | undefined> {
    this.findOpenCalls.push(branch);
    this.maybeFail("findOpen");
    return this.byBranchMap.get(branch);
  }

  async open(request: OpenPullRequest): Promise<PullRequestRef> {
    this.maybeFail("open");
    const ref = this.create(request.branch);
    this.opened.push({ ...request, ...ref });
    return ref;
  }

  private create(branch: string): PullRequestRef {
    const number = this.next;
    this.next += 1;
    const ref = { number, url: `https://git.example/pull/${number}` };
    this.byBranchMap.set(branch, ref);
    return ref;
  }

  private maybeFail(call: "findOpen" | "open"): void {
    if (this.failing === call) {
      this.failing = undefined;
      throw new Error(`fake host: ${call} failed`);
    }
  }
}
