import { serial, text, pgTable, timestamp, integer, boolean, json, pgEnum } from 'drizzle-orm/pg-core';

// Security level enum for PostgreSQL
export const securityLevelEnum = pgEnum('security_level', ['low', 'medium', 'high', 'strict']);

// Crawler requests table
export const crawlerRequestsTable = pgTable('crawler_requests', {
  id: serial('id').primaryKey(),
  url: text('url').notNull(),
  user_agent: text('user_agent'), // Optional user agent
  respect_robots_txt: boolean('respect_robots_txt').notNull().default(true),
  custom_headers: json('custom_headers').notNull().default([]), // Array of header objects
  status_code: integer('status_code'), // HTTP status code response
  content: text('content'), // Fetched HTML content
  content_type: text('content_type'), // Response content type
  response_headers: text('response_headers'), // JSON string of response headers
  error_message: text('error_message'), // Error message if request failed
  created_at: timestamp('created_at').defaultNow().notNull()
});

// Lab test requests table
export const labTestRequestsTable = pgTable('lab_test_requests', {
  id: serial('id').primaryKey(),
  url: text('url').notNull(),
  security_level: securityLevelEnum('security_level').notNull().default('medium'),
  page_title: text('page_title'), // Extracted page title
  status_code: integer('status_code'), // HTTP status code response
  content: text('content'), // Original fetched content
  filtered_content: text('filtered_content'), // Content after security filtering
  content_type: text('content_type'), // Response content type
  response_headers: text('response_headers'), // JSON string of response headers
  error_message: text('error_message'), // Error message if request failed
  created_at: timestamp('created_at').defaultNow().notNull()
});

// TypeScript types for the table schemas
export type CrawlerRequest = typeof crawlerRequestsTable.$inferSelect; // For SELECT operations
export type NewCrawlerRequest = typeof crawlerRequestsTable.$inferInsert; // For INSERT operations

export type LabTestRequest = typeof labTestRequestsTable.$inferSelect; // For SELECT operations
export type NewLabTestRequest = typeof labTestRequestsTable.$inferInsert; // For INSERT operations

// Important: Export all tables and relations for proper query building
export const tables = { 
  crawlerRequests: crawlerRequestsTable,
  labTestRequests: labTestRequestsTable
};