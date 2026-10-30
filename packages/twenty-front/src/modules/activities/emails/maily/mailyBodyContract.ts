import { type JSONContent } from '@vidalco/tiptap-core-v2';
import {
  type CanvasTheme,
  parseCanonicalEmailDocument,
  parseJson,
} from 'twenty-shared/utils';
import { z } from 'zod';

import { type MailyCampaignBody, type MailyCampaignSource } from './types';

const isSafeSource = (value: unknown, depth = 0): boolean => {
  if (depth > 40) return false;
  if (value === null || typeof value !== 'object') return true;
  return Object.entries(value).every(
    ([key, child]) =>
      !['__proto__', 'prototype', 'constructor', 'innerHTML'].includes(key) &&
      !/^on[a-z]/i.test(key) &&
      isSafeSource(child, depth + 1),
  );
};

const SOURCE_SCHEMA = z.object({
  format: z.literal('vidalco-maily'),
  version: z.literal(1),
  contentJson: z
    .object({ type: z.literal('doc'), content: z.array(z.unknown()) })
    .passthrough(),
  imageFileIds: z.record(z.string(), z.string().uuid()),
});

export const readMailyCampaignSource = (
  body: string,
): MailyCampaignSource | null => {
  const document = parseCanonicalEmailDocument(parseJson<unknown>(body));
  if (!document.success) return null;
  const result = SOURCE_SCHEMA.safeParse(document.document.attrs?.vidalcoMaily);
  if (!result.success || !isSafeSource(result.data.contentJson)) return null;
  return {
    ...result.data,
    contentJson: result.data.contentJson as JSONContent,
  };
};

export const hasMailyCampaignMarker = (body: string): boolean => {
  const marker = z
    .object({ attrs: z.object({ vidalcoMaily: z.unknown() }) })
    .safeParse(parseJson<unknown>(body));
  return marker.success && Object.hasOwn(marker.data.attrs, 'vidalcoMaily');
};

export const serializeMailyCampaignBody = (body: MailyCampaignBody): string => {
  const result = parseCanonicalEmailDocument(body);
  if (!result.success)
    throw new Error(`Invalid Twenty email document: ${result.error}`);
  return JSON.stringify(body);
};

export const createEmptyMailyCampaignBody = (
  canvasTheme: CanvasTheme,
): string =>
  serializeMailyCampaignBody({
    type: 'doc',
    attrs: {
      schemaVersion: 1,
      canvasTheme,
      vidalcoMaily: {
        format: 'vidalco-maily',
        version: 1,
        contentJson: { type: 'doc', content: [{ type: 'paragraph' }] },
        imageFileIds: {},
      },
    },
    content: [{ type: 'html', attrs: { html: '' } }],
  });
