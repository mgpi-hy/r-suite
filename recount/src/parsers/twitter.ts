import type { DataPoint, ParseResult, PlatformData } from './types.ts';

interface TwitterTweet {
  tweet: {
    id_str: string;
    full_text: string;
    created_at: string;
    favorite_count: string;
    retweet_count: string;
    lang: string;
    source: string;
    entities?: {
      hashtags?: Array<{ text: string }>;
      urls?: Array<{ expanded_url: string }>;
      user_mentions?: Array<{ screen_name: string }>;
    };
    in_reply_to_screen_name?: string;
  };
}

/**
 * Parse Twitter archive .js files.
 * Handles filenames like tweets.js, tweets-part1.js, archive1_tweets.js, archive2_tweets.js.
 * Variable prefix can be window.YTD.tweets.part0, part1, etc.
 * Multiple archive files merge into one dataset.
 * Try/catch per-file so one bad file doesn't kill everything.
 */
export async function parseTwitter(files: File[]): Promise<ParseResult> {
  try {
    // Match any .js file containing "tweets" in the name
    const tweetFiles = files.filter(
      (f) => f.name.endsWith('.js') && /tweets/i.test(f.name)
    );

    if (tweetFiles.length === 0) {
      return { success: false, error: 'No Twitter tweet files found (expected tweets*.js or *_tweets.js)' };
    }

    const allPoints: DataPoint[] = [];
    const errors: string[] = [];
    const hashtagCounts = new Map<string, number>();

    for (const file of tweetFiles) {
      try {
        const text = await file.text();

        // Strip the window.YTD assignment prefix to get raw JSON
        // Handles: window.YTD.tweets.part0 = [...]
        //          window.YTD.tweets.part1 = [...]
        const jsonStart = text.indexOf('[');
        if (jsonStart === -1) {
          errors.push(`${file.name}: no JSON array found`);
          continue;
        }

        const jsonStr = text.slice(jsonStart);
        const tweets: TwitterTweet[] = JSON.parse(jsonStr);

        for (const item of tweets) {
          if (!item.tweet) continue;
          const t = item.tweet;
          // Twitter uses RFC 2822 date format: "Wed Oct 10 20:19:24 +0000 2018"
          const timestamp = new Date(t.created_at);
          if (isNaN(timestamp.getTime())) continue;

          const isReply = !!t.in_reply_to_screen_name;

          // Count hashtags
          if (t.entities?.hashtags) {
            for (const h of t.entities.hashtags) {
              const tag = h.text.toLowerCase();
              hashtagCounts.set(tag, (hashtagCounts.get(tag) ?? 0) + 1);
            }
          }

          allPoints.push({
            timestamp,
            platform: 'twitter',
            type: isReply ? 'comment' : 'post',
            content: t.full_text,
            metadata: {
              id: t.id_str,
              favoriteCount: parseInt(t.favorite_count, 10) || 0,
              retweetCount: parseInt(t.retweet_count, 10) || 0,
              lang: t.lang,
              source: t.source,
              hashtags: t.entities?.hashtags?.map((h) => h.text) ?? [],
              urls: t.entities?.urls?.map((u) => u.expanded_url) ?? [],
              mentions: t.entities?.user_mentions?.map((m) => m.screen_name) ?? [],
              replyTo: t.in_reply_to_screen_name ?? null,
            },
          });
        }
      } catch (fileErr) {
        errors.push(`${file.name}: ${fileErr instanceof Error ? fileErr.message : String(fileErr)}`);
      }
    }

    if (allPoints.length === 0) {
      const errDetail = errors.length > 0 ? ` (${errors.join('; ')})` : '';
      return { success: false, error: `No tweets found in archive files${errDetail}` };
    }

    allPoints.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());

    const topHashtags = [...hashtagCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 25)
      .map(([name, count]) => ({ name, count }));

    // Most liked tweets
    const topLiked = [...allPoints]
      .sort((a, b) => ((b.metadata?.favoriteCount as number) ?? 0) - ((a.metadata?.favoriteCount as number) ?? 0))
      .slice(0, 10);

    // Most retweeted
    const topRetweeted = [...allPoints]
      .sort((a, b) => ((b.metadata?.retweetCount as number) ?? 0) - ((a.metadata?.retweetCount as number) ?? 0))
      .slice(0, 10);

    const data: PlatformData = {
      platform: 'twitter',
      points: allPoints,
      stats: {
        totalItems: allPoints.length,
        dateRange: {
          start: allPoints[0].timestamp,
          end: allPoints[allPoints.length - 1].timestamp,
        },
        totalReplies: allPoints.filter((p) => p.type === 'comment').length,
        totalOriginal: allPoints.filter((p) => p.type === 'post').length,
        totalFavorites: allPoints.reduce(
          (sum, p) => sum + ((p.metadata?.favoriteCount as number) ?? 0),
          0
        ),
        totalRetweets: allPoints.reduce(
          (sum, p) => sum + ((p.metadata?.retweetCount as number) ?? 0),
          0
        ),
        topHashtags,
        topLiked: topLiked.map((p) => ({
          text: (p.content ?? '').slice(0, 140),
          favorites: (p.metadata?.favoriteCount as number) ?? 0,
          id: p.metadata?.id as string,
        })),
        topRetweeted: topRetweeted.map((p) => ({
          text: (p.content ?? '').slice(0, 140),
          retweets: (p.metadata?.retweetCount as number) ?? 0,
          id: p.metadata?.id as string,
        })),
        fileErrors: errors.length > 0 ? errors : undefined,
      },
    };

    return { success: true, data };
  } catch (e) {
    return {
      success: false,
      error: `Twitter parse error: ${e instanceof Error ? e.message : String(e)}`,
    };
  }
}
