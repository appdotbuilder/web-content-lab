import { db } from '../db';
import { labTestRequestsTable } from '../db/schema';
import { desc } from 'drizzle-orm';
import { type LabTestResponse } from '../schema';

export async function getLabTestRequests(): Promise<LabTestResponse[]> {
  try {
    // Fetch all lab test requests from the database ordered by creation date (newest first)
    const results = await db.select()
      .from(labTestRequestsTable)
      .orderBy(desc(labTestRequestsTable.created_at))
      .execute();

    // Transform database results to match LabTestResponse schema
    return results.map(result => ({
      id: result.id,
      url: result.url,
      security_level: result.security_level,
      page_title: result.page_title,
      status_code: result.status_code,
      content: result.content,
      filtered_content: result.filtered_content,
      content_type: result.content_type,
      response_headers: result.response_headers ? JSON.parse(result.response_headers) : null,
      error_message: result.error_message,
      created_at: result.created_at
    }));
  } catch (error) {
    console.error('Failed to fetch lab test requests:', error);
    throw error;
  }
}