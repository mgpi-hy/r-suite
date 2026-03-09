import type { DataPoint, ParseResult, PlatformData } from './types.ts';
import Papa from 'papaparse';

interface ChromeHistoryEntry {
  title: string;
  url: string;
  time_usec: number; // microseconds since epoch
  page_transition: string;
}

interface ChromeHistoryFile {
  'Browser History': ChromeHistoryEntry[];
}

interface YouTubeCommentRow {
  'Comment Create Timestamp': string;
  'Channel URL': string;
  'Comment Text': string;
  'Video URL': string;
}

/**
 * Parse Google Takeout exports.
 * Currently handles:
 * - Chrome BrowserHistory.json (Browser History array with microsecond timestamps)
 * - YouTube comments.csv
 *
 * More formats can be added as data becomes available.
 */
export async function parseGoogle(files: File[]): Promise<ParseResult> {
  try {
    const allPoints: DataPoint[] = [];

    // Chrome History
    const chromeFiles = files.filter(
      (f) => f.name.endsWith('.json') && /browser.?history/i.test(f.name)
    );

    for (const file of chromeFiles) {
      const text = await file.text();
      const parsed: ChromeHistoryFile = JSON.parse(text);
      const entries = parsed['Browser History'] ?? [];

      for (const entry of entries) {
        // Google uses microseconds since epoch
        const timestamp = new Date(entry.time_usec / 1000);
        if (isNaN(timestamp.getTime())) continue;

        allPoints.push({
          timestamp,
          platform: 'google',
          type: 'view',
          content: entry.title,
          metadata: {
            url: entry.url,
            pageTransition: entry.page_transition,
            source: 'chrome',
          },
        });
      }
    }

    // YouTube comments
    const ytCommentFiles = files.filter(
      (f) => f.name.endsWith('.csv') && /comments/i.test(f.name) &&
        (f.webkitRelativePath?.toLowerCase().includes('youtube') ?? false)
    );

    for (const file of ytCommentFiles) {
      const text = await file.text();
      const result = Papa.parse<YouTubeCommentRow>(text, { header: true, skipEmptyLines: true });

      for (const row of result.data) {
        const timestamp = new Date(row['Comment Create Timestamp']);
        if (isNaN(timestamp.getTime())) continue;

        allPoints.push({
          timestamp,
          platform: 'google',
          type: 'comment',
          content: row['Comment Text'],
          metadata: {
            videoUrl: row['Video URL'],
            channelUrl: row['Channel URL'],
            source: 'youtube',
          },
        });
      }
    }

    if (allPoints.length === 0) {
      return {
        success: false,
        error: 'No Google Takeout data found. Supported: Chrome BrowserHistory.json, YouTube comments.csv',
      };
    }

    allPoints.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());

    const sourceCounts = new Map<string, number>();
    for (const p of allPoints) {
      const source = (p.metadata?.source as string) ?? 'unknown';
      sourceCounts.set(source, (sourceCounts.get(source) ?? 0) + 1);
    }

    const data: PlatformData = {
      platform: 'google',
      points: allPoints,
      stats: {
        totalItems: allPoints.length,
        dateRange: {
          start: allPoints[0].timestamp,
          end: allPoints[allPoints.length - 1].timestamp,
        },
        sourceCounts: Object.fromEntries(sourceCounts),
      },
    };

    return { success: true, data };
  } catch (e) {
    return {
      success: false,
      error: `Google parse error: ${e instanceof Error ? e.message : String(e)}`,
    };
  }
}
