import { type JSONContent } from '@vidalco/tiptap-core-v2';
import { type CanvasTheme } from 'twenty-shared/utils';

export type MailyCampaignSource = {
  format: 'vidalco-maily';
  version: 1;
  contentJson: JSONContent;
  imageFileIds: Record<string, string>;
};

export type MailyCampaignBody = {
  type: 'doc';
  attrs: {
    schemaVersion: 1;
    canvasTheme: CanvasTheme;
    vidalcoMaily: MailyCampaignSource;
  };
  content: [{ type: 'html'; attrs: { html: string } }];
};
