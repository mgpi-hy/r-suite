import type { DataPoint, ParseResult, PlatformData } from './types.ts';
import Papa from 'papaparse';

interface RedditRow {
  id?: string;
  permalink?: string;
  date?: string;
  ip?: string;
  subreddit?: string;
  gildings?: string;
  link?: string;
  parent?: string;
  body?: string;
  media?: string;
  title?: string;
  url?: string;
}

function parseRedditDate(dateStr: string): Date {
  // Reddit CSV exports use format: "2020-08-27 18:50:03 UTC"
  const cleaned = dateStr.replace(/\s*UTC\s*$/, 'Z');
  return new Date(cleaned);
}

/**
 * Infer Reddit account name from permalink or filename.
 * Permalinks look like: /r/subreddit/comments/abc123/title/def456/
 * or /user/username/comments/...
 */
function inferAccount(row: RedditRow, fileName: string): string {
  // Try to extract from permalink user pattern
  const permalink = row.permalink ?? '';
  const userMatch = permalink.match(/\/user\/([^/]+)\//i);
  if (userMatch) return userMatch[1].toLowerCase();

  // Try filename hints (e.g., "chessebel_comments.csv" or folder path)
  const fileMatch = fileName.match(/(chessebel|narporn)/i);
  if (fileMatch) return fileMatch[1].toLowerCase();

  return 'unknown';
}

/**
 * Parse Reddit CSV exports (comments.csv, posts.csv).
 * Handles rows with missing/undefined fields gracefully.
 * Supports multiple accounts by tagging with account name.
 */
export async function parseReddit(files: File[]): Promise<ParseResult> {
  try {
    const csvFiles = files.filter((f) => /\.(csv)$/i.test(f.name));

    // Accept any CSV that might be reddit data (comments, posts, or generic)
    const commentFiles = csvFiles.filter((f) => /comments?\.csv$/i.test(f.name));
    const postFiles = csvFiles.filter((f) => /posts?\.csv$/i.test(f.name));

    if (commentFiles.length === 0 && postFiles.length === 0) {
      return { success: false, error: 'No Reddit CSV files found (expected comments.csv, posts.csv)' };
    }

    const allPoints: DataPoint[] = [];
    const accountSet = new Set<string>();

    for (const file of commentFiles) {
      const text = await file.text();
      const result = Papa.parse<RedditRow>(text, { header: true, skipEmptyLines: true });

      for (const row of result.data) {
        // Skip rows with missing required fields
        if (!row.date || !row.id) continue;

        const timestamp = parseRedditDate(row.date);
        if (isNaN(timestamp.getTime())) continue;

        const account = inferAccount(row, file.webkitRelativePath || file.name);
        accountSet.add(account);

        allPoints.push({
          timestamp,
          platform: 'reddit',
          type: 'comment',
          content: row.body ?? '',
          metadata: {
            id: row.id,
            permalink: row.permalink ?? '',
            subreddit: row.subreddit ?? '',
            gildings: row.gildings ?? '',
            account,
          },
        });
      }
    }

    for (const file of postFiles) {
      const text = await file.text();
      const result = Papa.parse<RedditRow>(text, { header: true, skipEmptyLines: true });

      for (const row of result.data) {
        // Skip rows with missing required fields
        if (!row.date || !row.id) continue;

        const timestamp = parseRedditDate(row.date);
        if (isNaN(timestamp.getTime())) continue;

        const account = inferAccount(row, file.webkitRelativePath || file.name);
        accountSet.add(account);

        allPoints.push({
          timestamp,
          platform: 'reddit',
          type: 'post',
          content: row.title ? `${row.title}\n\n${row.body ?? ''}` : (row.body ?? ''),
          metadata: {
            id: row.id,
            permalink: row.permalink ?? '',
            subreddit: row.subreddit ?? '',
            gildings: row.gildings ?? '',
            url: row.url ?? '',
            title: row.title ?? '',
            account,
          },
        });
      }
    }

    if (allPoints.length === 0) {
      return { success: false, error: 'No Reddit data found in CSV files' };
    }

    allPoints.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());

    // Collect unique subreddits with counts
    const subredditCounts = new Map<string, number>();
    for (const p of allPoints) {
      const sub = p.metadata?.subreddit as string;
      if (sub) subredditCounts.set(sub, (subredditCounts.get(sub) ?? 0) + 1);
    }

    const topSubreddits = [...subredditCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 25)
      .map(([name, count]) => ({ name, count }));

    // Gilded items
    const gildedItems = allPoints.filter((p) => {
      const g = p.metadata?.gildings as string;
      return g && g.length > 0 && g !== '0' && g !== '';
    });

    const data: PlatformData = {
      platform: 'reddit',
      points: allPoints,
      stats: {
        totalItems: allPoints.length,
        dateRange: {
          start: allPoints[0].timestamp,
          end: allPoints[allPoints.length - 1].timestamp,
        },
        totalComments: allPoints.filter((p) => p.type === 'comment').length,
        totalPosts: allPoints.filter((p) => p.type === 'post').length,
        uniqueSubreddits: subredditCounts.size,
        topSubreddits,
        gildedCount: gildedItems.length,
        accounts: [...accountSet],
      },
    };

    return { success: true, data };
  } catch (e) {
    return {
      success: false,
      error: `Reddit parse error: ${e instanceof Error ? e.message : String(e)}`,
    };
  }
}
