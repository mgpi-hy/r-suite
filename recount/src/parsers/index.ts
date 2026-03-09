export type { DataPoint, PlatformData, ParseResult } from './types.ts';
export { parseTwitter } from './twitter.ts';
export { parseReddit } from './reddit.ts';
export { parseSpotify } from './spotify.ts';
export { parseDiscord } from './discord.ts';
export { parseGoogle } from './google.ts';
export { parseChatGPT } from './chatgpt.ts';
export { parseClaude } from './claude.ts';
export { parseAmazon } from './amazon.ts';
export { parseTumblr } from './tumblr.ts';

import type { ParseResult } from './types.ts';
import { parseTwitter } from './twitter.ts';
import { parseReddit } from './reddit.ts';
import { parseSpotify } from './spotify.ts';
import { parseDiscord } from './discord.ts';
import { parseGoogle } from './google.ts';
import { parseChatGPT } from './chatgpt.ts';
import { parseClaude } from './claude.ts';
import { parseAmazon } from './amazon.ts';
import { parseTumblr } from './tumblr.ts';

export type Platform =
  | 'twitter'
  | 'reddit'
  | 'spotify'
  | 'discord'
  | 'google'
  | 'chatgpt'
  | 'claude'
  | 'amazon'
  | 'tumblr';

/**
 * Auto-detect which platform a set of files belongs to based on
 * file names, directory structure, and content signatures.
 */
export function detectPlatform(files: File[]): Platform | null {
  const names = files.map((f) => f.name.toLowerCase());
  const paths = files.map((f) => (f.webkitRelativePath ?? f.name).toLowerCase());

  // Twitter: tweets.js, tweets-part1.js, archive1_tweets.js, etc.
  if (names.some((n) => n.endsWith('.js') && /tweets/i.test(n))) {
    return 'twitter';
  }

  // Reddit: comments.csv or posts.csv
  if (names.some((n) => /^(comments|posts)\.csv$/.test(n))) {
    return 'reddit';
  }

  // Spotify: Streaming_History_Audio_*.json
  if (names.some((n) => /streaming.?history/i.test(n) && n.endsWith('.json'))) {
    return 'spotify';
  }

  // Discord: messages.json in channel directories
  if (names.some((n) => n === 'messages.json') && paths.some((p) => p.includes('messages'))) {
    return 'discord';
  }

  // Google Takeout: BrowserHistory.json or Takeout directory structure
  if (
    names.some((n) => /browser.?history/i.test(n)) ||
    paths.some((p) => p.includes('takeout'))
  ) {
    return 'google';
  }

  // ChatGPT: conversations.json (check path for chatgpt hints)
  if (
    names.some((n) => n === 'conversations.json') &&
    paths.some((p) => p.includes('chatgpt') || p.includes('openai'))
  ) {
    return 'chatgpt';
  }

  // Claude: conversations.json (check path for claude hints)
  if (
    names.some((n) => n === 'conversations.json') &&
    paths.some((p) => p.includes('claude') || p.includes('anthropic'))
  ) {
    return 'claude';
  }

  // If conversations.json exists without clear platform, try both
  if (names.some((n) => n === 'conversations.json')) {
    // Default to chatgpt since it's more common; user can override
    return 'chatgpt';
  }

  // Amazon: order*.csv
  if (names.some((n) => /order/i.test(n) && n.endsWith('.csv'))) {
    return 'amazon';
  }

  // Tumblr: posts.json in tumblr-like paths
  if (
    names.some((n) => n === 'posts.json') &&
    paths.some((p) => p.includes('tumblr'))
  ) {
    return 'tumblr';
  }

  return null;
}

const PARSERS: Record<Platform, (files: File[]) => Promise<ParseResult>> = {
  twitter: parseTwitter,
  reddit: parseReddit,
  spotify: parseSpotify,
  discord: parseDiscord,
  google: parseGoogle,
  chatgpt: parseChatGPT,
  claude: parseClaude,
  amazon: parseAmazon,
  tumblr: parseTumblr,
};

/**
 * Parse files for a given platform.
 */
export async function parseForPlatform(
  platform: Platform,
  files: File[]
): Promise<ParseResult> {
  const parser = PARSERS[platform];
  if (!parser) {
    return { success: false, error: `Unknown platform: ${platform}` };
  }
  return parser(files);
}
