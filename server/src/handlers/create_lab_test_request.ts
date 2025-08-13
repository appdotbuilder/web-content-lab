import { db } from '../db';
import { labTestRequestsTable } from '../db/schema';
import { type CreateLabTestRequestInput, type LabTestResponse } from '../schema';

// Security-level based content filtering
const applySecurityFiltering = (content: string, securityLevel: string): string => {
  if (!content) return content;

  let filteredContent = content;

  switch (securityLevel) {
    case 'strict':
      // Basic HTML only, block all scripts and external resources
      filteredContent = filteredContent
        .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
        .replace(/<link[^>]*rel=['"]stylesheet['"][^>]*>/gi, '')
        .replace(/<img[^>]*src=['"]https?:\/\/[^'"]*['"][^>]*>/gi, '<img src="#" alt="External image blocked">')
        .replace(/<iframe[^>]*>/gi, '<div>External iframe blocked</div>')
        .replace(/on\w+=['"][^'"]*['"]/gi, '') // Remove event handlers
        .replace(/<object[^>]*>.*?<\/object>/gi, '')
        .replace(/<embed[^>]*>/gi, '');
      break;

    case 'high':
      // Block most scripts, limited external resources
      filteredContent = filteredContent
        .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
        .replace(/<iframe[^>]*>/gi, '<div>External iframe blocked</div>')
        .replace(/on\w+=['"][^'"]*['"]/gi, '') // Remove event handlers
        .replace(/<object[^>]*>.*?<\/object>/gi, '')
        .replace(/<embed[^>]*>/gi, '');
      break;

    case 'medium':
      // Block some scripts and external resources
      filteredContent = filteredContent
        .replace(/<script[^>]*src=['"]https?:\/\/[^'"]*['"][^>]*>.*?<\/script>/gi, '')
        .replace(/<iframe[^>]*src=['"]https?:\/\/[^'"]*['"][^>]*>/gi, '<div>External iframe blocked</div>')
        .replace(/on\w+=['"][^'"]*['"]/gi, ''); // Remove event handlers
      break;

    case 'low':
      // Allow most external resources, minimal filtering
      filteredContent = filteredContent
        .replace(/on\w+=['"][^'"]*(?:javascript:|data:)[^'"]*['"]/gi, '') // Remove dangerous event handlers
        .replace(/href=['"][^'"]*(?:javascript:|data:)[^'"]*['"]/gi, 'href="#"'); // Remove dangerous links
      break;

    default:
      // Default to medium security
      filteredContent = filteredContent
        .replace(/<script[^>]*src=['"]https?:\/\/[^'"]*['"][^>]*>.*?<\/script>/gi, '')
        .replace(/<iframe[^>]*src=['"]https?:\/\/[^'"]*['"][^>]*>/gi, '<div>External iframe blocked</div>')
        .replace(/on\w+=['"][^'"]*['"]/gi, '');
  }

  return filteredContent;
};

// Extract page title from HTML content
const extractPageTitle = (content: string): string | null => {
  if (!content) return null;
  
  const titleMatch = content.match(/<title[^>]*>(.*?)<\/title>/i);
  if (titleMatch && titleMatch[1]) {
    return titleMatch[1].trim();
  }
  
  return null;
};

export async function createLabTestRequest(input: CreateLabTestRequestInput): Promise<LabTestResponse> {
  try {
    let statusCode: number | null = null;
    let content: string | null = null;
    let contentType: string | null = null;
    let responseHeaders: string | null = null;
    let errorMessage: string | null = null;

    try {
      // Fetch the content from the specified URL
      const response = await fetch(input.url, {
        headers: {
          'User-Agent': 'Lab Test Bot 1.0'
        }
      });

      statusCode = response.status;
      contentType = response.headers.get('content-type');
      
      // Convert response headers to object
      const headersObj: Record<string, string> = {};
      response.headers.forEach((value, key) => {
        headersObj[key] = value;
      });
      responseHeaders = JSON.stringify(headersObj);

      if (response.ok) {
        content = await response.text();
      } else {
        errorMessage = `HTTP ${response.status}: ${response.statusText}`;
      }
    } catch (fetchError) {
      errorMessage = `Failed to fetch URL: ${fetchError instanceof Error ? fetchError.message : 'Unknown error'}`;
      console.error('URL fetch failed:', fetchError);
    }

    // Extract page title from content
    const pageTitle = content ? extractPageTitle(content) : null;

    // Apply security-level based filtering
    const filteredContent = content ? applySecurityFiltering(content, input.security_level) : null;

    // Insert the lab test request into the database
    const result = await db.insert(labTestRequestsTable)
      .values({
        url: input.url,
        security_level: input.security_level,
        page_title: pageTitle,
        status_code: statusCode,
        content: content,
        filtered_content: filteredContent,
        content_type: contentType,
        response_headers: responseHeaders,
        error_message: errorMessage
      })
      .returning()
      .execute();

    const labTestRequest = result[0];

    // Parse response headers for return
    const parsedResponseHeaders = responseHeaders ? JSON.parse(responseHeaders) : null;

    // Return the complete lab test response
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
    console.error('Lab test request creation failed:', error);
    throw error;
  }
}