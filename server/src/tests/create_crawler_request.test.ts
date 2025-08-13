import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { crawlerRequestsTable } from '../db/schema';
import { type CreateCrawlerRequestInput } from '../schema';
import { createCrawlerRequest } from '../handlers/create_crawler_request';
import { eq } from 'drizzle-orm';

// Mock fetch globally for testing
const originalFetch = global.fetch;

// Test input with all fields
const testInput: CreateCrawlerRequestInput = {
  url: 'https://example.com',
  user_agent: 'TestBot/1.0',
  respect_robots_txt: true,
  custom_headers: [
    { name: 'Authorization', value: 'Bearer test-token' },
    { name: 'X-Custom-Header', value: 'test-value' }
  ]
};

describe('createCrawlerRequest', () => {
  beforeEach(async () => {
    await resetDB();
    await createDB();
  });
  afterEach(async () => {
    // Restore original fetch
    global.fetch = originalFetch;
    await resetDB();
  });

  it('should create a crawler request with successful fetch', async () => {
    // Mock successful fetch responses
    global.fetch = mock(async (url: string) => {
      if (url.includes('robots.txt')) {
        return new Response('User-agent: *\nDisallow: /admin/', {
          status: 200,
          headers: { 'content-type': 'text/plain' }
        });
      } else {
        return new Response('<html><body><h1>Test Page</h1></body></html>', {
          status: 200,
          headers: { 
            'content-type': 'text/html; charset=utf-8',
            'server': 'nginx/1.18.0'
          }
        });
      }
    }) as any;

    const result = await createCrawlerRequest(testInput);

    // Verify response structure
    expect(result.url).toBe('https://example.com');
    expect(result.user_agent).toBe('TestBot/1.0');
    expect(result.respect_robots_txt).toBe(true);
    expect(result.custom_headers).toEqual(testInput.custom_headers);
    expect(result.status_code).toBe(200);
    expect(result.content).toBe('<html><body><h1>Test Page</h1></body></html>');
    expect(result.content_type).toBe('text/html; charset=utf-8');
    expect(result.response_headers).toEqual({
      'content-type': 'text/html; charset=utf-8',
      'server': 'nginx/1.18.0'
    });
    expect(result.error_message).toBe(null);
    expect(result.id).toBeDefined();
    expect(result.created_at).toBeInstanceOf(Date);
  });

  it('should save crawler request to database', async () => {
    // Mock fetch
    global.fetch = mock(async (url: string) => {
      if (url.includes('robots.txt')) {
        return new Response('', { status: 404 });
      } else {
        return new Response('Test content', {
          status: 200,
          headers: { 'content-type': 'text/plain' }
        });
      }
    }) as any;

    const result = await createCrawlerRequest(testInput);

    // Query database to verify save
    const crawlerRequests = await db.select()
      .from(crawlerRequestsTable)
      .where(eq(crawlerRequestsTable.id, result.id))
      .execute();

    expect(crawlerRequests).toHaveLength(1);
    const saved = crawlerRequests[0];
    expect(saved.url).toBe('https://example.com');
    expect(saved.user_agent).toBe('TestBot/1.0');
    expect(saved.respect_robots_txt).toBe(true);
    expect(saved.custom_headers).toEqual(testInput.custom_headers);
    expect(saved.status_code).toBe(200);
    expect(saved.content).toBe('Test content');
    expect(saved.content_type).toBe('text/plain');
    expect(saved.response_headers).toBe('{"content-type":"text/plain"}');
    expect(saved.error_message).toBe(null);
    expect(saved.created_at).toBeInstanceOf(Date);
  });

  it('should handle robots.txt disallow', async () => {
    global.fetch = mock(async (url: string) => {
      if (url.includes('robots.txt')) {
        return new Response('User-agent: *\nDisallow: /', {
          status: 200,
          headers: { 'content-type': 'text/plain' }
        });
      }
      // Should not reach here due to robots.txt blocking
      throw new Error('Should not fetch when blocked by robots.txt');
    }) as any;

    const result = await createCrawlerRequest(testInput);

    expect(result.status_code).toBe(null);
    expect(result.content).toBe(null);
    expect(result.error_message).toBe('Access denied by robots.txt');
    expect(result.response_headers).toBe(null);
  });

  it('should respect robots.txt when set to false', async () => {
    global.fetch = mock(async (url: string) => {
      if (url.includes('robots.txt')) {
        // Should not be called when respect_robots_txt is false
        throw new Error('Should not check robots.txt');
      } else {
        return new Response('Content fetched despite robots.txt', {
          status: 200,
          headers: { 'content-type': 'text/plain' }
        });
      }
    }) as any;

    const input = { ...testInput, respect_robots_txt: false };
    const result = await createCrawlerRequest(input);

    expect(result.respect_robots_txt).toBe(false);
    expect(result.content).toBe('Content fetched despite robots.txt');
    expect(result.error_message).toBe(null);
  });

  it('should handle fetch errors', async () => {
    global.fetch = mock(async (url: string) => {
      if (url.includes('robots.txt')) {
        return new Response('', { status: 404 });
      } else {
        throw new Error('Network connection failed');
      }
    }) as any;

    const result = await createCrawlerRequest(testInput);

    expect(result.status_code).toBe(null);
    expect(result.content).toBe(null);
    expect(result.content_type).toBe(null);
    expect(result.response_headers).toBe(null);
    expect(result.error_message).toBe('Network connection failed');
  });

  it('should handle minimal input with defaults', async () => {
    global.fetch = mock(async (url: string) => {
      if (url.includes('robots.txt')) {
        return new Response('', { status: 404 });
      } else {
        return new Response('<html>Simple page</html>', {
          status: 200,
          headers: { 'content-type': 'text/html' }
        });
      }
    }) as any;

    const minimalInput: CreateCrawlerRequestInput = {
      url: 'https://test.com',
      respect_robots_txt: true,
      custom_headers: []
    };

    const result = await createCrawlerRequest(minimalInput);

    expect(result.url).toBe('https://test.com');
    expect(result.user_agent).toBe(null);
    expect(result.respect_robots_txt).toBe(true);
    expect(result.custom_headers).toEqual([]);
    expect(result.status_code).toBe(200);
    expect(result.content).toBe('<html>Simple page</html>');
  });

  it('should handle HTTP error status codes', async () => {
    global.fetch = mock(async (url: string) => {
      if (url.includes('robots.txt')) {
        return new Response('', { status: 404 });
      } else {
        return new Response('Not Found', {
          status: 404,
          headers: { 'content-type': 'text/plain' }
        });
      }
    }) as any;

    const result = await createCrawlerRequest(testInput);

    expect(result.status_code).toBe(404);
    expect(result.content).toBe('Not Found');
    expect(result.error_message).toBe(null); // 404 is not an error, just a status
  });

  it('should handle custom headers correctly', async () => {
    const capturedHeaders: Record<string, string>[] = [];
    
    global.fetch = mock(async (url: string, options?: any) => {
      if (!url.includes('robots.txt')) {
        capturedHeaders.push(options?.headers || {});
      }
      
      if (url.includes('robots.txt')) {
        return new Response('', { status: 404 });
      } else {
        return new Response('OK', {
          status: 200,
          headers: { 'content-type': 'text/plain' }
        });
      }
    }) as any;

    await createCrawlerRequest(testInput);

    expect(capturedHeaders).toHaveLength(1);
    const headers = capturedHeaders[0];
    expect(headers['User-Agent']).toBe('TestBot/1.0');
    expect(headers['Authorization']).toBe('Bearer test-token');
    expect(headers['X-Custom-Header']).toBe('test-value');
  });

  it('should parse robots.txt user-agent specific rules', async () => {
    global.fetch = mock(async (url: string) => {
      if (url.includes('robots.txt')) {
        return new Response(`User-agent: BadBot
Disallow: /

User-agent: TestBot
Disallow: /private/

User-agent: *
Disallow: /admin/`, {
          status: 200,
          headers: { 'content-type': 'text/plain' }
        });
      } else {
        return new Response('Allowed content', {
          status: 200,
          headers: { 'content-type': 'text/plain' }
        });
      }
    }) as any;

    const input = { ...testInput, user_agent: 'TestBot/1.0' };
    const result = await createCrawlerRequest(input);

    // TestBot should be allowed since we're not accessing /private/
    expect(result.content).toBe('Allowed content');
    expect(result.error_message).toBe(null);
  });
});