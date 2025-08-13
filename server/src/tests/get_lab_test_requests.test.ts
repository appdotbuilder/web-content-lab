import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { labTestRequestsTable } from '../db/schema';
import { getLabTestRequests } from '../handlers/get_lab_test_requests';

describe('getLabTestRequests', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return empty array when no lab test requests exist', async () => {
    const result = await getLabTestRequests();
    expect(result).toEqual([]);
  });

  it('should fetch single lab test request with all fields', async () => {
    // Create test data
    const testHeaders = { 'Content-Type': 'text/html', 'Server': 'nginx' };
    await db.insert(labTestRequestsTable)
      .values({
        url: 'https://example.com',
        security_level: 'high',
        page_title: 'Test Page',
        status_code: 200,
        content: '<html><body>Test content</body></html>',
        filtered_content: '<body>Test content</body>',
        content_type: 'text/html',
        response_headers: JSON.stringify(testHeaders),
        error_message: null
      })
      .execute();

    const result = await getLabTestRequests();

    expect(result).toHaveLength(1);
    expect(result[0].url).toEqual('https://example.com');
    expect(result[0].security_level).toEqual('high');
    expect(result[0].page_title).toEqual('Test Page');
    expect(result[0].status_code).toEqual(200);
    expect(result[0].content).toEqual('<html><body>Test content</body></html>');
    expect(result[0].filtered_content).toEqual('<body>Test content</body>');
    expect(result[0].content_type).toEqual('text/html');
    expect(result[0].response_headers).toEqual(testHeaders);
    expect(result[0].error_message).toBeNull();
    expect(result[0].id).toBeDefined();
    expect(result[0].created_at).toBeInstanceOf(Date);
  });

  it('should handle lab test request with null response_headers', async () => {
    await db.insert(labTestRequestsTable)
      .values({
        url: 'https://example.com',
        security_level: 'low',
        page_title: null,
        status_code: null,
        content: null,
        filtered_content: null,
        content_type: null,
        response_headers: null,
        error_message: 'Connection timeout'
      })
      .execute();

    const result = await getLabTestRequests();

    expect(result).toHaveLength(1);
    expect(result[0].response_headers).toBeNull();
    expect(result[0].error_message).toEqual('Connection timeout');
    expect(result[0].page_title).toBeNull();
    expect(result[0].status_code).toBeNull();
    expect(result[0].content).toBeNull();
    expect(result[0].filtered_content).toBeNull();
    expect(result[0].content_type).toBeNull();
  });

  it('should fetch multiple lab test requests ordered by creation date (newest first)', async () => {
    const now = new Date();
    const oneHourAgo = new Date(now.getTime() - 3600000);
    const twoHoursAgo = new Date(now.getTime() - 7200000);

    // Insert test data with different timestamps
    await db.insert(labTestRequestsTable)
      .values([
        {
          url: 'https://first.com',
          security_level: 'low',
          created_at: twoHoursAgo
        },
        {
          url: 'https://second.com',
          security_level: 'medium',
          created_at: oneHourAgo
        },
        {
          url: 'https://third.com',
          security_level: 'high',
          created_at: now
        }
      ])
      .execute();

    const result = await getLabTestRequests();

    expect(result).toHaveLength(3);
    // Should be ordered by creation date (newest first)
    expect(result[0].url).toEqual('https://third.com');
    expect(result[1].url).toEqual('https://second.com');
    expect(result[2].url).toEqual('https://first.com');
    expect(result[0].created_at >= result[1].created_at).toBe(true);
    expect(result[1].created_at >= result[2].created_at).toBe(true);
  });

  it('should handle complex response headers JSON parsing', async () => {
    const complexHeaders = {
      'Content-Type': 'application/json; charset=utf-8',
      'Set-Cookie': 'session=abc123; HttpOnly, theme=dark; Path=/',
      'X-Custom-Header': 'custom-value',
      'Cache-Control': 'no-cache, no-store, must-revalidate'
    };

    await db.insert(labTestRequestsTable)
      .values({
        url: 'https://api.example.com',
        security_level: 'strict',
        page_title: 'API Response',
        status_code: 201,
        content: '{"success": true}',
        filtered_content: '{"success": true}',
        content_type: 'application/json',
        response_headers: JSON.stringify(complexHeaders),
        error_message: null
      })
      .execute();

    const result = await getLabTestRequests();

    expect(result).toHaveLength(1);
    expect(result[0].response_headers).toEqual(complexHeaders);
    expect(result[0].response_headers!['Content-Type']).toEqual('application/json; charset=utf-8');
    expect(result[0].response_headers!['Set-Cookie']).toEqual('session=abc123; HttpOnly, theme=dark; Path=/');
    expect(result[0].response_headers!['X-Custom-Header']).toEqual('custom-value');
  });

  it('should handle all security levels correctly', async () => {
    const securityLevels = ['low', 'medium', 'high', 'strict'] as const;

    // Insert test data with different security levels
    for (const level of securityLevels) {
      await db.insert(labTestRequestsTable)
        .values({
          url: `https://${level}.example.com`,
          security_level: level,
          page_title: `${level.charAt(0).toUpperCase() + level.slice(1)} Security Page`,
          status_code: 200,
          content: `<html><title>${level}</title></html>`,
          filtered_content: `<title>${level}</title>`
        })
        .execute();
    }

    const result = await getLabTestRequests();

    expect(result).toHaveLength(4);
    
    // Verify all security levels are present
    const resultSecurityLevels = result.map(r => r.security_level).sort();
    expect(resultSecurityLevels).toEqual(['high', 'low', 'medium', 'strict']);

    // Verify each security level has correct data
    securityLevels.forEach(level => {
      const levelResult = result.find(r => r.security_level === level);
      expect(levelResult).toBeDefined();
      expect(levelResult!.url).toEqual(`https://${level}.example.com`);
      expect(levelResult!.page_title).toEqual(`${level.charAt(0).toUpperCase() + level.slice(1)} Security Page`);
    });
  });

  it('should handle requests with error messages and failed statuses', async () => {
    await db.insert(labTestRequestsTable)
      .values([
        {
          url: 'https://notfound.example.com',
          security_level: 'medium',
          page_title: null,
          status_code: 404,
          content: '<html><body>Not Found</body></html>',
          filtered_content: '<body>Not Found</body>',
          content_type: 'text/html',
          response_headers: JSON.stringify({ 'Content-Type': 'text/html' }),
          error_message: null
        },
        {
          url: 'https://timeout.example.com',
          security_level: 'high',
          page_title: null,
          status_code: null,
          content: null,
          filtered_content: null,
          content_type: null,
          response_headers: null,
          error_message: 'Request timeout after 30 seconds'
        }
      ])
      .execute();

    const result = await getLabTestRequests();

    expect(result).toHaveLength(2);
    
    const notFoundResult = result.find(r => r.status_code === 404);
    expect(notFoundResult).toBeDefined();
    expect(notFoundResult!.url).toEqual('https://notfound.example.com');
    expect(notFoundResult!.content).toEqual('<html><body>Not Found</body></html>');
    expect(notFoundResult!.error_message).toBeNull();

    const timeoutResult = result.find(r => r.error_message?.includes('timeout'));
    expect(timeoutResult).toBeDefined();
    expect(timeoutResult!.url).toEqual('https://timeout.example.com');
    expect(timeoutResult!.status_code).toBeNull();
    expect(timeoutResult!.content).toBeNull();
    expect(timeoutResult!.response_headers).toBeNull();
  });
});