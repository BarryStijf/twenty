import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseCanonicalEmailDocument } from 'twenty-shared/utils';
import { render, reactMarkupFromJSON, toPlainText } from 'twenty-emails';

import { renderMailyCampaignBody } from '../../packages/twenty-front/src/modules/activities/emails/maily/mailyRenderer';
import {
  createEmptyMailyCampaignBody,
  readMailyCampaignSource,
} from '../../packages/twenty-front/src/modules/activities/emails/maily/mailyBodyContract';
import { MAILY_CANVAS_THEME } from '../../packages/twenty-front/src/modules/activities/emails/maily/mailyTheme';
import {
  assertMailyCampaignReady,
  markMailyCampaignDirty,
  markMailyCampaignRendered,
  markMailyCampaignSaved,
  persistCampaignBodyInOrder,
} from '../../packages/twenty-front/src/modules/activities/emails/maily/mailySaveBarrier';
import { compileCampaignBatchTemplate } from '../../packages/twenty-server/src/modules/emailing/utils/compile-campaign-batch-template.util';
import { renderCampaignEmail } from '../../packages/twenty-server/src/modules/emailing/utils/render-campaign-email.util';
import { collectCampaignVariableNamesFromTemplates } from '../../packages/twenty-server/src/modules/emailing/utils/collect-campaign-variable-names-from-templates.util';
import { buildCampaignBatchReplacements } from '../../packages/twenty-server/src/modules/emailing/utils/build-campaign-batch-replacements.util';

test('Maily source survives a canonical Twenty round trip and native rendering', async () => {
  const contentJson = {
    type: 'doc',
    content: [
      {
        type: 'heading',
        attrs: { level: 1 },
        content: [{ type: 'text', text: 'Comfort begint hier' }],
      },
      {
        type: 'paragraph',
        content: [
          { type: 'text', text: 'Hallo ' },
          { type: 'variable', attrs: { id: 'voornaam' } },
        ],
      },
      {
        type: 'button',
        attrs: {
          text: 'Bekijk meer',
          url: 'https://example.com',
          buttonColor: '#95C11F',
        },
      },
      {
        type: 'image',
        attrs: {
          src: 'https://example.com/wide-image.png',
          width: '1200',
          height: '800',
        },
      },
    ],
  };
  const body = await renderMailyCampaignBody({
    contentJson,
    canvasTheme: MAILY_CANVAS_THEME,
    imageFileIds: {},
    availableNames: new Set(['name.firstName']),
  });
  const parsed = parseCanonicalEmailDocument(JSON.parse(body));
  assert.equal(parsed.success, true);
  assert.deepEqual(readMailyCampaignSource(body)?.contentJson, contentJson);
  if (!parsed.success) throw new Error(parsed.error);
  const html = await render(reactMarkupFromJSON(parsed.document));
  assert.match(html, /Comfort begint hier/);
  assert.match(html, /Montserrat/);
  assert.match(html, /\{\{name.firstName\}\}/);
  assert.match(html, /https:\/\/example.com/);
  assert.match(toPlainText(html), /Bekijk meer/);
  assert.doesNotMatch(html, /vidalcoMaily|contentJson/);
  const names = collectCampaignVariableNamesFromTemplates({
    subject: 'Nieuws',
    bodyTemplate: body,
  });
  assert.deepEqual([...names], ['name.firstName']);
  const testMail = await renderCampaignEmail({
    subjectTemplate: 'Nieuws',
    bodyTemplate: body,
    variables: { 'name.firstName': '<Sanne & Co>' },
  });
  assert.match(testMail.html, /&lt;Sanne &amp; Co&gt;/);
  assert.match(testMail.html, /Montserrat/);
  assert.match(
    testMail.html,
    /<table[^>]*width="100%"[^>]*bgcolor="#F5F5F5"[^>]*style="[^\"]*width:\s*100%;[^\"]*background-color:\s*#F5F5F5;?[^\"]*"/i,
  );
  assert.match(
    testMail.html,
    /<table[^>]*align="center"[^>]*width="600"[^>]*bgcolor="#ffffff"[^>]*style="[^"]*width:\s*100%;[^"]*max-width:\s*600px;[^"]*margin:\s*0(?:px)? auto;[^"]*background-color:\s*#ffffff;[^"]*color:\s*#222222;?[^"]*"/i,
  );
  assert.match(
    testMail.html,
    /<img[^>]*wide-image\.png[^>]*style="[^"]*width:\s*100%;[^"]*max-width:\s*100%;[^"]*height:\s*auto;[^"]*display:\s*block;?[^"]*"/i,
  );
  assert.match(testMail.html, /VIDALCO_MAILY_FOOTER_7E3F2A91/);
  assert.match(
    testMail.html,
    /<td[^>]*style="[^"]*border:\s*2px solid #95C11F;[^"]*padding:[^"]*"/i,
  );
  assert.doesNotMatch(testMail.html, /<Sanne/);
  const batch = await compileCampaignBatchTemplate({
    subjectTemplate: 'Nieuws',
    bodyTemplate: body,
  });
  assert.deepEqual(batch.variableNames, ['name.firstName']);
  assert.match(batch.template.html, /\{\{v_h_0\}\}/);
  assert.match(batch.template.html, /width="600"/i);
  assert.match(batch.template.html, /max-width:\s*600px/i);
  const replacements = buildCampaignBatchReplacements({
    variableNames: batch.variableNames,
    variables: { 'name.firstName': '<Sanne & Co>' },
  });
  assert.equal(replacements.v_h_0, '&lt;Sanne &amp; Co&gt;');
});

