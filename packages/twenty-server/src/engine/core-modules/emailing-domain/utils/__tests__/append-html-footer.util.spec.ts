import { appendHtmlFooter } from 'src/engine/core-modules/emailing-domain/utils/append-html-footer.util';

const FOOTER = '<p>Unsubscribe</p>';

describe('appendHtmlFooter', () => {
  it('should insert the footer inside the body of a full document', () => {
    const html = appendHtmlFooter(
      '<html><head></head><body><p>Hello</p></body></html>',
      FOOTER,
    );

    expect(html).toBe(
      '<html><head></head><body><p>Hello</p><p>Unsubscribe</p></body></html>',
    );
  });

  it('should insert before the closing html tag when there is no body', () => {
    const html = appendHtmlFooter('<html><p>Hello</p></html>', FOOTER);

    expect(html).toBe('<html><p>Hello</p><p>Unsubscribe</p></html>');
  });

  it('should append to a bare fragment', () => {
    expect(appendHtmlFooter('<p>Hello</p>', FOOTER)).toBe(
      '<p>Hello</p><p>Unsubscribe</p>',
    );
  });

  it('should match the closing tag case-insensitively', () => {
    expect(appendHtmlFooter('<HTML><BODY>Hi</BODY></HTML>', FOOTER)).toBe(
      '<HTML><BODY>Hi<p>Unsubscribe</p></BODY></HTML>',
    );
  });

  it('should use the last closing body tag when one appears in content', () => {
    const html = appendHtmlFooter(
      '<html><body><p>talk about &lt;/body&gt;</p></body></html>',
      FOOTER,
    );

    expect(html).toContain('<p>Unsubscribe</p></body></html>');
  });

  it('should insert into a marked Maily content wrapper', () => {
    const html = appendHtmlFooter(
      '<table><tr><td>CampaignVIDALCO_MAILY_FOOTER_7E3F2A91</td></tr></table>',
      FOOTER,
    );

    expect(html).toBe(
      '<table><tr><td>Campaign<p>Unsubscribe</p></td></tr></table>',
    );
    expect(html).not.toContain('VIDALCO_MAILY_FOOTER');
  });
});
