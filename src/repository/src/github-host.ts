import type { OpenPullRequest, PullRequestHost, PullRequestRef } from "@ravintio/application";

export type GitHubPullRequestHostOptions = {
  readonly owner: string;
  readonly repo: string;
  readonly token: string;
  readonly baseURL?: string;
};

export class GitHubPullRequestHost implements PullRequestHost {
  private readonly owner: string;
  private readonly repo: string;
  private readonly token: string;
  private readonly baseURL: string;

  constructor(options: GitHubPullRequestHostOptions) {
    this.owner = options.owner;
    this.repo = options.repo;
    this.token = options.token;
    this.baseURL = options.baseURL ?? "https://api.github.com";
  }

  private async call(method: "GET" | "POST", query: string, body?: unknown): Promise<unknown> {
    const url = `${this.baseURL}/repos/${this.owner}/${this.repo}/pulls${query}`;
    const headers: Record<string, string> = {
      Authorization: `Bearer ${this.token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
    };
    const init: RequestInit = { method, headers };
    if (body !== undefined) {
      headers["Content-Type"] = "application/json";
      init.body = JSON.stringify(body);
    }
    const response = await fetch(url, init);
    if (!response.ok) {
      throw new Error(`GitHub ${method} pulls failed with status ${response.status}`);
    }
    return response.json();
  }

  private static ref(item: unknown): PullRequestRef {
    const { number, html_url } = item as { number: number; html_url: string };
    return { number, url: html_url };
  }

  async findOpen(branch: string): Promise<PullRequestRef | undefined> {
    const query = `?${new URLSearchParams({ state: "open", head: `${this.owner}:${branch}` }).toString()}`;
    const list = (await this.call("GET", query)) as unknown[];
    const first = list[0];
    return first === undefined ? undefined : GitHubPullRequestHost.ref(first);
  }

  async open(request: OpenPullRequest): Promise<PullRequestRef> {
    const created = await this.call("POST", "", {
      title: request.title,
      head: request.branch,
      base: request.base,
      body: request.body,
      maintainer_can_modify: false,
    });
    return GitHubPullRequestHost.ref(created);
  }
}
