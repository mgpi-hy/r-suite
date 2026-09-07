import { useMemo, useState } from 'react';
import Papa from 'papaparse';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  AreaChart,
  Area,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import type { PlatformData, DataPoint } from '../parsers/index.ts';
import PlatformCard from './PlatformCard.tsx';

interface DashboardProps {
  datasets: PlatformData[];
}

// ── Color palette ──────────────────────────────────────────────────────────────

const COLORS = {
  cyan: 'var(--color-cyan)',
  blood: 'var(--color-blood)',
  amber: 'var(--color-amber)',
  ice: 'var(--color-sage)',
  rust: 'var(--color-rust)',
  deepPine: 'var(--color-border)',
  gray: 'var(--color-fg-dim)',
  bg: 'var(--color-bg)',
  bgSecondary: 'var(--color-bg-secondary)',
  text: 'var(--color-fg)',
  dim: 'var(--color-fg-dim)',
  border: 'var(--color-border)',
};

const PLATFORM_CHART_COLORS: Record<string, string> = {
  twitter: COLORS.cyan,
  reddit: COLORS.blood,
  spotify: COLORS.ice,
  discord: COLORS.gray,
  google: COLORS.amber,
  chatgpt: COLORS.ice,
  claude: COLORS.rust,
  amazon: COLORS.amber,
  tumblr: COLORS.gray,
};

// For reddit accounts, give them distinct colors
const REDDIT_ACCOUNT_COLORS: Record<string, string> = {
  chessebel: COLORS.blood,
  narporn: COLORS.amber,
};

const tooltipStyle = {
  backgroundColor: 'var(--color-bg-secondary)',
  border: '1px solid var(--color-border)',
  borderRadius: 0,
  color: 'var(--color-fg)',
  fontSize: 12,
  fontFamily: "'JetBrains Mono', 'IBM Plex Mono', monospace",
};

const axisTickStyle = { fill: COLORS.dim, fontSize: 10, fontFamily: "'JetBrains Mono', 'IBM Plex Mono', monospace" };
const axisLineStyle = { stroke: COLORS.border };
const gridStyle = { strokeDasharray: '3 3', stroke: COLORS.border };

// ── Utility functions ──────────────────────────────────────────────────────────

function groupByDay(points: DataPoint[]): Map<string, number> {
  const days = new Map<string, number>();
  for (const p of points) {
    const key = p.timestamp.toISOString().slice(0, 10);
    days.set(key, (days.get(key) ?? 0) + 1);
  }
  return days;
}

function groupByMonth(points: DataPoint[]): Map<string, Record<string, number>> {
  const months = new Map<string, Record<string, number>>();
  for (const p of points) {
    const key = p.timestamp.toISOString().slice(0, 7);
    if (!months.has(key)) months.set(key, {});
    const bucket = months.get(key)!;
    bucket[p.platform] = (bucket[p.platform] ?? 0) + 1;
  }
  return months;
}

function groupByHour(points: DataPoint[]): { hour: string; count: number }[] {
  const hours = new Array(24).fill(0) as number[];
  for (const p of points) {
    hours[p.timestamp.getHours()]++;
  }
  return hours.map((count, i) => ({
    hour: i.toString().padStart(2, '0'),
    count,
  }));
}

function groupByMonthFlat(points: DataPoint[]): { month: string; count: number }[] {
  const months = new Map<string, number>();
  for (const p of points) {
    const key = p.timestamp.toISOString().slice(0, 7);
    months.set(key, (months.get(key) ?? 0) + 1);
  }
  return [...months.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, count]) => ({ month, count }));
}

function getWordFrequency(points: DataPoint[], limit: number = 30): { word: string; count: number }[] {
  const stopWords = new Set([
    'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for',
    'of', 'with', 'by', 'from', 'is', 'it', 'that', 'this', 'was', 'are',
    'be', 'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would',
    'could', 'should', 'may', 'might', 'not', 'no', 'so', 'if', 'my',
    'me', 'i', 'you', 'your', 'we', 'they', 'them', 'he', 'she', 'his',
    'her', 'its', 'our', 'their', 'just', 'like', 'can', 'get', 'got',
    'been', 'about', 'up', 'out', 'one', 'all', 'what', 'when', 'how',
    'more', 'some', 'than', 'also', 'into', 'very', 'then', 'there',
    'here', 'only', 'much', 'dont', 'im', 'its', 'as', 'am', 'even',
    'really', 'know', 'think', 'thing', 'things', 'way', 'make', 'well',
    'still', 'going', 'want', 'see', 'say', 'said', 'too', 'people',
  ]);

  const counts = new Map<string, number>();
  for (const p of points) {
    if (!p.content) continue;
    const words = p.content
      .toLowerCase()
      .replace(/https?:\/\/\S+/g, '')
      .replace(/[^a-z0-9\s]/g, '')
      .split(/\s+/)
      .filter((w) => w.length > 2 && !stopWords.has(w));

    for (const word of words) {
      counts.set(word, (counts.get(word) ?? 0) + 1);
    }
  }

  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([word, count]) => ({ word, count }));
}

