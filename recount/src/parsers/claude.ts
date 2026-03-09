import type { DataPoint, ParseResult, PlatformData } from './types.ts';

interface ClaudeContentBlock {
  type: string;
  text?: string;
  sender?: string;
}

interface ClaudeChatMessage {
  uuid?: string;
  text?: string;
  content?: ClaudeContentBlock[] | string;
  sender?: 'human' | 'assistant';
  created_at?: string;
}

interface ClaudeConversation {
  uuid: string;
  name: string;
  created_at: string;
  updated_at: string;
  chat_messages: ClaudeChatMessage[];
}

/**
 * Parse Claude conversations.json export.
 * Handles:
 * - Messages without created_at (falls back to conversation level)
 * - Sender field at message level or in content blocks
 * - Content as string or array of blocks
 * - Large single file (23MB+)
 */
export async function parseClaude(files: File[]): Promise<ParseResult> {
  try {
    const convFiles = files.filter(
      (f) => f.name.endsWith('.json') && /conversations/i.test(f.name)
    );

    if (convFiles.length === 0) {
      return { success: false, error: 'No Claude conversations.json found' };
    }

    const allPoints: DataPoint[] = [];
    let totalConversations = 0;
    let humanMessages = 0;
    let assistantMessages = 0;
    const convLengths: number[] = [];

    for (const file of convFiles) {
      try {
        const text = await file.text();
        const conversations: ClaudeConversation[] = JSON.parse(text);

        if (!Array.isArray(conversations)) continue;

        for (const conv of conversations) {
          if (!conv || !conv.chat_messages) continue;
          totalConversations++;

          let convMsgCount = 0;

          for (const msg of conv.chat_messages) {
            if (!msg) continue;

            // Determine sender: check message level first, then content blocks
            let sender = msg.sender;
            if (!sender && Array.isArray(msg.content)) {
              for (const block of msg.content) {
                if (block && block.sender) {
                  sender = block.sender as 'human' | 'assistant';
                  break;
                }
              }
            }
            if (!sender) continue;

            // Determine timestamp: prefer message created_at, fall back to conversation
            let timestamp: Date;
            if (msg.created_at) {
              timestamp = new Date(msg.created_at);
            } else {
              timestamp = new Date(conv.created_at);
            }
            if (isNaN(timestamp.getTime())) continue;

            // Extract text: prefer `text` field, fall back to content blocks
            let content = '';
            if (typeof msg.text === 'string' && msg.text) {
              content = msg.text;
            } else if (typeof msg.content === 'string' && msg.content) {
              content = msg.content;
            } else if (Array.isArray(msg.content)) {
              const textBlocks = msg.content
                .filter((b): b is ClaudeContentBlock => b !== null && b !== undefined && b.type === 'text' && !!b.text)
                .map((b) => b.text!);
              content = textBlocks.join('\n');
            }
            if (!content) continue;

            if (sender === 'human') humanMessages++;
            else assistantMessages++;
            convMsgCount++;

            allPoints.push({
              timestamp,
              platform: 'claude',
              type: 'message',
              content,
              metadata: {
                role: sender,
                conversationName: conv.name ?? 'Untitled',
                conversationId: conv.uuid,
                messageId: msg.uuid ?? '',
              },
            });
          }

          if (convMsgCount > 0) {
            convLengths.push(convMsgCount);
          }
        }
      } catch {
        // Skip bad files
      }
    }

    if (allPoints.length === 0) {
      return { success: false, error: 'No messages found in Claude export' };
    }

    allPoints.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());

    const avgConvLength = convLengths.length > 0
      ? Math.round((convLengths.reduce((a, b) => a + b, 0) / convLengths.length) * 10) / 10
      : 0;

    const data: PlatformData = {
      platform: 'claude',
      points: allPoints,
      stats: {
        totalItems: allPoints.length,
        dateRange: {
          start: allPoints[0].timestamp,
          end: allPoints[allPoints.length - 1].timestamp,
        },
        totalConversations,
        humanMessages,
        assistantMessages,
        avgConversationLength: avgConvLength,
      },
    };

    return { success: true, data };
  } catch (e) {
    return {
      success: false,
      error: `Claude parse error: ${e instanceof Error ? e.message : String(e)}`,
    };
  }
}
