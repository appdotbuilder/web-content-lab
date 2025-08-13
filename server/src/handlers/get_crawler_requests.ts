import { db } from '../db';
import { crawlerRequestsTable } from '../db/schema';
import { type CrawlerResponse } from '../schema';
import { desc } from 'drizzle-orm';

export async function getCrawlerRequests(): Promise<CrawlerResponse[]> {
  try {
    // Query all crawler requests ordered by creation date (newest first)
    const results = await db.select()
      .from(crawlerRequestsTable)
      .orderBy(desc(crawlerRequestsTable.created_at))
      .execute();

    // Transform the results to match CrawlerResponse schema
    return results.map(result => {
      // Parse custom_headers from JSON
      let customHeaders = [];
      if (result.custom_headers) {
        try {
          customHeaders = Array.isArray(result.custom_headers) 
            ? result.custom_headers 
            : JSON.parse(result.custom_headers as string);
        } catch {
          customHeaders = [];
        }
      }

      // Parse response_headers from JSON string
      let responseHeaders = null;
      if (result.response_headers) {
        try {
          responseHeaders = JSON.parse(result.response_headers);
        } catch {
          responseHeaders = null;
        }
      }

      return {
        id: result.id,
        url: result.url,
        user_agent: result.user_agent,
        respect_robots_txt: result.respect_robots_txt,
        custom_headers: customHeaders,
        status_code: result.status_code,
        content: result.content,
        content_type: result.content_type,
        response_headers: responseHeaders,
        error_message: result.error_message,
        created_at: result.created_at
      };
    });
  } catch (error) {
    console.error('Failed to get crawler requests:', error);
    throw error;
  }
}