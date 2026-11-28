import type { DataPoint, ParseResult, PlatformData } from './types.ts';

interface TumblrPost {
  id: number | string;
  type: string;
  date?: string;
  timestamp?: number;
  tags: string[];
  body?: string;
  title?: string;
  caption?: string;
  source_url?: string;
}

/**
 * Parse Tumblr data export.
 * Tumblr exports come as a zip with HTML and/or JSON.
 * This handles the JSON posts format if available.
 *
 * Supports post arrays, { posts: [...] }, and API { response: { posts: [...] } }.
 * HTML-only blog exports are not supported.
 */
export async function parseTumblr(files: File[]): Promise<ParseResult> {
  try {
    const postFiles = files.filter(
      (f) => /\.json$/i.test(f.name) && /posts/i.test(f.name)
    );

    if (postFiles.length === 0) {
      return {
        success: false,
        error: 'No Tumblr posts JSON found. Tumblr exports vary in format; JSON posts expected.',
      };
    }

    const allPoints: DataPoint[] = [];

    for (const file of postFiles) {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const posts: TumblrPost[] = Array.isArray(parsed) ? parsed : parsed?.posts ?? parsed?.response?.posts;
      if (!Array.isArray(posts)) continue;

      for (const post of posts) {
        if (!post || typeof post !== 'object') continue;
        const timestamp = typeof post.timestamp === 'number' && Number.isFinite(post.timestamp)
          ? new Date(post.timestamp * 1000)
          : new Date(post.date ?? '');
        if (isNaN(timestamp.getTime())) continue;

        const content = [post.body, post.title, post.caption].find(value => typeof value === 'string' && value.length > 0) ?? '';

        allPoints.push({
          timestamp,
          platform: 'tumblr',
          type: 'post',
          content,
          metadata: {
            id: post.id,
            postType: post.type,
            tags: post.tags,
            sourceUrl: post.source_url,
          },
        });
      }
    }

    if (allPoints.length === 0) {
      return { success: false, error: 'No Tumblr posts found in export' };
    }

    allPoints.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());

    const data: PlatformData = {
      platform: 'tumblr',
      points: allPoints,
      stats: {
        totalItems: allPoints.length,
        dateRange: {
          start: allPoints[0].timestamp,
          end: allPoints[allPoints.length - 1].timestamp,
        },
      },
    };

    return { success: true, data };
  } catch (e) {
    return {
      success: false,
      error: `Tumblr parse error: ${e instanceof Error ? e.message : String(e)}`,
    };
  }
}
