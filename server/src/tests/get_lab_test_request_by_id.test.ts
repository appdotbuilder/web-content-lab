import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { labTestRequestsTable } from '../db/schema';
import { getLabTestRequestById } from '../handlers/get_lab_test_request_by_id';

describe('getLabTestRequestById', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return lab test request when found', async () => {
    // Create a test lab test request
    const testData = {
      url: 'https://example.com',
      security_level: 'medium' as const,
      page_title: 'Test Page',
      status_code: 200,
      content: '<html><body>Test content</body></html>',
      filtered_content: '<body>Test content</body>',
      content_type: 'text/html',
      response_headers: JSON.stringify({ 'content-type': 'text/html', 'server': 'nginx' }),
      error_message: null
    };

    const insertResult = await db.insert(labTestRequestsTable)
      .values(testData)
      .returning()
      .execute();

    const insertedId = insertResult[0].id;

    // Test the handler
    const result = await getLabTestRequestById(insertedId);

    expect(result).not.toBeNull();
    expect(result!.id).toEqual(insertedId);
    expect(result!.url).toEqual('https://example.com');
    expect(result!.security_level).toEqual('medium');
    expect(result!.page_title).toEqual('Test Page');
    expect(result!.status_code).toEqual(200);
    expect(result!.content).toEqual('<html><body>Test content</body></html>');
    expect(result!.filtered_content).toEqual('<body>Test content</body>');
    expect(result!.content_type).toEqual('text/html');
    expect(result!.response_headers).toEqual({ 'content-type': 'text/html', 'server': 'nginx' });
    expect(result!.error_message).toBeNull();
    expect(result!.created_at).toBeInstanceOf(Date);
  });

  it('should return null when lab test request not found', async () => {
    const result = await getLabTestRequestById(99999);
    expect(result).toBeNull();
  });

  it('should handle null response_headers correctly', async () => {
    // Create a test lab test request without response_headers
    const testData = {
      url: 'https://example.com',
      security_level: 'high' as const,
      page_title: null,
      status_code: null,
      content: null,
      filtered_content: null,
      content_type: null,
      response_headers: null,
      error_message: 'Connection timeout'
    };

    const insertResult = await db.insert(labTestRequestsTable)
      .values(testData)
      .returning()
      .execute();

    const insertedId = insertResult[0].id;

    const result = await getLabTestRequestById(insertedId);

    expect(result).not.toBeNull();
    expect(result!.id).toEqual(insertedId);
    expect(result!.url).toEqual('https://example.com');
    expect(result!.security_level).toEqual('high');
    expect(result!.page_title).toBeNull();
    expect(result!.status_code).toBeNull();
    expect(result!.content).toBeNull();
    expect(result!.filtered_content).toBeNull();
    expect(result!.content_type).toBeNull();
    expect(result!.response_headers).toBeNull();
    expect(result!.error_message).toEqual('Connection timeout');
    expect(result!.created_at).toBeInstanceOf(Date);
  });

  it('should handle invalid JSON in response_headers gracefully', async () => {
    // Create a test lab test request with invalid JSON response_headers
    const testData = {
      url: 'https://example.com',
      security_level: 'low' as const,
      page_title: 'Test Page',
      status_code: 200,
      content: '<html><body>Test</body></html>',
      filtered_content: '<body>Test</body>',
      content_type: 'text/html',
      response_headers: '{"invalid": json}', // Invalid JSON
      error_message: null
    };

    const insertResult = await db.insert(labTestRequestsTable)
      .values(testData)
      .returning()
      .execute();

    const insertedId = insertResult[0].id;

    const result = await getLabTestRequestById(insertedId);

    expect(result).not.toBeNull();
    expect(result!.id).toEqual(insertedId);
    expect(result!.response_headers).toBeNull(); // Should be null due to parse error
    expect(result!.url).toEqual('https://example.com');
    expect(result!.security_level).toEqual('low');
  });

  it('should handle different security levels correctly', async () => {
    // Test all security levels
    const securityLevels = ['low', 'medium', 'high', 'strict'] as const;
    const insertedIds: number[] = [];

    // Insert test data for each security level
    for (const level of securityLevels) {
      const testData = {
        url: `https://example-${level}.com`,
        security_level: level,
        page_title: `Test Page ${level}`,
        status_code: 200,
        content: `<html><body>Test ${level}</body></html>`,
        filtered_content: `<body>Test ${level}</body>`,
        content_type: 'text/html',
        response_headers: JSON.stringify({ 'security-level': level }),
        error_message: null
      };

      const insertResult = await db.insert(labTestRequestsTable)
        .values(testData)
        .returning()
        .execute();

      insertedIds.push(insertResult[0].id);
    }

    // Test each security level
    for (let i = 0; i < securityLevels.length; i++) {
      const result = await getLabTestRequestById(insertedIds[i]);
      
      expect(result).not.toBeNull();
      expect(result!.security_level).toEqual(securityLevels[i]);
      expect(result!.url).toEqual(`https://example-${securityLevels[i]}.com`);
      expect(result!.page_title).toEqual(`Test Page ${securityLevels[i]}`);
      expect(result!.response_headers).toEqual({ 'security-level': securityLevels[i] });
    }
  });

  it('should handle complex response_headers JSON correctly', async () => {
    const complexHeaders = {
      'content-type': 'application/json',
      'cache-control': 'no-cache, no-store, must-revalidate',
      'x-custom-header': 'custom-value',
      'set-cookie': 'sessionid=abc123; Path=/; HttpOnly',
      'server': 'nginx/1.18.0'
    };

    const testData = {
      url: 'https://api.example.com',
      security_level: 'strict' as const,
      page_title: 'API Response',
      status_code: 200,
      content: '{"message": "success"}',
      filtered_content: '{"message": "success"}',
      content_type: 'application/json',
      response_headers: JSON.stringify(complexHeaders),
      error_message: null
    };

    const insertResult = await db.insert(labTestRequestsTable)
      .values(testData)
      .returning()
      .execute();

    const insertedId = insertResult[0].id;

    const result = await getLabTestRequestById(insertedId);

    expect(result).not.toBeNull();
    expect(result!.response_headers).toEqual(complexHeaders);
    expect(result!.content_type).toEqual('application/json');
    expect(result!.security_level).toEqual('strict');
  });
});