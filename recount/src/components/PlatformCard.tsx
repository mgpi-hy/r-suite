import type { PlatformData } from '../parsers/index.ts';

interface PlatformCardProps {
  data: PlatformData;
}

function formatDate(date: Date): string {
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function formatNumber(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toString();
}

const PLATFORM_COLORS: Record<string, string> = {
  twitter: 'border-pine',
  reddit: 'border-rust',
  spotify: 'border-sage',
  discord: 'border-slate',
  google: 'border-sand',
  chatgpt: 'border-sage',
  claude: 'border-rust',
  amazon: 'border-sand',
  tumblr: 'border-slate',
};

function getHeadlineStat(data: PlatformData): string | null {
  const s = data.stats;
  switch (data.platform) {
    case 'spotify': {
      const topArtists = s.topArtists as { name: string; count: number }[] | undefined;
      const hours = typeof s.totalHoursListened === 'number' ? s.totalHoursListened : 0;
      const parts: string[] = [];
      if (hours > 0) parts.push(`${hours.toLocaleString()}h listened`);
      if (topArtists && topArtists.length > 0) parts.push(`#1: ${topArtists[0].name}`);
      return parts.join(' // ') || null;
    }
    case 'reddit': {
      const topSubs = s.topSubreddits as { name: string; count: number }[] | undefined;
      const accounts = s.accounts as string[] | undefined;
      const parts: string[] = [];
      if (topSubs && topSubs.length > 0) parts.push(`top: r/${topSubs[0].name}`);
      if (accounts && accounts.length > 1) parts.push(`${accounts.length} accounts`);
      return parts.join(' // ') || null;
    }
    case 'twitter': {
      const topHashtags = s.topHashtags as { name: string; count: number }[] | undefined;
      const parts: string[] = [];
      if (typeof s.totalFavorites === 'number' && s.totalFavorites > 0)
        parts.push(`${formatNumber(s.totalFavorites)} faves`);
      if (topHashtags && topHashtags.length > 0)
        parts.push(`#${topHashtags[0].name}`);
      return parts.join(' // ') || null;
    }
    case 'discord': {
      const topChannels = s.topChannels as { name: string; count: number }[] | undefined;
      if (topChannels && topChannels.length > 0) return `top: #${topChannels[0].name}`;
      return null;
    }
    case 'chatgpt': {
      const avg = s.avgConversationLength as number | undefined;
      if (avg) return `avg conv: ${avg} msgs`;
      return null;
    }
    case 'claude': {
      const avg = s.avgConversationLength as number | undefined;
      if (avg) return `avg conv: ${avg} msgs`;
      return null;
    }
    default:
      return null;
  }
}

export default function PlatformCard({ data }: PlatformCardProps) {
  const borderColor = PLATFORM_COLORS[data.platform] ?? 'border-border';

  const extraStats: { label: string; value: string }[] = [];
  const s = data.stats;

  if (typeof s.totalComments === 'number')
    extraStats.push({ label: 'comments', value: formatNumber(s.totalComments) });
  if (typeof s.totalPosts === 'number')
    extraStats.push({ label: 'posts', value: formatNumber(s.totalPosts) });
  if (typeof s.totalReplies === 'number')
    extraStats.push({ label: 'replies', value: formatNumber(s.totalReplies) });
  if (typeof s.totalOriginal === 'number')
    extraStats.push({ label: 'original', value: formatNumber(s.totalOriginal) });
  if (typeof s.totalHoursListened === 'number')
    extraStats.push({ label: 'hours', value: s.totalHoursListened.toLocaleString() });
  if (typeof s.uniqueArtists === 'number')
    extraStats.push({ label: 'artists', value: formatNumber(s.uniqueArtists) });
  if (typeof s.uniqueTracks === 'number')
    extraStats.push({ label: 'tracks', value: formatNumber(s.uniqueTracks) });
  if (typeof s.uniqueSubreddits === 'number')
    extraStats.push({ label: 'subreddits', value: formatNumber(s.uniqueSubreddits) });
  if (typeof s.uniqueChannels === 'number')
    extraStats.push({ label: 'channels', value: formatNumber(s.uniqueChannels) });
  if (typeof s.totalConversations === 'number')
    extraStats.push({ label: 'conversations', value: formatNumber(s.totalConversations) });
  if (typeof s.userMessages === 'number')
    extraStats.push({ label: 'user msgs', value: formatNumber(s.userMessages) });
  if (typeof s.humanMessages === 'number')
    extraStats.push({ label: 'user msgs', value: formatNumber(s.humanMessages) });
  if (typeof s.assistantMessages === 'number')
    extraStats.push({ label: 'assistant msgs', value: formatNumber(s.assistantMessages) });
  if (typeof s.totalFavorites === 'number' && s.totalFavorites > 0)
    extraStats.push({ label: 'total faves', value: formatNumber(s.totalFavorites) });
  if (typeof s.totalRetweets === 'number' && s.totalRetweets > 0)
    extraStats.push({ label: 'total RTs', value: formatNumber(s.totalRetweets) });
  if (typeof s.gildedCount === 'number' && s.gildedCount > 0)
    extraStats.push({ label: 'gilded', value: formatNumber(s.gildedCount) });

  const headline = getHeadlineStat(data);

  return (
    <div className={`border-l-2 ${borderColor} bg-bg-secondary p-4`}>
      <div className="flex items-baseline justify-between mb-1">
        <h3 className="text-fg-bright text-sm uppercase tracking-widest font-semibold">
          {data.platform}
        </h3>
        <span className="text-pine text-lg font-bold">
          {formatNumber(data.stats.totalItems)}
        </span>
      </div>

      {headline && (
        <div className="text-xs text-pine-dim mb-2 truncate" title={headline}>
          {headline}
        </div>
      )}

      <div className="text-xs text-fg-dim mb-3">
        {formatDate(data.stats.dateRange.start)} &mdash;{' '}
        {formatDate(data.stats.dateRange.end)}
      </div>

      {extraStats.length > 0 && (
        <div className="grid grid-cols-2 gap-x-4 gap-y-1">
          {extraStats.map((stat, i) => (
            <div key={`${stat.label}-${i}`} className="flex justify-between text-xs">
              <span className="text-fg-dim">{stat.label}</span>
              <span className="text-fg">{stat.value}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
