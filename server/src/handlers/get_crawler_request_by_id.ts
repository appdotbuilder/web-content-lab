import { db } from '../db';
import { crawlerRequestsTable } from '../db/schema';
import { type CrawlerResponse } from '../schema';
import { eq } from 'drizzle-orm';

export const getCrawlerRequestById = async (id: number): Promise<CrawlerResponse | null> => {
  try {
    // Query the database for the crawler request by ID
    const results = await db.select()
      .from(crawlerRequestsTable)
      .where(eq(crawlerRequestsTable.id, id))
      .execute();

    // Return null if no request found
    if (results.length === 0) {
      return null;
    }

    const crawlerRequest = results[0];

    // Parse JSON fields safely
    let customHeaders;
    let responseHeaders;

    try {
      customHeaders = Array.isArray(crawlerRequest.custom_headers) 
        ? crawlerRequest.custom_headers 
        : JSON.parse(crawlerRequest.custom_headers as string || '[]');
    } catch {
      customHeaders = [];
    }

    try {
      responseHeaders = crawlerRequest.response_headers 
        ? JSON.parse(crawlerRequest.response_headers) 
        : null;
    } catch {
      responseHeaders = null;
    }

    // Return the crawler response with parsed fields
    return {
      id: crawlerRequest.id,
      url: crawlerRequest.url,
      user_agent: crawlerRequest.user_agent,
      respect_robots_txt: crawlerRequest.respect_robots_txt,
      custom_headers: customHeaders,
      status_code: crawlerRequest.status_code,
      content: crawlerRequest.content,
      content_type: crawlerRequest.content_type,
      response_headers: responseHeaders,
      error_message: crawlerRequest.error_message,
      created_at: crawlerRequest.created_at
    };
  } catch (error) {
    console.error('Failed to get crawler request by ID:', error);
    throw error;
  }
};