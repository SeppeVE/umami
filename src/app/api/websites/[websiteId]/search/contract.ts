import { z } from 'zod';
import { withDateRange } from '@/lib/schema';
import { defineOperation } from '@/openapi/operation';
import { badRequestResponse, jsonResponse, unauthorizedResponse } from '@/openapi/schemas';
import { websiteIdPathSchema } from '../../response-schema';

const searchItemSchema = z.object({
  label: z.string(),
  clicks: z.number(),
  impressions: z.number(),
  ctr: z.number(),
  position: z.number().nullable(),
});

const searchSourceSchema = z
  .object({
    configured: z.boolean(),
    site: z.string().optional(),
    error: z.string().optional(),
    totals: z
      .object({
        clicks: z.number(),
        impressions: z.number(),
        ctr: z.number(),
        position: z.number().nullable(),
      })
      .optional(),
    daily: z
      .array(z.object({ x: z.string(), clicks: z.number(), impressions: z.number() }))
      .optional(),
    queries: z.array(searchItemSchema).optional(),
    pages: z.array(searchItemSchema).optional(),
  })
  .meta({ id: 'SearchSource' });

const websiteSearchSchema = z
  .object({
    google: searchSourceSchema,
    bing: searchSourceSchema,
  })
  .meta({ id: 'WebsiteSearch' });

const getWebsiteSearchOperation = defineOperation({
  method: 'get',
  path: '/api/websites/{websiteId}/search',
  audience: 'internal',
  auth: 'bearer',
  operation: {
    operationId: 'getWebsiteSearch',
    summary: 'Get search engine data',
    description:
      'Returns clicks, impressions, top queries and top pages from Google Search Console and Bing Webmaster Tools for the website domain.',
    tags: ['Websites'],
    requestParams: {
      path: websiteIdPathSchema,
      query: withDateRange(),
    },
    responses: {
      '200': jsonResponse(websiteSearchSchema, 'Search engine data per source.'),
      '400': badRequestResponse,
      '401': unauthorizedResponse,
    },
  },
});

export const operations = [getWebsiteSearchOperation] as const;
