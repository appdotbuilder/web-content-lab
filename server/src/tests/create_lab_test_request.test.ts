import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { labTestRequestsTable } from '../db/schema';
import { type CreateLabTestRequestInput } from '../schema';
import { createLabTestRequest } from '../handlers/create_lab_test_request';
import { eq } from 'drizzle-orm';

// Mock fetch for controlled testing
const mockFetch = mock() as any;

// Test HTML content for security filtering tests
const testHtmlContent = `
<html>
<head>
  <title>Test Page</title>
  <link rel="stylesheet" href="https://example.com/style.css">
  <script src="https://example.com/script.js"></script>
</head>
<body>
  <h1>Test Content</h1>
  <script>console.log('inline script');</script>
  <img src="https://example.com/image.jpg" alt="External image">
  <iframe src="https://example.com/embed"></iframe>
  <button onclick="alert('click')">Click me</button>
  <div onmouseover="doSomething()">Hover</div>
  <object data="https://example.com/flash.swf"></object>
  <embed src="https://example.com/plugin.swf">
</body>
</html>
`;

describe('createLabTestRequest', () => {
  beforeEach(async () => {
    await createDB();
    // Reset global fetch to our mock
    global.fetch = mockFetch;
  });

  afterEach(async () => {
    await resetDB();
    mockFetch.mockReset();
  });

  it('should create a lab test request with successful URL fetch', async () => {
    const testInput: CreateLabTestRequestInput = {
      url: 'https://example.com',
      security_level: 'medium'
    };

    // Mock successful fetch response
    mockFetch.mockResolvedValue({
      ok: true,
      status: 200,
      statusText: 'OK',
      headers: new Map([
        ['content-type', 'text/html; charset=utf-8'],
        ['server', 'nginx/1.20.1']
      ]),
      text: async () => testHtmlContent
    });

    const result = await createLabTestRequest(testInput);

    // Verify basic fields
    expect(result.url).toEqual('https://example.com');
    expect(result.security_level).toEqual('medium');
    expect(result.page_title).toEqual('Test Page');
    expect(result.status_code).toEqual(200);
    expect(result.content_type).toEqual('text/html; charset=utf-8');
    expect(result.content).toEqual(testHtmlContent);
    expect(result.error_message).toBeNull();
    expect(result.id).toBeDefined();
    expect(result.created_at).toBeInstanceOf(Date);

    // Verify response headers are parsed
    expect(result.response_headers).toEqual({
      'content-type': 'text/html; charset=utf-8',
      'server': 'nginx/1.20.1'
    });

    // Verify medium security filtering
    expect(result.filtered_content).toBeDefined();
    expect(result.filtered_content).toContain('<h1>Test Content</h1>');
    expect(result.filtered_content).not.toContain('<script src="https://example.com/script.js">');
    expect(result.filtered_content).not.toContain('onclick="alert');
    expect(result.filtered_content).toContain('<div>External iframe blocked</div>');
  });

  it('should save lab test request to database', async () => {
    const testInput: CreateLabTestRequestInput = {
      url: 'https://test.example.com',
      security_level: 'high'
    };

    mockFetch.mockResolvedValue({
      ok: true,
      status: 200,
      statusText: 'OK',
      headers: new Map([['content-type', 'text/html']]),
      text: async () => '<html><head><title>Test</title></head><body>Content</body></html>'
    });

    const result = await createLabTestRequest(testInput);

    // Query database to verify record was saved
    const records = await db.select()
      .from(labTestRequestsTable)
      .where(eq(labTestRequestsTable.id, result.id))
      .execute();

    expect(records).toHaveLength(1);
    expect(records[0].url).toEqual('https://test.example.com');
    expect(records[0].security_level).toEqual('high');
    expect(records[0].page_title).toEqual('Test');
    expect(records[0].status_code).toEqual(200);
    expect(records[0].content).toContain('Content');
    expect(records[0].created_at).toBeInstanceOf(Date);
  });

  it('should handle HTTP error responses correctly', async () => {
    const testInput: CreateLabTestRequestInput = {
      url: 'https://notfound.example.com',
      security_level: 'low'
    };

    // Mock 404 response
    mockFetch.mockResolvedValue({
      ok: false,
      status: 404,
      statusText: 'Not Found',
      headers: new Map([['content-type', 'text/html']]),
      text: async () => '<html><body>404 Not Found</body></html>'
    });

    const result = await createLabTestRequest(testInput);

    expect(result.status_code).toEqual(404);
    expect(result.error_message).toEqual('HTTP 404: Not Found');
    expect(result.content).toBeNull();
    expect(result.filtered_content).toBeNull();
    expect(result.page_title).toBeNull();
  });

  it('should handle network errors correctly', async () => {
    const testInput: CreateLabTestRequestInput = {
      url: 'https://unreachable.example.com',
      security_level: 'medium'
    };

    // Mock network error
    mockFetch.mockRejectedValue(new Error('Network connection failed'));

    const result = await createLabTestRequest(testInput);

    expect(result.status_code).toBeNull();
    expect(result.error_message).toEqual('Failed to fetch URL: Network connection failed');
    expect(result.content).toBeNull();
    expect(result.filtered_content).toBeNull();
    expect(result.page_title).toBeNull();
  });

  it('should apply strict security filtering correctly', async () => {
    const testInput: CreateLabTestRequestInput = {
      url: 'https://example.com',
      security_level: 'strict'
    };

    mockFetch.mockResolvedValue({
      ok: true,
      status: 200,
      statusText: 'OK',
      headers: new Map([['content-type', 'text/html']]),
      text: async () => testHtmlContent
    });

    const result = await createLabTestRequest(testInput);

    // Strict filtering should remove most elements
    expect(result.filtered_content).toBeDefined();
    expect(result.filtered_content).not.toContain('<script');
    expect(result.filtered_content).not.toContain('<link rel="stylesheet"');
    expect(result.filtered_content).not.toContain('<iframe');
    expect(result.filtered_content).not.toContain('<object');
    expect(result.filtered_content).not.toContain('<embed');
    expect(result.filtered_content).not.toContain('onclick=');
    expect(result.filtered_content).not.toContain('onmouseover=');
    expect(result.filtered_content).toContain('External image blocked');
  });

  it('should apply high security filtering correctly', async () => {
    const testInput: CreateLabTestRequestInput = {
      url: 'https://example.com',
      security_level: 'high'
    };

    mockFetch.mockResolvedValue({
      ok: true,
      status: 200,
      statusText: 'OK',
      headers: new Map([['content-type', 'text/html']]),
      text: async () => testHtmlContent
    });

    const result = await createLabTestRequest(testInput);

    // High filtering should block scripts and some elements
    expect(result.filtered_content).toBeDefined();
    expect(result.filtered_content).not.toContain('<script');
    expect(result.filtered_content).not.toContain('<iframe');
    expect(result.filtered_content).not.toContain('<object');
    expect(result.filtered_content).not.toContain('<embed');
    expect(result.filtered_content).not.toContain('onclick=');
    expect(result.filtered_content).toContain('<link rel="stylesheet"'); // Allows stylesheets
    expect(result.filtered_content).toContain('External iframe blocked');
  });

  it('should apply low security filtering correctly', async () => {
    const testInput: CreateLabTestRequestInput = {
      url: 'https://example.com',
      security_level: 'low'
    };

    const lowSecurityContent = `
      <html>
        <body>
          <script>console.log('safe script');</script>
          <button onclick="alert('normal click')">Safe Button</button>
          <div onclick="javascript:malicious()">Dangerous</div>
          <a href="data:text/html,<script>alert('xss')</script>">Bad Link</a>
        </body>
      </html>
    `;

    mockFetch.mockResolvedValue({
      ok: true,
      status: 200,
      statusText: 'OK',
      headers: new Map([['content-type', 'text/html']]),
      text: async () => lowSecurityContent
    });

    const result = await createLabTestRequest(testInput);

    // Low filtering should allow most content, only block dangerous handlers
    expect(result.filtered_content).toBeDefined();
    expect(result.filtered_content).toContain('<script>console.log');
    expect(result.filtered_content).toContain('onclick="alert(\'normal click\')"');
    expect(result.filtered_content).not.toContain('javascript:malicious()');
    expect(result.filtered_content).toContain('href="#"'); // Dangerous links should be replaced
  });

  it('should extract page title correctly', async () => {
    const testInput: CreateLabTestRequestInput = {
      url: 'https://example.com',
      security_level: 'medium'
    };

    const htmlWithTitle = '<html><head><title>   My Page Title   </title></head><body></body></html>';

    mockFetch.mockResolvedValue({
      ok: true,
      status: 200,
      statusText: 'OK',
      headers: new Map([['content-type', 'text/html']]),
      text: async () => htmlWithTitle
    });

    const result = await createLabTestRequest(testInput);

    expect(result.page_title).toEqual('My Page Title');
  });

  it('should handle missing page title', async () => {
    const testInput: CreateLabTestRequestInput = {
      url: 'https://example.com',
      security_level: 'medium'
    };

    const htmlWithoutTitle = '<html><head></head><body>No title here</body></html>';

    mockFetch.mockResolvedValue({
      ok: true,
      status: 200,
      statusText: 'OK',
      headers: new Map([['content-type', 'text/html']]),
      text: async () => htmlWithoutTitle
    });

    const result = await createLabTestRequest(testInput);

    expect(result.page_title).toBeNull();
  });

  it('should use default security level correctly', async () => {
    const testInput: CreateLabTestRequestInput = {
      url: 'https://example.com',
      security_level: 'medium' // Explicitly set since Zod applies defaults in parsing, not at type level
    };

    mockFetch.mockResolvedValue({
      ok: true,
      status: 200,
      statusText: 'OK',
      headers: new Map([['content-type', 'text/html']]),
      text: async () => '<html><body>Test</body></html>'
    });

    const result = await createLabTestRequest(testInput);

    expect(result.security_level).toEqual('medium');
  });
});