function buildHeatmapData(dayMap: Map<string, number>): { date: string; count: number; dayOfWeek: number; week: number }[] {
  const now = new Date();
  const data: { date: string; count: number; dayOfWeek: number; week: number }[] = [];

  for (let w = 51; w >= 0; w--) {
    for (let d = 0; d < 7; d++) {
      const date = new Date(now);
      date.setDate(date.getDate() - (w * 7 + (6 - d)));
      const key = date.toISOString().slice(0, 10);
      data.push({
        date: key,
        count: dayMap.get(key) ?? 0,
        dayOfWeek: d,
        week: 51 - w,
      });
    }
  }
  return data;
}

function formatNumber(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toLocaleString();
}

function formatDate(date: Date): string {
  return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

function getMostActiveDay(dayMap: Map<string, number>): { date: string; count: number } | null {
  let best: { date: string; count: number } | null = null;
  for (const [date, count] of dayMap) {
    if (!best || count > best.count) best = { date, count };
  }
  return best;
}

// ── Section wrapper ────────────────────────────────────────────────────────────

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-10">
      <h2 className="text-fg-bright text-xs uppercase tracking-widest mb-4 font-semibold">
        {title}
      </h2>
      {children}
    </section>
  );
}

function ChartBox({ children, height = 280 }: { children: React.ReactNode; height?: number }) {
  return (
    <div className="bg-bg-secondary border border-border p-4" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        {children as React.ReactElement}
      </ResponsiveContainer>
    </div>
  );
}

// ── Collapsible platform section ───────────────────────────────────────────────

