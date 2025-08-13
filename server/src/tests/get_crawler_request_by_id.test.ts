import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { crawlerRequestsTable } from '../db/schema';
import { getCrawlerRequestById } from '../handlers/get_crawler_request_by_id';

// Test data
const testCrawlerRequest = {
  url: 'https://example.com',
  user_agent: 'TestBot/1.0',
  respect_robots_txt: true,
  custom_headers: JSON.stringify([
    { name: 'X-Test-Header', value: 'test-value' },
    { name: 'Authorization', value: 'Bearer token123' }
  ]),
  status_code: 200,
  content: '<html><head><title>Test Page</title></head><body>Test content</body></html>',
  content_type: 'text/html',
  response_headers: JSON.stringify({
    'content-type': 'text/html; charset=utf-8',
    'server': 'nginx/1.20.1',
    'x-powered-by': 'Express'
  }),
  error_message: null
};

const testCrawlerRequestMinimal = {
  url: 'https://minimal.com',
  user_agent: null,
  respect_robots_txt: false,
  custom_headers: JSON.stringify([]),
  status_code: null,
  content: null,
  content_type: null,
  response_headers: null,
  error_message: 'Connection timeout'
};

describe('getCrawlerRequestById', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return crawler request when found', async () => {
    // Insert test data
    const insertResult = await db.insert(crawlerRequestsTable)
      .values(testCrawlerRequest)
      .returning()
      .execute();

    const insertedRequest = insertResult[0];

    // Get the crawler request by ID
    const result = await getCrawlerRequestById(insertedRequest.id);

    // Verify the result
    expect(result).not.toBeNull();
    expect(result!.id).toEqual(insertedRequest.id);
    expect(result!.url).toEqual('https://example.com');
    expect(result!.user_agent).toEqual('TestBot/1.0');
    expect(result!.respect_robots_txt).toEqual(true);
    expect(result!.status_code).toEqual(200);
    expect(result!.content).toEqual('<html><head><title>Test Page</title></head><body>Test content</body></html>');
    expect(result!.content_type).toEqual('text/html');
    expect(result!.error_message).toBeNull();
    expect(result!.created_at).toBeInstanceOf(Date);
  });

  it('should parse custom_headers JSON correctly', async () => {
    // Insert test data
    const insertResult = await db.insert(crawlerRequestsTable)
      .values(testCrawlerRequest)
      .returning()
      .execute();

    const insertedRequest = insertResult[0];

    // Get the crawler request by ID
    const result = await getCrawlerRequestById(insertedRequest.id);

    // Verify custom_headers are parsed correctly
    expect(result!.custom_headers).toEqual([
      { name: 'X-Test-Header', value: 'test-value' },
      { name: 'Authorization', value: 'Bearer token123' }
    ]);
  });

  it('should parse response_headers JSON correctly', async () => {
    // Insert test data
    const insertResult = await db.insert(crawlerRequestsTable)
      .values(testCrawlerRequest)
      .returning()
      .execute();

    const insertedRequest = insertResult[0];

    // Get the crawler request by ID
    const result = await getCrawlerRequestById(insertedRequest.id);

    // Verify response_headers are parsed correctly
    expect(result!.response_headers).toEqual({
      'content-type': 'text/html; charset=utf-8',
      'server': 'nginx/1.20.1',
      'x-powered-by': 'Express'
    });
  });

  it('should handle minimal crawler request with null values', async () => {
    // Insert minimal test data
    const insertResult = await db.insert(crawlerRequestsTable)
      .values(testCrawlerRequestMinimal)
      .returning()
      .execute();

    const insertedRequest = insertResult[0];

    // Get the crawler request by ID
    const result = await getCrawlerRequestById(insertedRequest.id);

    // Verify the result with null values
    expect(result).not.toBeNull();
    expect(result!.id).toEqual(insertedRequest.id);
    expect(result!.url).toEqual('https://minimal.com');
    expect(result!.user_agent).toBeNull();
    expect(result!.respect_robots_txt).toEqual(false);
    expect(result!.custom_headers).toEqual([]);
    expect(result!.status_code).toBeNull();
    expect(result!.content).toBeNull();
    expect(result!.content_type).toBeNull();
    expect(result!.response_headers).toBeNull();
    expect(result!.error_message).toEqual('Connection timeout');
    expect(result!.created_at).toBeInstanceOf(Date);
  });

  it('should return null when crawler request not found', async () => {
    // Try to get a non-existent crawler request
    const result = await getCrawlerRequestById(99999);

    // Should return null
    expect(result).toBeNull();
  });

  it('should handle malformed JSON gracefully', async () => {
    // Insert data with malformed JSON
    const malformedData = {
      ...testCrawlerRequest,
      custom_headers: 'invalid json {',
      response_headers: 'also invalid json ['
    };

    const insertResult = await db.insert(crawlerRequestsTable)
      .values(malformedData)
      .returning()
      .execute();

    const insertedRequest = insertResult[0];

    // Get the crawler request by ID
    const result = await getCrawlerRequestById(insertedRequest.id);

    // Should handle malformed JSON gracefully
    expect(result).not.toBeNull();
    expect(result!.custom_headers).toEqual([]); // Falls back to empty array
    expect(result!.response_headers).toBeNull(); // Falls back to null
  });

  it('should handle empty JSON strings correctly', async () => {
    // Insert data with empty JSON strings
    const emptyJsonData = {
      ...testCrawlerRequest,
      custom_headers: '',
      response_headers: ''
    };

    const insertResult = await db.insert(crawlerRequestsTable)
      .values(emptyJsonData)
      .returning()
      .execute();

    const insertedRequest = insertResult[0];

    // Get the crawler request by ID
    const result = await getCrawlerRequestById(insertedRequest.id);

    // Should handle empty JSON strings
    expect(result).not.toBeNull();
    expect(result!.custom_headers).toEqual([]); // Falls back to empty array
    expect(result!.response_headers).toBeNull(); // Falls back to null
  });
});