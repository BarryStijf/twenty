import { expect, test, type Page } from '@playwright/test';

const insertBlock = async (page: Page, name: string) => {
  await page.locator('.tiptap').click();
  await page.keyboard.press('Control+End');
  await page.keyboard.press('Enter');
  await page.keyboard.type('/');
  await expect(page.locator('#slash-command button p').first()).toHaveCSS(
    'margin-block-start',
    '0px',
  );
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
  await expect(editor).toHaveCSS('font-family', /Montserrat/);
  await expect(editor).toHaveAttribute('contenteditable', 'true');
  await expect(page.getByRole('status')).toHaveCSS('position', 'absolute');
  const toolbarButton = page
    .locator("#mly-editor button.mly-editor[class~='mly:size-7!']")
    .first();
  await expect(toolbarButton).toHaveCSS('width', '30px');
  await expect(toolbarButton.locator('svg')).toHaveCSS('width', '15px');
  await editor.locator('p').first().click();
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
