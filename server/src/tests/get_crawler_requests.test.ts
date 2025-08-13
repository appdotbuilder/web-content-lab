import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { crawlerRequestsTable } from '../db/schema';
import { getCrawlerRequests } from '../handlers/get_crawler_requests';

describe('getCrawlerRequests', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return empty array when no crawler requests exist', async () => {
    const results = await getCrawlerRequests();
    
    expect(results).toEqual([]);
  });

  it('should return crawler requests with proper field mapping', async () => {
    // Insert test data
    const testData = {
      url: 'https://example.com',
      user_agent: 'TestBot/1.0',
      respect_robots_txt: true,
      custom_headers: JSON.stringify([{ name: 'Authorization', value: 'Bearer token' }]),
      status_code: 200,
      content: '<html><body>Test content</body></html>',
      content_type: 'text/html',
      response_headers: JSON.stringify({ 'content-length': '1024', 'server': 'nginx' }),
      error_message: null
    };

    await db.insert(crawlerRequestsTable)
      .values(testData)
      .execute();

    const results = await getCrawlerRequests();

    expect(results).toHaveLength(1);
    const result = results[0];
    
    expect(result.id).toBeDefined();
    expect(result.url).toEqual('https://example.com');
    expect(result.user_agent).toEqual('TestBot/1.0');
    expect(result.respect_robots_txt).toEqual(true);
    expect(result.custom_headers).toEqual([{ name: 'Authorization', value: 'Bearer token' }]);
    expect(result.status_code).toEqual(200);
    expect(result.content).toEqual('<html><body>Test content</body></html>');
    expect(result.content_type).toEqual('text/html');
    expect(result.response_headers).toEqual({ 'content-length': '1024', 'server': 'nginx' });
    expect(result.error_message).toBeNull();
    expect(result.created_at).toBeInstanceOf(Date);
  });

  it('should handle null and optional fields correctly', async () => {
    // Insert minimal test data
    const testData = {
      url: 'https://minimal.com',
      respect_robots_txt: false,
      custom_headers: JSON.stringify([]),
      user_agent: null,
      status_code: null,
      content: null,
      content_type: null,
      response_headers: null,
      error_message: 'Connection timeout'
    };

    await db.insert(crawlerRequestsTable)
      .values(testData)
      .execute();

    const results = await getCrawlerRequests();

    expect(results).toHaveLength(1);
    const result = results[0];
    
    expect(result.url).toEqual('https://minimal.com');
    expect(result.user_agent).toBeNull();
    expect(result.respect_robots_txt).toEqual(false);
    expect(result.custom_headers).toEqual([]);
    expect(result.status_code).toBeNull();
    expect(result.content).toBeNull();
    expect(result.content_type).toBeNull();
    expect(result.response_headers).toBeNull();
    expect(result.error_message).toEqual('Connection timeout');
  });

  it('should handle malformed JSON gracefully', async () => {
    // Insert data with invalid JSON
    const testData = {
      url: 'https://malformed.com',
      respect_robots_txt: true,
      custom_headers: 'invalid json string',
      response_headers: '{"incomplete": json'
    };

    await db.insert(crawlerRequestsTable)
      .values(testData)
      .execute();

    const results = await getCrawlerRequests();

    expect(results).toHaveLength(1);
    const result = results[0];
    
    expect(result.custom_headers).toEqual([]); // Should default to empty array
    expect(result.response_headers).toBeNull(); // Should default to null
  });

  it('should order results by creation date (newest first)', async () => {
    // Insert multiple records with different timestamps
    const now = new Date();
    const earlier = new Date(now.getTime() - 60000); // 1 minute earlier
    const later = new Date(now.getTime() + 60000); // 1 minute later

    await db.insert(crawlerRequestsTable)
      .values([
        {
          url: 'https://first.com',
          respect_robots_txt: true,
          custom_headers: JSON.stringify([]),
          created_at: earlier
        },
        {
          url: 'https://second.com',
          respect_robots_txt: true,
          custom_headers: JSON.stringify([]),
          created_at: later
        },
        {
          url: 'https://third.com',
          respect_robots_txt: true,
          custom_headers: JSON.stringify([]),
          created_at: now
        }
      ])
      .execute();

    const results = await getCrawlerRequests();

    expect(results).toHaveLength(3);
    
    // Should be ordered newest first
    expect(results[0].url).toEqual('https://second.com');
    expect(results[1].url).toEqual('https://third.com');
    expect(results[2].url).toEqual('https://first.com');
    
    // Verify dates are in descending order
    expect(results[0].created_at >= results[1].created_at).toBe(true);
    expect(results[1].created_at >= results[2].created_at).toBe(true);
  });

  it('should handle custom headers as both array and JSON string', async () => {
    const headers = [
      { name: 'User-Agent', value: 'Custom Bot' },
      { name: 'Accept', value: 'text/html' }
    ];

    // Test with array (should be stored as JSON)
    await db.insert(crawlerRequestsTable)
      .values({
        url: 'https://array-headers.com',
        respect_robots_txt: true,
        custom_headers: headers // Direct array
      })
      .execute();

    // Test with JSON string
    await db.insert(crawlerRequestsTable)
      .values({
        url: 'https://json-headers.com',
        respect_robots_txt: true,
        custom_headers: JSON.stringify(headers) // JSON string
      })
      .execute();

    const results = await getCrawlerRequests();

    expect(results).toHaveLength(2);
    
    // Both should parse correctly to the same array structure
    results.forEach(result => {
      expect(result.custom_headers).toEqual(headers);
    });
  });

  it('should handle multiple requests with mixed data types', async () => {
    const requests = [
      {
        url: 'https://success.com',
        user_agent: 'Bot/1.0',
        respect_robots_txt: true,
        custom_headers: JSON.stringify([{ name: 'Auth', value: 'token' }]),
        status_code: 200,
        content: '<html>Success</html>',
        content_type: 'text/html',
        response_headers: JSON.stringify({ server: 'apache' }),
        error_message: null
      },
      {
        url: 'https://error.com',
        user_agent: null,
        respect_robots_txt: false,
        custom_headers: JSON.stringify([]),
        status_code: 404,
        content: null,
        content_type: null,
        response_headers: null,
        error_message: 'Page not found'
      },
      {
        url: 'https://timeout.com',
        user_agent: 'Crawler/2.0',
        respect_robots_txt: true,
        custom_headers: JSON.stringify([{ name: 'Timeout', value: '30' }]),
        status_code: null,
        content: null,
        content_type: null,
        response_headers: null,
        error_message: 'Request timeout'
      }
    ];

    await db.insert(crawlerRequestsTable)
      .values(requests)
      .execute();

    const results = await getCrawlerRequests();

    expect(results).toHaveLength(3);
    
    // Verify each result maintains proper data types and structure
    const successResult = results.find(r => r.url === 'https://success.com');
    expect(successResult?.status_code).toEqual(200);
    expect(successResult?.custom_headers).toEqual([{ name: 'Auth', value: 'token' }]);
    expect(successResult?.response_headers).toEqual({ server: 'apache' });
    
    const errorResult = results.find(r => r.url === 'https://error.com');
    expect(errorResult?.status_code).toEqual(404);
    expect(errorResult?.custom_headers).toEqual([]);
    expect(errorResult?.error_message).toEqual('Page not found');
    
    const timeoutResult = results.find(r => r.url === 'https://timeout.com');
    expect(timeoutResult?.status_code).toBeNull();
    expect(timeoutResult?.custom_headers).toEqual([{ name: 'Timeout', value: '30' }]);
    expect(timeoutResult?.error_message).toEqual('Request timeout');
  });
});