import { Maily } from '@maily-to/render';
import { type JSONContent } from '@vidalco/tiptap-core-v2';
import { type CanvasTheme } from 'twenty-shared/utils';

import { serializeMailyCampaignBody } from './mailyBodyContract';
import { MAILY_RENDER_THEME } from './mailyTheme';
import { resolveMailyVariable } from './mailyVariables';

const assertPermanentImages = (node: JSONContent): void => {
  const source = node.attrs?.src;
  if (typeof source === 'string' && /^(blob:|data:)/i.test(source)) {
    throw new Error('Wait until the image upload has completed before saving.');
  }
  node.content?.forEach(assertPermanentImages);
};

export const renderMailyCampaignBody = async ({
  contentJson,
  canvasTheme,
  imageFileIds,
  availableNames,
}: {
  contentJson: JSONContent;
  canvasTheme: CanvasTheme;
  imageFileIds: Record<string, string>;
  availableNames: ReadonlySet<string>;
}): Promise<string> => {
  assertPermanentImages(contentJson);
  const maily = new Maily(contentJson);
  maily.setTheme(MAILY_RENDER_THEME);
  maily.setVariableFormatter(({ variable, fallback }) => {
    // Native batch substitution has no fallback syntax. Fail rather than silently
    // dropping a fallback or bypassing the server's known-variable validation.
    if (fallback)
      throw new Error(
        'Variable fallbacks require a native campaign contract extension.',
      );
    return resolveMailyVariable(variable, availableNames);
  });
  const documentHtml = await maily.render();
  const bodyHtml = documentHtml.match(/<body\b[^>]*>([\s\S]*)<\/body>/i)?.[1];
  if (bodyHtml === undefined)
    throw new Error('Maily did not produce an HTML body.');
  const styles = (
    documentHtml.match(/<style\b[^>]*>[\s\S]*?<\/style>/gi) ?? []
  ).join('');
  const themedStyles = `<style>html,body{background-color:${canvasTheme.pageBackground}!important;color:${canvasTheme.textColor}!important;}table,td{color:${canvasTheme.textColor};}</style>`;
  // React's empty text separators can trigger DOMPurify's mutation-XSS guard
  // after native personalization inserts escaped angle brackets beside them.
  const html = (styles + themedStyles + bodyHtml)
    .replace(/<!-- -->/g, '')
    .replace(
      /font-family:([^;{}]*Montserrat[^;{}]*Arial)(?![^;{}]*sans-serif)(;|})/g,
      'font-family:$1, sans-serif$2',
    );
  // Twenty v2.42.6 supports this HTML block natively (including variable collection,
  // escaping, sanitization and batch tags). Source metadata is never sent as HTML.
  return serializeMailyCampaignBody({
    type: 'doc',
    attrs: {
      schemaVersion: 1,
      canvasTheme,
      vidalcoMaily: {
        format: 'vidalco-maily',
        version: 1,
        contentJson,
        imageFileIds,
      },
    },
    content: [{ type: 'html', attrs: { html } }],
  });
};
