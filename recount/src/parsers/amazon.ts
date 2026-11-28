import type { DataPoint, ParseResult, PlatformData } from './types.ts';
import Papa from 'papaparse';

interface AmazonOrderRow {
  'Order ID': string;
  'Order Date': string;
  'Purchase Price Per Unit': string;
  'Quantity': string;
  'Title': string;
  'Category': string;
  'ASIN/ISBN': string;
  'Seller': string;
  [key: string]: string;
}

/**
 * Parse Amazon order history CSV export.
 * NOTE: Amazon order export format varies; this handles the most common
 * CSV format from "Download order reports" with columns:
 * Order ID, Order Date, Purchase Price Per Unit, Quantity, Title, etc.
 *
 * Files are recognized by their headers, not their download filename.
 */
export async function parseAmazon(files: File[]): Promise<ParseResult> {
  try {
    const orderFiles = files.filter(
      (f) => /\.csv$/i.test(f.name)
    );

    if (orderFiles.length === 0) {
      return {
        success: false,
        error: 'No CSV files found. Select an Amazon order report with Order Date and Title columns.',
      };
    }

    const allPoints: DataPoint[] = [];

    for (const file of orderFiles) {
      const text = await file.text();
      const result = Papa.parse<AmazonOrderRow>(text, {
        header: true, skipEmptyLines: true, transformHeader: header => header.trim(),
      });
      if (!result.meta.fields?.includes('Order Date') || !result.meta.fields.includes('Title')) continue;
      if (result.errors.length) {
        return { success: false, error: `Invalid Amazon CSV in ${file.name}: ${result.errors[0].message}` };
      }

      for (const row of result.data) {
        const dateStr = row['Order Date'];
        if (!dateStr) continue;

        const timestamp = new Date(dateStr);
        if (isNaN(timestamp.getTime())) continue;

        allPoints.push({
          timestamp,
          platform: 'amazon',
          type: 'purchase',
          content: row['Title'] ?? 'Unknown item',
          metadata: {
            orderId: row['Order ID'],
            price: row['Purchase Price Per Unit'],
            quantity: row['Quantity'],
            category: row['Category'],
            asin: row['ASIN/ISBN'],
            seller: row['Seller'],
          },
        });
      }
    }

    if (allPoints.length === 0) {
      return { success: false, error: 'No dated Amazon orders found. Expected Order Date and Title columns.' };
    }

    allPoints.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());

    const data: PlatformData = {
      platform: 'amazon',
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
      error: `Amazon parse error: ${e instanceof Error ? e.message : String(e)}`,
    };
  }
}