test('only explicitly marked campaigns use Maily', () => {
  const native = JSON.stringify({
    type: 'doc',
    attrs: { schemaVersion: 1, canvasTheme: {} },
    content: [{ type: 'paragraph' }],
  });
  assert.equal(readMailyCampaignSource(native), null);
  assert.equal(readMailyCampaignSource(''), null);
  assert.equal(readMailyCampaignSource('{broken'), null);
  const emptyMaily = createEmptyMailyCampaignBody(MAILY_CANVAS_THEME);
  assert.deepEqual(readMailyCampaignSource(emptyMaily)?.contentJson, {
    type: 'doc',
    content: [{ type: 'paragraph' }],
  });
});

test('required recipient variables use the native campaign contract', async () => {
  const variableNames = [
    ['voornaam', 'name.firstName'],
    ['achternaam', 'name.lastName'],
    ['volledige_naam', 'fullName'],
    ['email', 'emails.primaryEmail'],
    ['adres', 'adres.addressStreet1'],
  ] as const;
  const body = await renderMailyCampaignBody({
    contentJson: {
      type: 'doc',
      content: variableNames.map(([id]) => ({
        type: 'paragraph',
        content: [{ type: 'variable', attrs: { id } }],
      })),
    },
    canvasTheme: MAILY_CANVAS_THEME,
    imageFileIds: {},
    availableNames: new Set(variableNames.map(([, nativeName]) => nativeName)),
  });
  assert.deepEqual(
    [...collectCampaignVariableNamesFromTemplates({ bodyTemplate: body })],
    variableNames.map(([, nativeName]) => nativeName),
  );
});

test('temporary upload URLs are never persisted as campaign source', async () => {
  await assert.rejects(
    renderMailyCampaignBody({
      contentJson: {
        type: 'doc',
        content: [{ type: 'image', attrs: { src: 'blob:pending-upload' } }],
      },
      canvasTheme: MAILY_CANVAS_THEME,
      imageFileIds: {},
      availableNames: new Set(),
    }),
    /upload has completed/,
  );
});

test('render rejects variables unsupported by the native sender', async () => {
  await assert.rejects(
    renderMailyCampaignBody({
      contentJson: {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [{ type: 'variable', attrs: { id: 'bedrijf' } }],
          },
        ],
      },
      canvasTheme: MAILY_CANVAS_THEME,
      imageFileIds: {},
      availableNames: new Set(['name.firstName']),
    }),
    /not supported/,
  );
});

test('send barrier waits for the actual save of the latest rendered revision', () => {
  const id = 'local-test';
  markMailyCampaignDirty(id);
  assert.throws(() => assertMailyCampaignReady(id), /unsaved/);
  markMailyCampaignRendered(id, 'first');
  markMailyCampaignDirty(id);
  markMailyCampaignSaved(id, 'first');
  assert.throws(() => assertMailyCampaignReady(id), /unsaved/);
  markMailyCampaignRendered(id, 'second');
  markMailyCampaignSaved(id, 'second');
  assert.doesNotThrow(() => assertMailyCampaignReady(id));
});

test('slow earlier saves cannot overwrite newer campaign body revisions', async () => {
  const requests: number[] = [];
  let completeFirst = () => {};
  const firstResponse = new Promise<void>((resolve) => {
    completeFirst = resolve;
  });
  const first = persistCampaignBodyInOrder('ordered-test', async () => {
    requests.push(1);
    await firstResponse;
    return 'first';
  });
  const second = persistCampaignBodyInOrder('ordered-test', async () => {
    requests.push(2);
    return 'second';
  });
  await Promise.resolve();
  assert.deepEqual(requests, [1]);
  completeFirst();
  assert.deepEqual(await Promise.all([first, second]), ['first', 'second']);
  assert.deepEqual(requests, [1, 2]);
});
