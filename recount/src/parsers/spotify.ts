import type { DataPoint, ParseResult, PlatformData } from './types.ts';

interface SpotifyStreamEntry {
  ts: string;
  ms_played: number;
  master_metadata_track_name: string | null;
  master_metadata_album_artist_name: string | null;
  master_metadata_album_album_name: string | null;
  spotify_track_uri: string | null;
  shuffle: boolean | null;
  skipped: boolean | null;
  reason_start: string;
  reason_end: string;
  platform: string;
  offline: boolean;
}

const MIN_PLAY_MS = 30_000; // 30 seconds minimum for meaningful listen

/**
 * Parse Spotify Extended Streaming History JSON.
 * Spotify data exports contain files like Streaming_History_Audio_*.json.
 * Filters out skipped tracks and plays under 30 seconds.
 */
export async function parseSpotify(files: File[]): Promise<ParseResult> {
  try {
    const historyFiles = files.filter(
      (f) => f.name.endsWith('.json') && /streaming.?history/i.test(f.name)
    );

    if (historyFiles.length === 0) {
      return { success: false, error: 'No Spotify streaming history files found' };
    }

    const allPoints: DataPoint[] = [];
    let totalMsPlayed = 0;
    let skippedCount = 0;
    let filteredShortCount = 0;
    const artistCounts = new Map<string, number>();
    const trackCounts = new Map<string, number>();

    for (const file of historyFiles) {
      const text = await file.text();
      const entries: SpotifyStreamEntry[] = JSON.parse(text);

      for (const entry of entries) {
        // Filter skipped tracks
        if (entry.skipped) {
          skippedCount++;
          continue;
        }

        // Filter very short plays (accidental, previews, etc.)
        if (entry.ms_played < MIN_PLAY_MS) {
          filteredShortCount++;
          continue;
        }

        // Skip entries with no track metadata (podcast episodes without names, etc.)
        if (!entry.master_metadata_track_name) continue;

        const timestamp = new Date(entry.ts);
        if (isNaN(timestamp.getTime())) continue;

        totalMsPlayed += entry.ms_played;

        const artist = entry.master_metadata_album_artist_name ?? 'Unknown';
        const track = entry.master_metadata_track_name;
        const trackKey = `${artist} - ${track}`;

        artistCounts.set(artist, (artistCounts.get(artist) ?? 0) + 1);
        trackCounts.set(trackKey, (trackCounts.get(trackKey) ?? 0) + 1);

        allPoints.push({
          timestamp,
          platform: 'spotify',
          type: 'listen',
          content: trackKey,
          metadata: {
            track,
            artist,
            album: entry.master_metadata_album_album_name,
            msPlayed: entry.ms_played,
            shuffle: entry.shuffle,
            uri: entry.spotify_track_uri,
            listenPlatform: entry.platform,
          },
        });
      }
    }

    if (allPoints.length === 0) {
      return { success: false, error: 'No meaningful Spotify listening data found' };
    }

    allPoints.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());

    // Top artists and tracks
    const topArtists = [...artistCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 25)
      .map(([name, count]) => ({ name, count }));

    const topTracks = [...trackCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 25)
      .map(([name, count]) => ({ name, count }));

    const data: PlatformData = {
      platform: 'spotify',
      points: allPoints,
      stats: {
        totalItems: allPoints.length,
        dateRange: {
          start: allPoints[0].timestamp,
          end: allPoints[allPoints.length - 1].timestamp,
        },
        totalHoursListened: Math.round(totalMsPlayed / 3_600_000 * 10) / 10,
        skippedTracks: skippedCount,
        filteredShortPlays: filteredShortCount,
        uniqueArtists: artistCounts.size,
        uniqueTracks: trackCounts.size,
        topArtists,
        topTracks,
      },
    };

    return { success: true, data };
  } catch (e) {
    return {
      success: false,
      error: `Spotify parse error: ${e instanceof Error ? e.message : String(e)}`,
    };
  }
}
