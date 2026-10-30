import { expect, test, type Page } from '@playwright/test';

const insertBlock = async (page: Page, name: string) => {
  const editor = page.locator('.tiptap');
  await editor.press('Control+End');
  await editor.press('Enter');
  await editor.press('/');
  await expect(page.locator('#slash-command button p').first()).toHaveCSS(
    'margin-block-start',
    '0px',
  );
  await page.getByText(name, { exact: true }).last().click();
};

const insertComponent = async (page: Page, group: string, name: string) => {
  const editor = page.locator('.tiptap');
  await editor.press('Control+End');
  await editor.press('Enter');
  await editor.press('/');
  await page.getByText(group, { exact: true }).last().click();
  await page.getByText(name, { exact: true }).last().click();
};

test('Maily native UX, browser HTML rendering and editable source round trip', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    return ['127.0.0.1', 'localhost'].includes(url.hostname)
      ? route.continue()
      : route.abort();
  });
  await page.goto('/');
  const editor = page.locator('.tiptap');
  await expect(editor).toBeVisible();
  await expect(editor).toHaveCSS('font-family', /Inter/);
  await expect(editor).toHaveAttribute('contenteditable', 'true');
  await expect(page.getByRole('status')).toHaveCSS('position', 'absolute');
  await expect(page.locator('.vidalco-maily-body')).toHaveCSS(
    'border-width',
    '0px',
  );
  await expect(page.locator('.vidalco-maily-body')).toHaveCSS(
    'margin-top',
    '0px',
  );
  await expect(editor).toHaveCSS('padding-left', '40px');
  await editor.locator('p').first().click();
  await page.keyboard.type('/');
  const slashMenu = page.locator('#slash-command');
  for (const block of [
    'Text',
    'Heading 1',
    'Heading 2',
    'Heading 3',
    'Bullet List',
    'Numbered List',
    'Image',
    'Logo',
    'Inline Image',
    'Columns',
    'Section',
    'Repeat',
    'Divider',
    'Spacer',
    'Button',
    'Link Card',
    'Hard Break',
    'Blockquote',
    'Footer',
    'Clear Line',
    'Headers',
    'Footers',
    'Custom HTML',
  ]) {
    await expect(slashMenu.getByText(block, { exact: true })).toBeVisible();
  }
  await slashMenu.getByText('Headers', { exact: true }).click();
  for (const header of [
    'Logo with Text (Horizontal)',
    'Logo with Text (Vertical)',
    'Logo with Cover Image',
  ]) {
    await expect(slashMenu.getByText(header, { exact: true })).toBeVisible();
  }
  await page.keyboard.press('Escape');
  await page.keyboard.press('Control+End');
  await page.keyboard.press('Enter');
  await page.keyboard.type('/');
  await slashMenu.getByText('Footers', { exact: true }).click();
  for (const footer of [
    'Footer Copyright',
    'Footer Community Feedback CTA',
    'Footer Company Signature',
  ]) {
    await expect(slashMenu.getByText(footer, { exact: true })).toBeVisible();
  }
  await page.keyboard.press('Escape');
  await page.keyboard.type('Browser test ');
  expect(errors).toEqual([]);
  await expect(editor).toContainText('Browser test');
  await page.keyboard.type('@voor');
  await expect(page.getByTestId('global-shortcut-count')).toHaveText('0');
  await page
    .locator('[data-tippy-root]')
    .getByRole('button', { name: 'Voornaam', exact: true })
    .click();
  await page.keyboard.press('Escape');
  await insertBlock(page, 'Heading 1');
  await expect(page.getByTestId('global-shortcut-count')).toHaveText('0');
  await page.keyboard.type('Maily hoofdkop');
  await insertBlock(page, 'Button');
  await insertBlock(page, 'Section');
  await insertBlock(page, 'Columns');
  await insertBlock(page, 'Image');
  await page
    .locator('input[type=file]')
    .last()
    .setInputFiles({
      name: 'test.png',
      mimeType: 'image/png',
      buffer: Buffer.from('fixture'),
    });
  await expect(editor.locator('img[src$="test-image.svg"]')).toBeVisible();
  await expect(page.getByTestId('saved-source')).toContainText('vidalco-maily');
  await expect(page.getByTestId('saved-source')).toContainText(
    'test-image.svg',
  );
  await expect(page.getByRole('alert')).toHaveCount(0);
  const saved = JSON.parse(
    (await page.getByTestId('saved-source').textContent()) ?? '{}',
  );
  expect(saved.attrs.vidalcoMaily.contentJson.type).toBe('doc');
  expect(saved.content[0].type).toBe('html');
  expect(saved.content[0].attrs.html).toContain('{{name.firstName}}');
  expect(saved.content[0].attrs.html).toContain('Maily hoofdkop');
  expect(
    saved.attrs.vidalcoMaily.imageFileIds[
      'http://127.0.0.1:4317/test-image.svg'
    ],
  ).toBe('11111111-1111-4111-8111-111111111111');
  await page.reload();
  await expect(editor).toContainText('Maily hoofdkop');
  await expect(editor.locator('img[src$="test-image.svg"]')).toBeVisible();
  expect(errors).toEqual([]);
});

test('Maily Playground blocks render through the campaign pipeline', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    return ['127.0.0.1', 'localhost'].includes(url.hostname)
      ? route.continue()
      : route.abort();
  });
  await page.goto('/');

  await insertComponent(page, 'Headers', 'Logo with Text (Horizontal)');
  await insertComponent(page, 'Footers', 'Footer Copyright');
  for (const [block, text] of [
    ['Heading 3', 'Heading content'],
    ['Bullet List', 'Bullet content'],
    ['Numbered List', 'Numbered content'],
    ['Logo', ''],
    ['Inline Image', ''],
    ['Repeat', ''],
    ['Link Card', ''],
    ['Hard Break', ''],
    ['Blockquote', 'Quote content'],
    ['Footer', 'Footer content'],
    ['Custom HTML', ''],
  ]) {
    await insertBlock(page, block);
    if (text) await page.keyboard.type(text);
  }

  await expect(page.getByRole('status')).toHaveText('');
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.getByTestId('saved-source')).toContainText('vidalco-maily');
  const source = await page.getByTestId('saved-source').textContent();
  for (const nodeType of [
    'heading',
    'orderedList',
    'logo',
    'inlineImage',
    'repeat',
    'linkCard',
    'blockquote',
    'footer',
    'htmlCodeBlock',
  ]) {
    expect(source).toContain(`\"type\":\"${nodeType}\"`);
  }
  expect(errors).toEqual([]);
});