function PlatformSection({ title, color, children }: { title: string; color: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(true);
  return (
    <section className="mb-8">
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-3 mb-4 cursor-pointer group w-full text-left"
      >
        <div className="w-3 h-3" style={{ backgroundColor: color }} />
        <h2 className="text-fg-bright text-xs uppercase tracking-widest font-semibold group-hover:text-pine transition-colors">
          {title}
        </h2>
        <span className="text-fg-dim text-xs ml-auto">
          {open ? '[ collapse ]' : '[ expand ]'}
        </span>
      </button>
      {open && <div className="space-y-6">{children}</div>}
    </section>
  );
}

// ── Heatmap cell ───────────────────────────────────────────────────────────────

function HeatmapCell({ count, date }: { count: number; date: string }) {
  let bg = 'bg-bg-secondary';
  if (count > 0) bg = 'bg-pine-dim/40';
  if (count > 5) bg = 'bg-pine-dim/70';
  if (count > 15) bg = 'bg-pine/80';
  if (count > 30) bg = 'bg-pine-bright';

  return (
    <div
      className={`w-2.5 h-2.5 ${bg}`}
      title={`${date}: ${count} items`}
    />
  );
}

// ── Stat row helper ────────────────────────────────────────────────────────────

function StatRow({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex justify-between text-xs py-0.5">
      <span className="text-fg-dim">{label}</span>
      <span className="text-fg">{typeof value === 'number' ? formatNumber(value) : value}</span>
    </div>
  );
}

// ── Spotify section ────────────────────────────────────────────────────────────

function SpotifySection({ data }: { data: PlatformData }) {
  const s = data.stats;
  const topArtists = (s.topArtists as { name: string; count: number }[] | undefined)?.slice(0, 10) ?? [];
  const topTracks = (s.topTracks as { name: string; count: number }[] | undefined)?.slice(0, 10) ?? [];

  const topAlbums = useMemo(() => {
    const albumCounts = new Map<string, number>();
    for (const p of data.points) {
      const album = p.metadata?.album as string | undefined;
      if (album) albumCounts.set(album, (albumCounts.get(album) ?? 0) + 1);
    }
    return [...albumCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([name, count]) => ({ name, count }));
  }, [data.points]);

  const monthlyHours = useMemo(() => {
    const months = new Map<string, number>();
    for (const p of data.points) {
      const key = p.timestamp.toISOString().slice(0, 7);
      const ms = (p.metadata?.msPlayed as number) ?? 0;
      months.set(key, (months.get(key) ?? 0) + ms);
    }
    return [...months.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, ms]) => ({ month, hours: Math.round(ms / 3_600_000 * 10) / 10 }));
  }, [data.points]);

  const hourOfDay = useMemo(() => groupByHour(data.points), [data.points]);

  const shuffleRate = useMemo(() => {
    let shuffled = 0;
    let total = 0;
    for (const p of data.points) {
      total++;
      if (p.metadata?.shuffle) shuffled++;
    }
    return total > 0 ? Math.round((shuffled / total) * 100) : 0;
  }, [data.points]);

  const mostListenedDay = useMemo(() => {
    const dayMs = new Map<string, number>();
    for (const p of data.points) {
      const key = p.timestamp.toISOString().slice(0, 10);
      dayMs.set(key, (dayMs.get(key) ?? 0) + ((p.metadata?.msPlayed as number) ?? 0));
    }
    let best: { date: string; hours: number } | null = null;
    for (const [date, ms] of dayMs) {
      const hours = Math.round(ms / 3_600_000 * 10) / 10;
      if (!best || hours > best.hours) best = { date, hours };
    }
    return best;
  }, [data.points]);

  return (
    <PlatformSection title="spotify" color={COLORS.ice}>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-bg-secondary border border-border p-3">
          <StatRow label="total hours" value={typeof s.totalHoursListened === 'number' ? s.totalHoursListened.toLocaleString() : '0'} />
          <StatRow label="unique artists" value={typeof s.uniqueArtists === 'number' ? s.uniqueArtists : 0} />
          <StatRow label="unique tracks" value={typeof s.uniqueTracks === 'number' ? s.uniqueTracks : 0} />
          <StatRow label="shuffle rate" value={`${shuffleRate}%`} />
          {mostListenedDay && (
            <StatRow label="biggest day" value={`${mostListenedDay.date} (${mostListenedDay.hours}h)`} />
          )}
        </div>
        <div className="bg-bg-secondary border border-border p-3 col-span-1 md:col-span-3">
          <div className="text-xs text-amber font-bold uppercase tracking-widest mb-2">top 10 artists</div>
          {topArtists.map((a, i) => (
            <div key={a.name} className="flex justify-between text-xs py-0.5">
              <span className="text-fg truncate mr-2">{i + 1}. {a.name}</span>
              <span className="text-pine-dim flex-shrink-0">{formatNumber(a.count)}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <div className="text-xs text-amber font-bold uppercase tracking-widest mb-2">top 10 tracks</div>
          <div className="bg-bg-secondary border border-border p-3">
            {topTracks.map((t, i) => (
              <div key={t.name} className="flex justify-between text-xs py-0.5">
                <span className="text-fg truncate mr-2">{i + 1}. {t.name}</span>
                <span className="text-pine-dim flex-shrink-0">{formatNumber(t.count)}</span>
              </div>
            ))}
          </div>
        </div>
        <div>
          <div className="text-xs text-amber font-bold uppercase tracking-widest mb-2">top 10 albums</div>
          <div className="bg-bg-secondary border border-border p-3">
            {topAlbums.map((a, i) => (
              <div key={a.name} className="flex justify-between text-xs py-0.5">
                <span className="text-fg truncate mr-2">{i + 1}. {a.name}</span>
                <span className="text-pine-dim flex-shrink-0">{formatNumber(a.count)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="text-xs text-amber font-bold uppercase tracking-widest mb-2">listening hours by month</div>
      <ChartBox height={250}>
        <AreaChart data={monthlyHours}>
          <CartesianGrid {...gridStyle} />
          <XAxis dataKey="month" tick={axisTickStyle} tickLine={axisLineStyle} axisLine={axisLineStyle} />
          <YAxis tick={axisTickStyle} tickLine={axisLineStyle} axisLine={axisLineStyle} />
          <Tooltip contentStyle={tooltipStyle} />
          <Area type="monotone" dataKey="hours" fill={COLORS.ice} stroke={COLORS.ice} fillOpacity={0.4} />
        </AreaChart>
      </ChartBox>

      <div className="text-xs text-amber font-bold uppercase tracking-widest mb-2">listening by time of day</div>
      <ChartBox height={200}>
        <BarChart data={hourOfDay}>
          <CartesianGrid {...gridStyle} />
          <XAxis dataKey="hour" tick={axisTickStyle} tickLine={axisLineStyle} axisLine={axisLineStyle} />
          <YAxis tick={axisTickStyle} tickLine={axisLineStyle} axisLine={axisLineStyle} />
          <Tooltip contentStyle={tooltipStyle} />
          <Bar dataKey="count" fill={COLORS.ice} />
        </BarChart>
      </ChartBox>
    </PlatformSection>
  );
}

// ── Twitter section ────────────────────────────────────────────────────────────

function TwitterSection({ data }: { data: PlatformData }) {
  const s = data.stats;
  const monthlyData = useMemo(() => groupByMonthFlat(data.points), [data.points]);
  const hourData = useMemo(() => groupByHour(data.points), [data.points]);

  const topHashtags = (s.topHashtags as { name: string; count: number }[] | undefined)?.slice(0, 15) ?? [];
  const topLiked = (s.topLiked as { text: string; favorites: number; id: string }[] | undefined)?.slice(0, 5) ?? [];
  const topRetweeted = (s.topRetweeted as { text: string; retweets: number; id: string }[] | undefined)?.slice(0, 5) ?? [];

  const replyRatio = useMemo(() => {
    const replies = typeof s.totalReplies === 'number' ? s.totalReplies : 0;
    const original = typeof s.totalOriginal === 'number' ? s.totalOriginal : 0;
    const total = replies + original;
    return total > 0 ? Math.round((replies / total) * 100) : 0;
  }, [s.totalReplies, s.totalOriginal]);

  return (
    <PlatformSection title="twitter" color={COLORS.cyan}>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-bg-secondary border border-border p-3">
          <StatRow label="total tweets" value={s.totalItems} />
          <StatRow label="original" value={typeof s.totalOriginal === 'number' ? s.totalOriginal : 0} />
          <StatRow label="replies" value={typeof s.totalReplies === 'number' ? s.totalReplies : 0} />
          <StatRow label="reply ratio" value={`${replyRatio}%`} />
          <StatRow label="total faves" value={typeof s.totalFavorites === 'number' ? s.totalFavorites : 0} />
          <StatRow label="total RTs" value={typeof s.totalRetweets === 'number' ? s.totalRetweets : 0} />
        </div>
        <div className="bg-bg-secondary border border-border p-3 col-span-1 md:col-span-3">
          <div className="text-xs text-amber font-bold uppercase tracking-widest mb-2">top hashtags</div>
          <div className="flex flex-wrap gap-2">
            {topHashtags.map((h) => (
              <span key={h.name} className="text-xs text-pine border border-border px-2 py-0.5">
                #{h.name} <span className="text-fg-dim">({h.count})</span>
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="text-xs text-amber font-bold uppercase tracking-widest mb-2">tweets per month</div>
      <ChartBox height={250}>
        <BarChart data={monthlyData}>
          <CartesianGrid {...gridStyle} />
          <XAxis dataKey="month" tick={axisTickStyle} tickLine={axisLineStyle} axisLine={axisLineStyle} />
          <YAxis tick={axisTickStyle} tickLine={axisLineStyle} axisLine={axisLineStyle} />
          <Tooltip contentStyle={tooltipStyle} />
          <Bar dataKey="count" fill={COLORS.cyan} />
        </BarChart>
      </ChartBox>

      <div className="text-xs text-amber font-bold uppercase tracking-widest mb-2">posting by hour of day</div>
      <ChartBox height={200}>
        <BarChart data={hourData}>
          <CartesianGrid {...gridStyle} />
          <XAxis dataKey="hour" tick={axisTickStyle} tickLine={axisLineStyle} axisLine={axisLineStyle} />
          <YAxis tick={axisTickStyle} tickLine={axisLineStyle} axisLine={axisLineStyle} />
          <Tooltip contentStyle={tooltipStyle} />
          <Bar dataKey="count" fill={COLORS.cyan} />
        </BarChart>
      </ChartBox>

      {topLiked.length > 0 && (
        <div>
          <div className="text-xs text-amber font-bold uppercase tracking-widest mb-2">most liked tweets</div>
          <div className="bg-bg-secondary border border-border p-3 space-y-2">
            {topLiked.map((t, i) => (
              <div key={t.id || i} className="text-xs">
                <span className="text-amber mr-2">{formatNumber(t.favorites)} faves</span>
                <span className="text-fg">{t.text}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {topRetweeted.length > 0 && (
        <div>
          <div className="text-xs text-amber font-bold uppercase tracking-widest mb-2">most retweeted</div>
          <div className="bg-bg-secondary border border-border p-3 space-y-2">
            {topRetweeted.map((t, i) => (
              <div key={t.id || i} className="text-xs">
                <span className="text-amber mr-2">{formatNumber(t.retweets)} RTs</span>
                <span className="text-fg">{t.text}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </PlatformSection>
  );
}

// ── Reddit section ─────────────────────────────────────────────────────────────

function RedditSection({ data }: { data: PlatformData }) {
  const s = data.stats;
  const topSubreddits = (s.topSubreddits as { name: string; count: number }[] | undefined)?.slice(0, 10) ?? [];
  const accounts = (s.accounts as string[] | undefined) ?? [];

  const monthlyData = useMemo(() => groupByMonthFlat(data.points), [data.points]);

  // By-account monthly breakdown if there are multiple accounts
  const accountMonthly = useMemo(() => {
    if (accounts.length <= 1) return null;
    const months = new Map<string, Record<string, number>>();
    for (const p of data.points) {
      const key = p.timestamp.toISOString().slice(0, 7);
      const account = (p.metadata?.account as string) ?? 'unknown';
      if (!months.has(key)) months.set(key, {});
      const bucket = months.get(key)!;
      bucket[account] = (bucket[account] ?? 0) + 1;
    }
    return [...months.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, counts]) => ({ month, ...counts }));
  }, [data.points, accounts]);

  const longestComments = useMemo(() => {
    return [...data.points]
      .filter((p) => p.type === 'comment' && p.content)
      .sort((a, b) => (b.content?.length ?? 0) - (a.content?.length ?? 0))
      .slice(0, 5)
      .map((p) => ({
        subreddit: (p.metadata?.subreddit as string) ?? '?',
        length: p.content?.length ?? 0,
        preview: (p.content ?? '').slice(0, 120),
      }));
  }, [data.points]);

  const postVsComment = useMemo(() => {
    const posts = typeof s.totalPosts === 'number' ? s.totalPosts : 0;
    const comments = typeof s.totalComments === 'number' ? s.totalComments : 0;
    const total = posts + comments;
    return total > 0 ? Math.round((posts / total) * 100) : 0;
  }, [s.totalPosts, s.totalComments]);

  return (
    <PlatformSection title="reddit" color={COLORS.blood}>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-bg-secondary border border-border p-3">
          <StatRow label="total items" value={s.totalItems} />
          <StatRow label="posts" value={typeof s.totalPosts === 'number' ? s.totalPosts : 0} />
          <StatRow label="comments" value={typeof s.totalComments === 'number' ? s.totalComments : 0} />
          <StatRow label="post ratio" value={`${postVsComment}%`} />
          <StatRow label="subreddits" value={typeof s.uniqueSubreddits === 'number' ? s.uniqueSubreddits : 0} />
          {typeof s.gildedCount === 'number' && s.gildedCount > 0 && (
            <StatRow label="gilded" value={s.gildedCount} />
          )}
          {accounts.length > 1 && (
            <StatRow label="accounts" value={accounts.join(', ')} />
          )}
        </div>
        <div className="bg-bg-secondary border border-border p-3 col-span-1 md:col-span-3">
          <div className="text-xs text-amber font-bold uppercase tracking-widest mb-2">top subreddits</div>
          <ChartBox height={200}>
            <BarChart data={topSubreddits} layout="vertical">
              <CartesianGrid {...gridStyle} />
              <XAxis type="number" tick={axisTickStyle} tickLine={axisLineStyle} axisLine={axisLineStyle} />
              <YAxis dataKey="name" type="category" tick={axisTickStyle} tickLine={axisLineStyle} axisLine={axisLineStyle} width={120} />
              <Tooltip contentStyle={tooltipStyle} />
              <Bar dataKey="count" fill={COLORS.blood} />
            </BarChart>
          </ChartBox>
        </div>
      </div>

      <div className="text-xs text-amber font-bold uppercase tracking-widest mb-2">
        {accounts.length > 1 ? 'activity per month by account' : 'comments per month'}
      </div>
      <ChartBox height={250}>
        {accounts.length > 1 && accountMonthly ? (
          <AreaChart data={accountMonthly}>
            <CartesianGrid {...gridStyle} />
            <XAxis dataKey="month" tick={axisTickStyle} tickLine={axisLineStyle} axisLine={axisLineStyle} />
            <YAxis tick={axisTickStyle} tickLine={axisLineStyle} axisLine={axisLineStyle} />
            <Tooltip contentStyle={tooltipStyle} />
            {accounts.map((acct) => (
              <Area
                key={acct}
                type="monotone"
                dataKey={acct}
                stackId="1"
                fill={REDDIT_ACCOUNT_COLORS[acct] ?? COLORS.gray}
                stroke={REDDIT_ACCOUNT_COLORS[acct] ?? COLORS.gray}
                fillOpacity={0.6}
              />
            ))}
          </AreaChart>
        ) : (
          <BarChart data={monthlyData}>
            <CartesianGrid {...gridStyle} />
            <XAxis dataKey="month" tick={axisTickStyle} tickLine={axisLineStyle} axisLine={axisLineStyle} />
            <YAxis tick={axisTickStyle} tickLine={axisLineStyle} axisLine={axisLineStyle} />
            <Tooltip contentStyle={tooltipStyle} />
            <Bar dataKey="count" fill={COLORS.blood} />
          </BarChart>
        )}
      </ChartBox>

      {longestComments.length > 0 && (
        <div>
          <div className="text-xs text-amber font-bold uppercase tracking-widest mb-2">longest comments</div>
          <div className="bg-bg-secondary border border-border p-3 space-y-2">
            {longestComments.map((c, i) => (
              <div key={i} className="text-xs">
                <span className="text-rust mr-2">r/{c.subreddit}</span>
                <span className="text-fg-dim mr-2">({formatNumber(c.length)} chars)</span>
                <span className="text-fg">{c.preview}...</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </PlatformSection>
  );
}

// ── Discord section ────────────────────────────────────────────────────────────

function DiscordSection({ data }: { data: PlatformData }) {
  const s = data.stats;
  const topChannels = (s.topChannels as { name: string; count: number }[] | undefined)?.slice(0, 10) ?? [];
  const monthlyData = useMemo(() => groupByMonthFlat(data.points), [data.points]);
  const hourData = useMemo(() => groupByHour(data.points), [data.points]);

  return (
    <PlatformSection title="discord" color={COLORS.gray}>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-bg-secondary border border-border p-3">
          <StatRow label="total messages" value={s.totalItems} />
          <StatRow label="channels" value={typeof s.uniqueChannels === 'number' ? s.uniqueChannels : 0} />
          <StatRow label="w/ attachments" value={typeof s.messagesWithAttachments === 'number' ? s.messagesWithAttachments : 0} />
        </div>
        <div className="bg-bg-secondary border border-border p-3 col-span-1 md:col-span-3">
          <div className="text-xs text-amber font-bold uppercase tracking-widest mb-2">messages per channel (top 10)</div>
          <ChartBox height={200}>
            <BarChart data={topChannels} layout="vertical">
              <CartesianGrid {...gridStyle} />
              <XAxis type="number" tick={axisTickStyle} tickLine={axisLineStyle} axisLine={axisLineStyle} />
              <YAxis dataKey="name" type="category" tick={axisTickStyle} tickLine={axisLineStyle} axisLine={axisLineStyle} width={120} />
              <Tooltip contentStyle={tooltipStyle} />
              <Bar dataKey="count" fill={COLORS.gray} />
            </BarChart>
          </ChartBox>
        </div>
      </div>

      <div className="text-xs text-amber font-bold uppercase tracking-widest mb-2">messages per month</div>
      <ChartBox height={250}>
        <BarChart data={monthlyData}>
          <CartesianGrid {...gridStyle} />
          <XAxis dataKey="month" tick={axisTickStyle} tickLine={axisLineStyle} axisLine={axisLineStyle} />
          <YAxis tick={axisTickStyle} tickLine={axisLineStyle} axisLine={axisLineStyle} />
          <Tooltip contentStyle={tooltipStyle} />
          <Bar dataKey="count" fill={COLORS.gray} />
        </BarChart>
      </ChartBox>

      <div className="text-xs text-amber font-bold uppercase tracking-widest mb-2">most active hours</div>
      <ChartBox height={200}>
        <BarChart data={hourData}>
          <CartesianGrid {...gridStyle} />
          <XAxis dataKey="hour" tick={axisTickStyle} tickLine={axisLineStyle} axisLine={axisLineStyle} />
          <YAxis tick={axisTickStyle} tickLine={axisLineStyle} axisLine={axisLineStyle} />
          <Tooltip contentStyle={tooltipStyle} />
          <Bar dataKey="count" fill={COLORS.gray} />
        </BarChart>
      </ChartBox>
    </PlatformSection>
  );
}

// ── ChatGPT section ────────────────────────────────────────────────────────────

function ChatGPTSection({ data }: { data: PlatformData }) {
  const s = data.stats;
  const monthlyData = useMemo(() => groupByMonthFlat(data.points), [data.points]);

  const roleBreakdown = useMemo(() => {
    const user = typeof s.userMessages === 'number' ? s.userMessages : 0;
    const assistant = typeof s.assistantMessages === 'number' ? s.assistantMessages : 0;
    return [
      { name: 'user', value: user },
      { name: 'assistant', value: assistant },
    ];
  }, [s.userMessages, s.assistantMessages]);

  return (
    <PlatformSection title="chatgpt" color={COLORS.ice}>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-bg-secondary border border-border p-3">
          <StatRow label="total messages" value={s.totalItems} />
          <StatRow label="conversations" value={typeof s.totalConversations === 'number' ? s.totalConversations : 0} />
          <StatRow label="user msgs" value={typeof s.userMessages === 'number' ? s.userMessages : 0} />
          <StatRow label="assistant msgs" value={typeof s.assistantMessages === 'number' ? s.assistantMessages : 0} />
          <StatRow label="avg conv length" value={typeof s.avgConversationLength === 'number' ? s.avgConversationLength : 0} />
        </div>
        <div className="bg-bg-secondary border border-border p-3">
          <div className="text-xs text-amber font-bold uppercase tracking-widest mb-2">user vs assistant</div>
          <div style={{ height: 150 }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={roleBreakdown} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={50} label={(e) => e.name}>
                  {roleBreakdown.map((_, i) => (
                    <Cell key={i} fill={i === 0 ? COLORS.cyan : COLORS.ice} />
                  ))}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="text-xs text-amber font-bold uppercase tracking-widest mb-2">conversations per month</div>
      <ChartBox height={250}>
        <BarChart data={monthlyData}>
          <CartesianGrid {...gridStyle} />
          <XAxis dataKey="month" tick={axisTickStyle} tickLine={axisLineStyle} axisLine={axisLineStyle} />
          <YAxis tick={axisTickStyle} tickLine={axisLineStyle} axisLine={axisLineStyle} />
          <Tooltip contentStyle={tooltipStyle} />
          <Bar dataKey="count" fill={COLORS.ice} />
        </BarChart>
      </ChartBox>
    </PlatformSection>
  );
}

// ── Claude section ─────────────────────────────────────────────────────────────

function ClaudeSection({ data }: { data: PlatformData }) {
  const s = data.stats;
  const monthlyData = useMemo(() => groupByMonthFlat(data.points), [data.points]);

  const roleBreakdown = useMemo(() => {
    const human = typeof s.humanMessages === 'number' ? s.humanMessages : 0;
    const assistant = typeof s.assistantMessages === 'number' ? s.assistantMessages : 0;
    return [
      { name: 'human', value: human },
      { name: 'assistant', value: assistant },
    ];
  }, [s.humanMessages, s.assistantMessages]);

  return (
    <PlatformSection title="claude" color={COLORS.rust}>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-bg-secondary border border-border p-3">
          <StatRow label="total messages" value={s.totalItems} />
          <StatRow label="conversations" value={typeof s.totalConversations === 'number' ? s.totalConversations : 0} />
          <StatRow label="human msgs" value={typeof s.humanMessages === 'number' ? s.humanMessages : 0} />
          <StatRow label="assistant msgs" value={typeof s.assistantMessages === 'number' ? s.assistantMessages : 0} />
          <StatRow label="avg conv length" value={typeof s.avgConversationLength === 'number' ? s.avgConversationLength : 0} />
        </div>
        <div className="bg-bg-secondary border border-border p-3">
          <div className="text-xs text-amber font-bold uppercase tracking-widest mb-2">human vs assistant</div>
          <div style={{ height: 150 }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={roleBreakdown} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={50} label={(e) => e.name}>
                  {roleBreakdown.map((_, i) => (
                    <Cell key={i} fill={i === 0 ? COLORS.amber : COLORS.rust} />
                  ))}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="text-xs text-amber font-bold uppercase tracking-widest mb-2">messages per month</div>
      <ChartBox height={250}>
        <BarChart data={monthlyData}>
          <CartesianGrid {...gridStyle} />
          <XAxis dataKey="month" tick={axisTickStyle} tickLine={axisLineStyle} axisLine={axisLineStyle} />
          <YAxis tick={axisTickStyle} tickLine={axisLineStyle} axisLine={axisLineStyle} />
          <Tooltip contentStyle={tooltipStyle} />
          <Bar dataKey="count" fill={COLORS.rust} />
        </BarChart>
      </ChartBox>
    </PlatformSection>
  );
}

// ── Main Dashboard ─────────────────────────────────────────────────────────────

function exportCsv(datasets: PlatformData[]): void {
  const rows = datasets.flatMap((d) =>
    d.points.map((p) => {
      const base: Record<string, unknown> = {
        platform: p.platform,
        date: p.timestamp.toISOString().slice(0, 10),
        time: p.timestamp.toISOString().slice(11, 19),
        type: p.type,
        content: (p.content ?? '').slice(0, 500),
      };
      // Platform-specific key stats
      if (p.metadata) {
        if (p.platform === 'spotify') {
          base.artist = p.metadata.artist ?? '';
          base.track = p.metadata.track ?? '';
          base.album = p.metadata.album ?? '';
          base.ms_played = p.metadata.msPlayed ?? '';
        } else if (p.platform === 'twitter') {
          base.favorites = p.metadata.favorites ?? '';
          base.retweets = p.metadata.retweets ?? '';
        } else if (p.platform === 'reddit') {
          base.subreddit = p.metadata.subreddit ?? '';
          base.score = p.metadata.score ?? '';
          base.account = p.metadata.account ?? '';
        } else if (p.platform === 'discord') {
          base.channel = p.metadata.channel ?? '';
        } else if (p.platform === 'chatgpt' || p.platform === 'claude') {
          base.role = p.metadata.role ?? '';
          base.conversation = p.metadata.conversationTitle ?? '';
        }
      }
      return base;
    })
  );

  const csv = Papa.unparse(rows);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `recount-export-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function Dashboard({ datasets }: DashboardProps) {
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  // Filter datasets by date range
  const filteredDatasets = useMemo(() => {
    if (!dateFrom && !dateTo) return datasets;
    const from = dateFrom ? new Date(dateFrom + 'T00:00:00') : null;
    const to = dateTo ? new Date(dateTo + 'T23:59:59') : null;
    return datasets.map((d) => ({
      ...d,
      points: d.points.filter((p) => {
        if (from && p.timestamp < from) return false;
        if (to && p.timestamp > to) return false;
        return true;
      }),
    })).filter((d) => d.points.length > 0);
  }, [datasets, dateFrom, dateTo]);

  const allPoints = useMemo(
    () =>
      filteredDatasets
        .flatMap((d) => d.points)
        .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime()),
    [filteredDatasets]
  );

  const dayMap = useMemo(() => groupByDay(allPoints), [allPoints]);
  const heatmapData = useMemo(() => buildHeatmapData(dayMap), [dayMap]);
  const hourData = useMemo(() => groupByHour(allPoints), [allPoints]);
  const wordData = useMemo(() => getWordFrequency(allPoints), [allPoints]);
  const platforms = useMemo(() => [...new Set(allPoints.map((p) => p.platform))], [allPoints]);

  const timelineData = useMemo(() => {
    const monthMap = groupByMonth(allPoints);
    return [...monthMap.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, counts]) => ({ month, ...counts }));
  }, [allPoints]);

  const mostActiveDay = useMemo(() => getMostActiveDay(dayMap), [dayMap]);

  const overallDateRange = useMemo(() => {
    if (allPoints.length === 0) return null;
    return {
      start: allPoints[0].timestamp,
      end: allPoints[allPoints.length - 1].timestamp,
    };
  }, [allPoints]);

  const mostActivePlatform = useMemo(() => {
    if (filteredDatasets.length === 0) return null;
    return filteredDatasets.reduce((best, d) => (d.points.length > best.points.length ? d : best)).platform;
  }, [filteredDatasets]);

  // Platform-specific data lookups
  const spotifyData = filteredDatasets.find((d) => d.platform === 'spotify');
  const twitterData = filteredDatasets.find((d) => d.platform === 'twitter');
  const redditData = filteredDatasets.find((d) => d.platform === 'reddit');
  const discordData = filteredDatasets.find((d) => d.platform === 'discord');
  const chatgptData = filteredDatasets.find((d) => d.platform === 'chatgpt');
  const claudeData = filteredDatasets.find((d) => d.platform === 'claude');

  if (filteredDatasets.length === 0 && datasets.length === 0) {
    return (
      <div className="w-full h-full flex items-center justify-center">
        <div className="text-fg-dim text-xs uppercase tracking-widest">no data loaded</div>
      </div>
    );
  }

  return (
    <div className="recount-dashboard w-full max-w-6xl mx-auto overflow-y-auto h-full px-4 pb-12">
      {/* ── Toolbar: export + date filter ── */}
      <div className="flex items-center gap-4 pt-4 pb-2 flex-wrap">
        <button
          onClick={() => exportCsv(filteredDatasets)}
          className="text-xs text-pine hover:text-pine-bright uppercase tracking-widest cursor-pointer border border-border px-3 py-1.5 bg-bg-secondary"
        >
          export csv
        </button>
        <div className="flex items-center gap-2 text-xs text-fg-dim">
          <span className="uppercase tracking-widest">from</span>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="bg-bg-secondary border border-border text-fg text-xs px-2 py-1 font-mono"
          />
          <span className="uppercase tracking-widest">to</span>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="bg-bg-secondary border border-border text-fg text-xs px-2 py-1 font-mono"
          />
          {(dateFrom || dateTo) && (
            <button
              onClick={() => { setDateFrom(''); setDateTo(''); }}
              className="text-blood hover:text-blood/80 uppercase tracking-widest cursor-pointer ml-1"
            >
              reset
            </button>
          )}
        </div>
        {(dateFrom || dateTo) && filteredDatasets.length === 0 && datasets.length > 0 && (
          <span className="text-blood text-xs uppercase tracking-widest">no data in range</span>
        )}
      </div>

      {/* ── Overview header ── */}
      <div className="mb-8 pt-2">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <div>
            <div className="text-amber text-xs font-bold uppercase tracking-widest mb-1">total data points</div>
            <div className="text-pine-bright text-3xl font-bold tracking-wider">
              {allPoints.length.toLocaleString()}
            </div>
          </div>
          {overallDateRange && (
            <div>
              <div className="text-amber text-xs font-bold uppercase tracking-widest mb-1">date range</div>
              <div className="text-fg text-sm">
                {formatDate(overallDateRange.start)} &mdash; {formatDate(overallDateRange.end)}
              </div>
            </div>
          )}
          {mostActiveDay && (
            <div>
              <div className="text-amber text-xs font-bold uppercase tracking-widest mb-1">most active day</div>
              <div className="text-fg text-sm">{mostActiveDay.date}</div>
              <div className="text-pine-dim text-xs">{formatNumber(mostActiveDay.count)} items</div>
            </div>
          )}
          {mostActivePlatform && (
            <div>
              <div className="text-amber text-xs font-bold uppercase tracking-widest mb-1">most active platform</div>
              <div className="text-fg text-sm uppercase tracking-wider">{mostActivePlatform}</div>
            </div>
          )}
        </div>
        <div className="text-fg-dim text-xs">
          across {filteredDatasets.length} platform{filteredDatasets.length !== 1 ? 's' : ''}: {filteredDatasets.map((d) => d.platform).join(', ')}
        </div>
      </div>

      {/* ── Platform cards ── */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-10">
        {filteredDatasets.map((d) => (
          <PlatformCard key={d.platform} data={d} />
        ))}
      </div>

      {/* ── Per-platform sections ── */}
      {spotifyData && <SpotifySection data={spotifyData} />}
      {twitterData && <TwitterSection data={twitterData} />}
      {redditData && <RedditSection data={redditData} />}
      {discordData && <DiscordSection data={discordData} />}
      {chatgptData && <ChatGPTSection data={chatgptData} />}
      {claudeData && <ClaudeSection data={claudeData} />}

      {/* ── Combined activity heatmap ── */}
      <Section title="activity // last 52 weeks">
        <div className="bg-bg-secondary border border-border p-4 overflow-x-auto">
          <div
            className="grid gap-[2px]"
            style={{
              gridTemplateColumns: 'repeat(52, minmax(10px, 1fr))',
              gridTemplateRows: 'repeat(7, minmax(10px, 1fr))',
              gridAutoFlow: 'column',
            }}
          >
            {heatmapData.map((cell) => (
              <HeatmapCell key={cell.date} count={cell.count} date={cell.date} />
            ))}
          </div>
        </div>
      </Section>

      {/* ── Combined timeline ── */}
      <Section title="timeline // monthly activity by platform">
        <ChartBox height={300}>
          <AreaChart data={timelineData}>
            <CartesianGrid {...gridStyle} />
            <XAxis dataKey="month" tick={axisTickStyle} tickLine={axisLineStyle} axisLine={axisLineStyle} />
            <YAxis tick={axisTickStyle} tickLine={axisLineStyle} axisLine={axisLineStyle} />
            <Tooltip contentStyle={tooltipStyle} />
            {platforms.map((p) => (
              <Area
                key={p}
                type="monotone"
                dataKey={p}
                stackId="1"
                fill={PLATFORM_CHART_COLORS[p] ?? COLORS.gray}
                stroke={PLATFORM_CHART_COLORS[p] ?? COLORS.gray}
                fillOpacity={0.6}
              />
            ))}
          </AreaChart>
        </ChartBox>
      </Section>

      {/* ── Combined peak hours ── */}
      <Section title="peak hours // when you're most active">
        <ChartBox height={250}>
          <BarChart data={hourData}>
            <CartesianGrid {...gridStyle} />
            <XAxis dataKey="hour" tick={axisTickStyle} tickLine={axisLineStyle} axisLine={axisLineStyle} />
            <YAxis tick={axisTickStyle} tickLine={axisLineStyle} axisLine={axisLineStyle} />
            <Tooltip contentStyle={tooltipStyle} />
            <Bar dataKey="count" fill={COLORS.cyan} />
          </BarChart>
        </ChartBox>
      </Section>

      {/* ── Word frequency ── */}
      <Section title="word frequency // top words across all content">
        <div className="bg-bg-secondary border border-border p-4">
          <div className="flex flex-wrap gap-2">
            {wordData.map((w) => {
              const maxCount = wordData[0]?.count ?? 1;
              const intensity = Math.max(0.3, w.count / maxCount);
              return (
                <span
                  key={w.word}
                  className="text-pine px-2 py-0.5 border border-border"
                  style={{
                    opacity: intensity,
                    fontSize: `${Math.max(11, Math.min(22, 11 + (w.count / maxCount) * 11))}px`,
                  }}
                  title={`${w.word}: ${w.count}`}
                >
                  {w.word}
                </span>
              );
            })}
          </div>
        </div>
      </Section>
    </div>
  );
}
