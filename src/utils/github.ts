export function parseGitHubUrl(url: string) {
  try {
    const cleanUrl = url.trim().replace(/\/$/, '');
    const match = cleanUrl.match(/github\.com\/([^/]+)\/([^/]+)/);
    if (!match) return null;
    return {
      owner: match[1],
      repo: match[2].replace(/\.git$/, ''),
    };
  } catch {
    return null;
  }
}
