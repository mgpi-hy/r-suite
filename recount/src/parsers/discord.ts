import type { DataPoint, ParseResult, PlatformData } from './types.ts';

interface DiscordMessage {
  ID: string;
  Timestamp: string;
  Contents: string;
  Attachments: string;
}

interface DiscordChannelMeta {
  id?: string;
  type?: number;
  name?: string;
  guild?: { id?: string; name?: string };
}

/**
 * Parse Discord export messages.json files.
 * Messages are in subdirectories per channel, each with messages.json.
 * When files come from a folder upload, webkitRelativePath gives the path.
 * Also reads channel.json for metadata if available.
 */
export async function parseDiscord(files: File[]): Promise<ParseResult> {
  try {
    const messageFiles = files.filter(
      (f) => f.name.toLowerCase() === 'messages.json'
    );

    if (messageFiles.length === 0) {
      return { success: false, error: 'No Discord message files found (expected messages.json)' };
    }

    // Build a map of channel directory -> channel.json metadata
    const channelMetaFiles = files.filter(
      (f) => f.name.toLowerCase() === 'channel.json'
    );
    const channelMetaMap = new Map<string, DiscordChannelMeta>();

    for (const metaFile of channelMetaFiles) {
      try {
        const metaText = await metaFile.text();
        const meta: DiscordChannelMeta = JSON.parse(metaText);
        // Key by parent directory from webkitRelativePath
        const dirKey = metaFile.webkitRelativePath
          ? metaFile.webkitRelativePath.split('/').slice(-2, -1)[0] ?? ''
          : '';
        if (dirKey) {
          channelMetaMap.set(dirKey, meta);
        }
      } catch {
        // Ignore bad channel.json files
      }
    }

    const allPoints: DataPoint[] = [];
    const channelCounts = new Map<string, number>();

    for (const file of messageFiles) {
      try {
        const text = await file.text();
        const messages: DiscordMessage[] = JSON.parse(text);

        // Try to extract channel directory name from webkitRelativePath
        const dirName = file.webkitRelativePath
          ? file.webkitRelativePath.split('/').slice(-2, -1)[0] ?? 'unknown'
          : 'unknown';

        // Look up channel name from metadata, fall back to directory name
        const meta = channelMetaMap.get(dirName);
        const channelName = meta?.name ?? dirName;
        const guildName = meta?.guild?.name ?? undefined;

        for (const msg of messages) {
          if (!msg.Contents && !msg.Attachments) continue;
          if (!msg.Timestamp) continue;

          // Discord timestamps: "2026-02-08 06:55:05" (UTC assumed)
          // Also handle ISO format just in case
          let timestamp: Date;
          if (msg.Timestamp.includes('T')) {
            timestamp = new Date(msg.Timestamp);
          } else {
            timestamp = new Date(msg.Timestamp.replace(' ', 'T') + 'Z');
          }
          if (isNaN(timestamp.getTime())) continue;

          channelCounts.set(channelName, (channelCounts.get(channelName) ?? 0) + 1);

          allPoints.push({
            timestamp,
            platform: 'discord',
            type: 'message',
            content: msg.Contents,
            metadata: {
              id: msg.ID,
              attachments: msg.Attachments,
              channel: channelName,
              guild: guildName,
            },
          });
        }
      } catch {
        // Skip bad message files
      }
    }

    if (allPoints.length === 0) {
      return { success: false, error: 'No Discord messages found' };
    }

    allPoints.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());

    const topChannels = [...channelCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 25)
      .map(([name, count]) => ({ name, count }));

    const data: PlatformData = {
      platform: 'discord',
      points: allPoints,
      stats: {
        totalItems: allPoints.length,
        dateRange: {
          start: allPoints[0].timestamp,
          end: allPoints[allPoints.length - 1].timestamp,
        },
        uniqueChannels: channelCounts.size,
        topChannels,
        messagesWithAttachments: allPoints.filter(
          (p) => p.metadata?.attachments && (p.metadata.attachments as string).length > 0
        ).length,
      },
    };

    return { success: true, data };
  } catch (e) {
    return {
      success: false,
      error: `Discord parse error: ${e instanceof Error ? e.message : String(e)}`,
    };
  }
}
