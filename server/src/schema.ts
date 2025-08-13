import { z } from 'zod';

// Security level enum for lab test page
export const securityLevelSchema = z.enum(['low', 'medium', 'high', 'strict']);
export type SecurityLevel = z.infer<typeof securityLevelSchema>;

// Custom HTTP headers schema
export const httpHeaderSchema = z.object({
  name: z.string().min(1),
  value: z.string()
});
export type HttpHeader = z.infer<typeof httpHeaderSchema>;

// Web crawler request schema
export const crawlerRequestSchema = z.object({
  id: z.number(),
  url: z.string().url(),
  user_agent: z.string().optional(),
  respect_robots_txt: z.boolean().default(true),
  custom_headers: z.array(httpHeaderSchema).default([]),
  status_code: z.number().int().nullable(),
  content: z.string().nullable(),
  content_type: z.string().nullable(),
  response_headers: z.string().nullable(), // JSON string of response headers
  error_message: z.string().nullable(),
  created_at: z.coerce.date()
});
export type CrawlerRequest = z.infer<typeof crawlerRequestSchema>;

// Lab test request schema
export const labTestRequestSchema = z.object({
  id: z.number(),
  url: z.string().url(),
  security_level: securityLevelSchema,
  page_title: z.string().nullable(),
  status_code: z.number().int().nullable(),
  content: z.string().nullable(),
  filtered_content: z.string().nullable(), // Content after security filtering
  content_type: z.string().nullable(),
  response_headers: z.string().nullable(), // JSON string of response headers
  error_message: z.string().nullable(),
  created_at: z.coerce.date()
});
export type LabTestRequest = z.infer<typeof labTestRequestSchema>;

// Input schema for creating crawler requests
export const createCrawlerRequestInputSchema = z.object({
  url: z.string().url(),
  user_agent: z.string().optional(),
  respect_robots_txt: z.boolean().default(true),
  custom_headers: z.array(httpHeaderSchema).default([])
});
export type CreateCrawlerRequestInput = z.infer<typeof createCrawlerRequestInputSchema>;

// Input schema for creating lab test requests
export const createLabTestRequestInputSchema = z.object({
  url: z.string().url(),
  security_level: securityLevelSchema.default('medium')
});
export type CreateLabTestRequestInput = z.infer<typeof createLabTestRequestInputSchema>;

// Response schema for crawler results
export const crawlerResponseSchema = z.object({
  id: z.number(),
  url: z.string(),
  user_agent: z.string().nullable(),
  respect_robots_txt: z.boolean(),
  custom_headers: z.array(httpHeaderSchema),
  status_code: z.number().int().nullable(),
  content: z.string().nullable(),
  content_type: z.string().nullable(),
  response_headers: z.record(z.string()).nullable(), // Parsed response headers
  error_message: z.string().nullable(),
  created_at: z.coerce.date()
});
export type CrawlerResponse = z.infer<typeof crawlerResponseSchema>;

// Response schema for lab test results
export const labTestResponseSchema = z.object({
  id: z.number(),
  url: z.string(),
  security_level: securityLevelSchema,
  page_title: z.string().nullable(),
  status_code: z.number().int().nullable(),
  content: z.string().nullable(),
  filtered_content: z.string().nullable(),
  content_type: z.string().nullable(),
  response_headers: z.record(z.string()).nullable(), // Parsed response headers
  error_message: z.string().nullable(),
  created_at: z.coerce.date()
});
export type LabTestResponse = z.infer<typeof labTestResponseSchema>;