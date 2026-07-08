export function parseGitHubUrl(url: string) {
  try {
    const cleanUrl = url.trim().replace(/\/$/, "");
    const match = cleanUrl.match(/github\.com\/([^/]+)\/([^/]+)/);
    if (!match) return null;
    return {
      owner: match[1],
      repo: match[2].replace(/\.git$/, ""),
    };
  } catch {
    return null;
  }
}

export interface RepoContext {
  sha: string;
  stars: number;
  forks: number;
  language: string | null;
  description: string | null;
  openIssues: number;
  readme: string | null;
  packageJson: string | null;
  repoName: string;
}

// In-memory cache: key = "owner/repo", value = { sha, result }
const analysisCache = new Map<string, { sha: string; result: string }>();

export function getCachedAnalysis(repoName: string, sha: string): string | null {
  const cached = analysisCache.get(repoName);
  if (cached && cached.sha === sha) {
    return cached.result;
  }
  return null;
}

export function setCachedAnalysis(repoName: string, sha: string, result: string): void {
  analysisCache.set(repoName, { sha, result });
}

export async function fetchRepoContext(
  repoUrl: string,
  githubToken?: string
): Promise<RepoContext | null> {
  const repoInfo = parseGitHubUrl(repoUrl);
  if (!repoInfo) return null;

  const { owner, repo } = repoInfo;
  const repoName = `${owner}/${repo}`;

  const headers: HeadersInit = { Accept: "application/vnd.github.v3+json" };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const envToken = ((import.meta as any).env?.VITE_GITHUB_TOKEN as string | undefined);
  const token = githubToken?.trim() || envToken;
  if (token) {
    (headers as Record<string, string>)["Authorization"] = `token ${token}`;
  }

  try {
    const repoRes = await fetch(`https://api.github.com/repos/${owner}/${repo}`, { headers });
    if (!repoRes.ok) return null;
    const repoData = await repoRes.json() as Record<string, unknown>;

    // Latest commit SHA
    let sha = "unknown";
    try {
      const commitsRes = await fetch(
        `https://api.github.com/repos/${owner}/${repo}/commits?per_page=1`,
        { headers }
      );
      if (commitsRes.ok) {
        const commitsData = await commitsRes.json() as Array<{ sha: string }>;
        if (commitsData.length > 0) sha = commitsData[0].sha;
      }
    } catch { /* SHA unavailable */ }

    // README
    let readme: string | null = null;
    try {
      const readmeRes = await fetch(
        `https://api.github.com/repos/${owner}/${repo}/readme`,
        { headers }
      );
      if (readmeRes.ok) {
        const readmeData = await readmeRes.json() as { content?: string };
        if (readmeData.content) {
          const decoded = atob(readmeData.content.replace(/\n/g, ""));
          readme = decoded.length > 3000
            ? decoded.substring(0, 3000) + "\n... [README TRUNCADO]"
            : decoded;
        }
      }
    } catch { /* README unavailable */ }

    // package.json
    let packageJson: string | null = null;
    try {
      const pkgRes = await fetch(
        `https://api.github.com/repos/${owner}/${repo}/contents/package.json`,
        { headers }
      );
      if (pkgRes.ok) {
        const pkgData = await pkgRes.json() as { content?: string };
        if (pkgData.content) {
          packageJson = atob(pkgData.content.replace(/\n/g, ""));
        }
      }
    } catch { /* package.json not found */ }

    return {
      sha,
      stars: (repoData.stargazers_count as number) ?? 0,
      forks: (repoData.forks_count as number) ?? 0,
      language: (repoData.language as string | null) ?? null,
      description: (repoData.description as string | null) ?? null,
      openIssues: (repoData.open_issues_count as number) ?? 0,
      readme,
      packageJson,
      repoName,
    };
  } catch {
    return null;
  }
}
