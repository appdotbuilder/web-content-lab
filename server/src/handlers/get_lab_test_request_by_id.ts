import { db } from '../db';
import { labTestRequestsTable } from '../db/schema';
import { type LabTestResponse } from '../schema';
import { eq } from 'drizzle-orm';

export async function getLabTestRequestById(id: number): Promise<LabTestResponse | null> {
  try {
    // Fetch the lab test request by ID
    const results = await db.select()
      .from(labTestRequestsTable)
      .where(eq(labTestRequestsTable.id, id))
      .execute();

    if (results.length === 0) {
      return null;
    }

    const labTestRequest = results[0];

    // Parse response_headers JSON string if it exists
    let parsedResponseHeaders: Record<string, string> | null = null;
    if (labTestRequest.response_headers) {
      try {
        parsedResponseHeaders = JSON.parse(labTestRequest.response_headers);
      } catch (parseError) {
        console.error('Failed to parse response_headers JSON:', parseError);
        // Keep as null if parsing fails
      }
    }

    // Return the formatted response
    return {
      id: labTestRequest.id,
      url: labTestRequest.url,
      security_level: labTestRequest.security_level,
      page_title: labTestRequest.page_title,
      status_code: labTestRequest.status_code,
      content: labTestRequest.content,
      filtered_content: labTestRequest.filtered_content,
      content_type: labTestRequest.content_type,
      response_headers: parsedResponseHeaders,
      error_message: labTestRequest.error_message,
      created_at: labTestRequest.created_at
    };
  } catch (error) {
    console.error('Lab test request retrieval failed:', error);
    throw error;
  }
}