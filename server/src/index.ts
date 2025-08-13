import { initTRPC } from '@trpc/server';
import { createHTTPServer } from '@trpc/server/adapters/standalone';
import 'dotenv/config';
import cors from 'cors';
import superjson from 'superjson';
import { z } from 'zod';

// Import schemas
import { 
  createCrawlerRequestInputSchema,
  createLabTestRequestInputSchema
} from './schema';

// Import handlers
import { createCrawlerRequest } from './handlers/create_crawler_request';
import { createLabTestRequest } from './handlers/create_lab_test_request';
import { getCrawlerRequests } from './handlers/get_crawler_requests';
import { getLabTestRequests } from './handlers/get_lab_test_requests';
import { getCrawlerRequestById } from './handlers/get_crawler_request_by_id';
import { getLabTestRequestById } from './handlers/get_lab_test_request_by_id';

const t = initTRPC.create({
  transformer: superjson,
});

const publicProcedure = t.procedure;
const router = t.router;

const appRouter = router({
  // Health check endpoint
  healthcheck: publicProcedure.query(() => {
    return { status: 'ok', timestamp: new Date().toISOString() };
  }),

  // Crawler endpoints
  createCrawlerRequest: publicProcedure
    .input(createCrawlerRequestInputSchema)
    .mutation(({ input }) => createCrawlerRequest(input)),
  
  getCrawlerRequests: publicProcedure
    .query(() => getCrawlerRequests()),
  
  getCrawlerRequestById: publicProcedure
    .input(z.object({ id: z.number() }))
    .query(({ input }) => getCrawlerRequestById(input.id)),

  // Lab test endpoints
  createLabTestRequest: publicProcedure
    .input(createLabTestRequestInputSchema)
    .mutation(({ input }) => createLabTestRequest(input)),
  
  getLabTestRequests: publicProcedure
    .query(() => getLabTestRequests()),
  
  getLabTestRequestById: publicProcedure
    .input(z.object({ id: z.number() }))
    .query(({ input }) => getLabTestRequestById(input.id)),
});

export type AppRouter = typeof appRouter;

async function start() {
  const port = process.env['SERVER_PORT'] || 2022;
  const server = createHTTPServer({
    middleware: (req, res, next) => {
      cors()(req, res, next);
    },
    router: appRouter,
    createContext() {
      return {};
    },
  });
  server.listen(port);
  console.log(`TRPC server listening at port: ${port}`);
}

start();