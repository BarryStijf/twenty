import { type EmailDocument } from 'twenty-shared/utils';

import { compileOutboundEmailContent } from 'src/engine/core-modules/email/utils/compile-outbound-email-content.util';

const compileDocument = async (document: EmailDocument): Promise<string> =>
  (await compileOutboundEmailContent(document)).html;

describe('compileOutboundEmailContent', () => {
  beforeAll(() => {
    jest.useRealTimers();
  });
  it('should render an email section with its inline styles', async () => {
    const html = await compileDocument({
      type: 'doc',
      content: [
        {
          type: 'section',
          attrs: { style: { backgroundColor: '#f4f4f5', padding: '24px' } },
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'text', text: 'Inside the section' }],
            },
          ],
        },
      ],
    });

    expect(html).toContain('Inside the section');
    expect(html).toContain('background-color:#f4f4f5');
    expect(html).toContain('padding:24px');
  });

  it('should preserve the rendered email document preamble', async () => {
    const html = await compileDocument({
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'Standards mode' }],
        },
      ],
    });

    expect(
      html.startsWith(
        '<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN"',
      ),
    ).toBe(true);
    expect(html).toContain(
      '<meta content="text/html; charset=UTF-8" http-equiv="Content-Type">',
    );
    expect(html).toContain(
      '<meta name="x-apple-disable-message-reformatting">',
    );
  });

  it('should render columns as a table row with one cell per column', async () => {
    const html = await compileDocument({
      type: 'doc',
      content: [
        {
          type: 'columns',
          attrs: { style: {} },
          content: [
            {
              type: 'column',
              attrs: { style: {} },
              content: [
                {
                  type: 'paragraph',
                  content: [{ type: 'text', text: 'Left cell' }],
                },
              ],
            },
            {
              type: 'column',
              attrs: { style: {} },
              content: [
                {
                  type: 'paragraph',
                  content: [{ type: 'text', text: 'Right cell' }],
                },
              ],
            },
          ],
        },
      ],
    });

    expect(html).toContain('Left cell');
    expect(html).toContain('Right cell');
    expect(html).toContain('width:50%');
  });

  it('should render a button as a styled link', async () => {
    const html = await compileDocument({
      type: 'doc',
      content: [
        {
          type: 'button',
          attrs: {
            href: 'https://twenty.com',
            style: { backgroundColor: '#1961ed', color: '#ffffff' },
          },
          content: [{ type: 'text', text: 'Visit Twenty' }],
        },
      ],
    });

    expect(html).toContain('Visit Twenty');
    expect(html).toContain('https://twenty.com');
    expect(html).toContain('background-color:#1961ed');
  });

  it('should render a divider as an hr with its styles', async () => {
    const html = await compileDocument({
      type: 'doc',
      content: [
        {
          type: 'divider',
          attrs: { style: { borderTop: '2px dashed #ff0000' } },
        },
      ],
    });

    expect(html).toContain('<hr');
    expect(html).toContain('2px dashed #ff0000');
  });

  it('should wrap themed documents in a styled page and centered container', async () => {
    const html = await compileDocument({
      type: 'doc',
      attrs: {
        canvasTheme: {
          pageBackground: '#f4f4f5',
          bodyBackground: '#ffffff',
          textColor: '#18181b',
          width: '600px',
          padding: '24px',
          cornerRadius: '8px',
          border: 'none',
        },
      },
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'Themed content' }],
        },
      ],
    });

    expect(html).toContain('Themed content');
    expect(html).toContain('background-color:#f4f4f5');
    expect(html).toContain('background-color:#ffffff');
    expect(html).toContain('max-width:600px');
    expect(html).not.toContain('width="600"');
  });

  it('should keep the bare body for documents without a theme', async () => {
    const html = await compileDocument({
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'Workflow email' }],
        },
      ],
    });

    expect(html).toContain('Workflow email');
    expect(html).not.toContain('max-width:600px');
  });

  it('should constrain marked Maily documents for Outlook', async () => {
    const html = await compileDocument({
      type: 'doc',
      attrs: {
        canvasTheme: {
          pageBackground: '#f4f4f5',
          bodyBackground: '#ffffff',
          textColor: '#18181b',
          width: '640px',
          padding: '24px',
          cornerRadius: '8px',
        },
        vidalcoMaily: {
          format: 'vidalco-maily',
          version: 1,
          contentJson: { type: 'doc', content: [] },
          imageFileIds: {},
        },
      },
      content: [
        {
          type: 'html',
          attrs: {
            html: '<table width="100%"><tr><td>Section</td></tr></table><img src="https://example.com/wide.png" width="1200" style="width:1200px;height:800px">',
          },
        },
      ],
    } as unknown as EmailDocument);

    expect(html).toContain(
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f4f4f5" style="width:100%;background-color:#f4f4f5;">',
    );
    expect(html).toContain(
      '<table role="presentation" align="center" width="600" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="width:100%;max-width:600px;margin:0 auto;background-color:#ffffff;color:#18181b;">',
    );
    expect(html).toContain(
      '<td bgcolor="#ffffff" style="background-color:#ffffff;color:#18181b;">',
    );
    expect(html).toContain('VIDALCO_MAILY_FOOTER_7E3F2A91');
    const wideImage = html.match(/<img[^>]*wide\.png[^>]*>/)?.[0];

    expect(wideImage).toContain('width="600"');
    expect(wideImage).toContain('height="400"');
    expect(wideImage).toMatch(
      /style="[^"]*width:100%;[^"]*max-width:100%;[^"]*height:auto;[^"]*display:block;/,
    );
  });

  it('should preserve custom Maily canvas colors for email clients', async () => {
    const html = await compileDocument({
      type: 'doc',
      attrs: {
        canvasTheme: {
          pageBackground: '#102030',
          bodyBackground: '#203040',
          textColor: '#f1f5f9',
        },
        vidalcoMaily: {
          format: 'vidalco-maily',
          version: 1,
          contentJson: { type: 'doc', content: [] },
          imageFileIds: {},
        },
      },
      content: [
        {
          type: 'html',
          attrs: { html: '<p>Custom colors</p>' },
        },
      ],
    } as unknown as EmailDocument);

    expect(html).toContain('bgcolor="#102030"');
    expect(html).toContain('background-color:#102030');
    expect(html).toContain('bgcolor="#203040"');
    expect(html).toContain('background-color:#203040;color:#f1f5f9');
  });

  it('should preserve Maily image dimensions edited below the content width', async () => {
    const html = await compileDocument({
      type: 'doc',
      attrs: {
        vidalcoMaily: {
          format: 'vidalco-maily',
          version: 1,
          contentJson: { type: 'doc', content: [] },
          imageFileIds: {},
        },
      },
      content: [
        {
          type: 'html',
          attrs: {
            html: '<img src="https://example.com/logo.png" style="width:320px;height:180px;max-width:100%">',
          },
        },
      ],
    } as unknown as EmailDocument);

    const logoImage = html.match(/<img[^>]*logo\.png[^>]*>/)?.[0];

    expect(logoImage).toContain('width="320"');
    expect(logoImage).toContain('height="180"');
    expect(logoImage).toMatch(/style="[^"]*width:320px;[^"]*height:180px;/);
    expect(logoImage).not.toContain('height:auto');
  });

  it('should hide Outlook-visible Maily borders without changing custom borders', async () => {
    const html = await compileDocument({
      type: 'doc',
      attrs: {
        vidalcoMaily: {
          format: 'vidalco-maily',
          version: 1,
          contentJson: { type: 'doc', content: [] },
          imageFileIds: {},
        },
      },
      content: [
        {
          type: 'html',
          attrs: {
            html: '<table><tr><td data-border="default" style="border-color:#e2e2e2;border-width:2px;border-style:solid;background-color:#fff">Default</td><td data-border="transparent" style="border-style:solid;border-width:0px;border-color:transparent">Transparent</td><td data-border="custom" style="border-color:#95c11f;border-width:2px;border-style:solid">Custom</td></tr></table>',
          },
        },
      ],
    } as unknown as EmailDocument);

    const defaultCell = html.match(/<td[^>]*data-border="default"[^>]*>/)?.[0];
    const transparentCell = html.match(
      /<td[^>]*data-border="transparent"[^>]*>/,
    )?.[0];
    const customCell = html.match(/<td[^>]*data-border="custom"[^>]*>/)?.[0];

    expect(defaultCell).toContain('border:none');
    expect(transparentCell).toContain('border:none');
    expect(customCell).not.toContain('border:none');
    expect(customCell).toContain('border-color:#95c11f');
  });

  it('should replace Maily button padding shims with an Outlook-safe table', async () => {
    const html = await compileDocument({
      type: 'doc',
      attrs: {
        vidalcoMaily: {
          format: 'vidalco-maily',
          version: 1,
          contentJson: { type: 'doc', content: [] },
          imageFileIds: {},
        },
      },
      content: [
        {
          type: 'html',
          attrs: {
            html: '<a href="https://example.com" style="background-color:#95C11F;color:#222222;padding:12px 24px;mso-padding-alt:0px;text-align:center;">Open</a>',
          },
        },
      ],
    } as unknown as EmailDocument);

    expect(html).toContain(
      '<td bgcolor="#95C11F" style="background-color:#95C11F;padding:12px 24px;text-align:center;">',
    );
    expect(html).toContain('href="https://example.com"');
    expect(html).toContain('padding:0;text-align:center');
  });

  it('should embed safe raw HTML blocks', async () => {
    const html = await compileDocument({
      type: 'doc',
      content: [
        {
          type: 'html',
          attrs: {
            html: '<table role="presentation"><tr><td>custom cell</td></tr></table>',
          },
        },
      ],
    });

    expect(html).toContain('custom cell');
    expect(html).toContain('<table role="presentation">');
  });

  it('should wrap linked images in an anchor', async () => {
    const html = await compileDocument({
      type: 'doc',
      content: [
        {
          type: 'image',
          attrs: {
            src: 'https://example.com/banner.png',
            alt: 'Banner',
            href: 'https://example.com/landing',
          },
        },
      ],
    });

    expect(html).toContain('https://example.com/banner.png');
    expect(html).toContain('href="https://example.com/landing"');
    expect(html).toContain('alt="Banner"');
  });

  it('should reject unknown structured nodes before rendering', async () => {
    await expect(
      compileOutboundEmailContent({
        type: 'doc',
        content: [
          {
            type: 'someFutureNode',
            content: [{ type: 'text', text: 'lost' }],
          },
        ],
      } as unknown as EmailDocument),
    ).rejects.toThrow('Invalid outbound email document');
  });

  it('should sanitize structured and legacy HTML with the same policy', async () => {
    const structured = await compileDocument({
      type: 'doc',
      content: [
        {
          type: 'html',
          attrs: {
            html: '<a href="javascript:alert(1)" onclick="alert(1)">Open</a><script>alert(1)</script>',
          },
        },
      ],
    });
    const legacy = await compileOutboundEmailContent(
      '<a href="javascript:alert(1)" onclick="alert(1)">Open</a><script>alert(1)</script>',
    );

    for (const html of [structured, legacy.html]) {
      expect(html).toContain('Open');
      expect(html).not.toContain('javascript:');
      expect(html).not.toContain('onclick');
      expect(html).not.toContain('<script');
    }
  });

  it('should derive plain text from the sanitized HTML', async () => {
    await expect(
      compileOutboundEmailContent('<p>Hello <strong>Ada</strong></p>'),
    ).resolves.toEqual({
      html: '<p>Hello <strong>Ada</strong></p>',
      plainText: 'Hello Ada',
    });
  });

  describe('unsafe URL schemes', () => {
    it('should drop javascript: hrefs from buttons, links and images', async () => {
      const html = await compileDocument({
        type: 'doc',
        content: [
          {
            type: 'button',
            attrs: { href: 'javascript:alert(1)', style: {} },
            content: [{ type: 'text', text: 'Click' }],
          },
          {
            type: 'paragraph',
            content: [
              {
                type: 'text',
                text: 'link',
                marks: [
                  { type: 'link', attrs: { href: ' javascript:alert(1)' } },
                ],
              },
            ],
          },
          {
            type: 'image',
            attrs: { src: 'javascript:alert(1)', href: 'data:text/html,x' },
          },
        ],
      });

      expect(html).not.toContain('javascript:');
      expect(html).not.toContain('data:text/html');
    });

    it('should keep http, mailto and variable-bearing URLs', async () => {
      const html = await compileDocument({
        type: 'doc',
        content: [
          {
            type: 'button',
            attrs: { href: 'https://hello/{{personId}}', style: {} },
            content: [{ type: 'text', text: 'Go' }],
          },
          {
            type: 'paragraph',
            content: [
              {
                type: 'text',
                text: 'mail',
                marks: [{ type: 'link', attrs: { href: 'mailto:a@b.c' } }],
              },
            ],
          },
        ],
      });

      expect(html).toContain('https://hello/{{personId}}');
      expect(html).toContain('mailto:a@b.c');
    });
  });
});
