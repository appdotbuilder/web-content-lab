import { db } from '../db';
import { crawlerRequestsTable } from '../db/schema';
import { type CreateCrawlerRequestInput, type CrawlerResponse } from '../schema';

export async function createCrawlerRequest(input: CreateCrawlerRequestInput): Promise<CrawlerResponse> {
  try {
    let statusCode: number | null = null;
    let content: string | null = null;
    let contentType: string | null = null;
    let responseHeaders: Record<string, string> | null = null;
    let errorMessage: string | null = null;

    try {
      // Check robots.txt compliance if required
      if (input.respect_robots_txt) {
        const robotsAllowed = await checkRobotsTxt(input.url, input.user_agent);
        if (!robotsAllowed) {
          errorMessage = 'Access denied by robots.txt';
        }
      }

      // Only fetch content if robots.txt allows it (or if we're ignoring robots.txt)
      if (!errorMessage) {
        const fetchResult = await fetchUrlContent(input.url, input.user_agent, input.custom_headers);
        statusCode = fetchResult.statusCode;
        content = fetchResult.content;
        contentType = fetchResult.contentType;
        responseHeaders = fetchResult.responseHeaders;
        errorMessage = fetchResult.errorMessage;
      }
    } catch (error) {
      console.error('Crawling failed:', error);
      errorMessage = error instanceof Error ? error.message : 'Unknown crawling error';
    }

    // Insert crawler request record
    const result = await db.insert(crawlerRequestsTable)
      .values({
        url: input.url,
        user_agent: input.user_agent,
        respect_robots_txt: input.respect_robots_txt,
        custom_headers: input.custom_headers,
        status_code: statusCode,
        content: content,
        content_type: contentType,
        response_headers: responseHeaders ? JSON.stringify(responseHeaders) : null,
        error_message: errorMessage
      })
      .returning()
      .execute();

    const crawlerRequest = result[0];

    // Return the response with parsed headers
    return {
      id: crawlerRequest.id,
      url: crawlerRequest.url,
      user_agent: crawlerRequest.user_agent,
      respect_robots_txt: crawlerRequest.respect_robots_txt,
      custom_headers: crawlerRequest.custom_headers as any[], // Cast from JSON type
      status_code: crawlerRequest.status_code,
      content: crawlerRequest.content,
      content_type: crawlerRequest.content_type,
      response_headers: crawlerRequest.response_headers ? JSON.parse(crawlerRequest.response_headers) : null,
      error_message: crawlerRequest.error_message,
      created_at: crawlerRequest.created_at
    };
  } catch (error) {
    console.error('Crawler request creation failed:', error);
    throw error;
  }
}

async function checkRobotsTxt(url: string, userAgent?: string): Promise<boolean> {
  try {
    const parsedUrl = new URL(url);
    const robotsUrl = `${parsedUrl.protocol}//${parsedUrl.host}/robots.txt`;
    
    const response = await fetch(robotsUrl, {
      method: 'GET',
      headers: {
        'User-Agent': userAgent || 'Mozilla/5.0 (compatible; WebCrawler/1.0)'
      }
    });

    if (!response.ok) {
      // If robots.txt doesn't exist or is inaccessible, assume crawling is allowed
      return true;
    }

    const robotsContent = await response.text();
    const targetUserAgent = userAgent || '*';
    
    // Simple robots.txt parsing - check for disallow rules
    const lines = robotsContent.split('\n');
    let currentUserAgent = '';
    let isRelevantSection = false;
    
    for (const line of lines) {
      const trimmedLine = line.trim().toLowerCase();
      
      if (trimmedLine.startsWith('user-agent:')) {
        currentUserAgent = trimmedLine.replace('user-agent:', '').trim();
        isRelevantSection = currentUserAgent === '*' || currentUserAgent === targetUserAgent.toLowerCase();
      } else if (isRelevantSection && trimmedLine.startsWith('disallow:')) {
        const disallowPath = trimmedLine.replace('disallow:', '').trim();
        if (disallowPath === '/' || (disallowPath && parsedUrl.pathname.startsWith(disallowPath))) {
          return false; // Disallowed by robots.txt
        }
      }
    }
    
    return true; // Not explicitly disallowed
  } catch (error) {
    console.error('Error checking robots.txt:', error);
    // If we can't check robots.txt, assume crawling is allowed
    return true;
  }
}

async function fetchUrlContent(
  url: string, 
  userAgent?: string, 
  customHeaders: Array<{ name: string; value: string }> = []
): Promise<{
  statusCode: number | null;
  content: string | null;
  contentType: string | null;
  responseHeaders: Record<string, string> | null;
  errorMessage: string | null;
}> {
  try {
    const headers: Record<string, string> = {
      'User-Agent': userAgent || 'Mozilla/5.0 (compatible; WebCrawler/1.0)'
    };

    // Add custom headers
    for (const header of customHeaders) {
      headers[header.name] = header.value;
    }

    const response = await fetch(url, {
      method: 'GET',
      headers,
      redirect: 'follow' // Handle redirects automatically
    });

    const content = await response.text();
    const contentType = response.headers.get('content-type');

    // Convert Headers object to plain object
    const responseHeaders: Record<string, string> = {};
    response.headers.forEach((value, key) => {
      responseHeaders[key] = value;
    });

    return {
      statusCode: response.status,
      content: content,
      contentType: contentType,
      responseHeaders: responseHeaders,
      errorMessage: null
    };
  } catch (error) {
    console.error('URL fetch failed:', error);
    return {
      statusCode: null,
      content: null,
      contentType: null,
      responseHeaders: null,
      errorMessage: error instanceof Error ? error.message : 'Unknown fetch error'
    };
  }
}