import type { DataPoint, ParseResult, PlatformData } from './types.ts';

interface ChatGPTConversation {
  title: string;
  create_time: number;
  update_time: number;
  mapping?: Record<string, ChatGPTNode> | null;
}

interface ChatGPTNode {
  id: string;
  message: {
    id: string;
    author: { role: string };
    create_time: number | null;
    content: {
      content_type: string;
      parts?: (string | Record<string, unknown> | null)[];
    } | null;
  } | null;
  parent: string | null;
  children: string[];
}

/**
 * Parse ChatGPT conversations JSON export.
 * Files: conversations.json, conversations-000.json through conversations-004.json, etc.
 * Handles edge cases: null messages, missing parts, null content.
 */
export async function parseChatGPT(files: File[]): Promise<ParseResult> {
  try {
    const convFiles = files.filter(
      (f) => f.name.endsWith('.json') && /conversations/i.test(f.name)
    );

    if (convFiles.length === 0) {
      return { success: false, error: 'No ChatGPT conversations.json found' };
    }

    const allPoints: DataPoint[] = [];
    let totalConversations = 0;
    let userMessages = 0;
    let assistantMessages = 0;
    const convLengths: number[] = [];

    for (const file of convFiles) {
      try {
        const text = await file.text();
        const conversations: ChatGPTConversation[] = JSON.parse(text);

        if (!Array.isArray(conversations)) continue;

        for (const conv of conversations) {
          if (!conv || !conv.mapping) continue;
          totalConversations++;

          let convMsgCount = 0;

          for (const node of Object.values(conv.mapping)) {
            if (!node || !node.message) continue;

            const msg = node.message;
            if (!msg.author) continue;
            const role = msg.author.role;

            // Only extract user and assistant messages
            if (role !== 'user' && role !== 'assistant') continue;

            // Use message create_time, fall back to conversation create_time
            const unixTime = msg.create_time ?? conv.create_time;
            if (!unixTime) continue;

            const timestamp = new Date(unixTime * 1000);
            if (isNaN(timestamp.getTime())) continue;

            // Extract text from parts (handle null/undefined content and parts)
            const textParts: string[] = [];
            if (msg.content && msg.content.parts) {
              for (const part of msg.content.parts) {
                if (typeof part === 'string') {
                  textParts.push(part);
                }
              }
            }

            const content = textParts.join('\n');
            if (!content) continue;

            if (role === 'user') userMessages++;
            else assistantMessages++;
            convMsgCount++;

            allPoints.push({
              timestamp,
              platform: 'chatgpt',
              type: 'message',
              content,
              metadata: {
                role,
                conversationTitle: conv.title ?? 'Untitled',
                contentType: msg.content?.content_type ?? 'unknown',
                nodeId: node.id,
              },
            });
          }

          if (convMsgCount > 0) {
            convLengths.push(convMsgCount);
          }
        }
      } catch {
        // Skip bad files, continue with others
      }
    }

    if (allPoints.length === 0) {
      return { success: false, error: 'No messages found in ChatGPT export' };
    }

    allPoints.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());

    const avgConvLength = convLengths.length > 0
      ? Math.round((convLengths.reduce((a, b) => a + b, 0) / convLengths.length) * 10) / 10
      : 0;

    const data: PlatformData = {
      platform: 'chatgpt',
      points: allPoints,
      stats: {
        totalItems: allPoints.length,
        dateRange: {
          start: allPoints[0].timestamp,
          end: allPoints[allPoints.length - 1].timestamp,
        },
        totalConversations,
        userMessages,
        assistantMessages,
        avgConversationLength: avgConvLength,
      },
    };

    return { success: true, data };
  } catch (e) {
    return {
      success: false,
      error: `ChatGPT parse error: ${e instanceof Error ? e.message : String(e)}`,
    };
  }
}
