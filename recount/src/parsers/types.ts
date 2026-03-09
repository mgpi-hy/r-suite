export interface DataPoint {
  timestamp: Date;
  platform: string;
  type: 'message' | 'post' | 'comment' | 'listen' | 'search' | 'purchase' | 'email' | 'view';
  content?: string;
  metadata?: Record<string, unknown>;
}

export interface PlatformData {
  platform: string;
  points: DataPoint[];
  stats: {
    totalItems: number;
    dateRange: { start: Date; end: Date };
    [key: string]: unknown;
  };
}

export interface ParseResult {
  success: boolean;
  data?: PlatformData;
  error?: string;
}
