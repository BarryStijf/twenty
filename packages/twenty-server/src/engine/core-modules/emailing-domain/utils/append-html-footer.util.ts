export const appendHtmlFooter = (html: string, footer: string): string => {
  const mailyFooterMarker = 'VIDALCO_MAILY_FOOTER_7E3F2A91';

  if (html.includes(mailyFooterMarker)) {
    return html.replace(mailyFooterMarker, footer);
  }

  const closingBodyIndex = html.search(/<\/body>(?![\s\S]*<\/body>)/i);

  if (closingBodyIndex !== -1) {
    return (
      html.slice(0, closingBodyIndex) + footer + html.slice(closingBodyIndex)
    );
  }

  const closingHtmlIndex = html.search(/<\/html>(?![\s\S]*<\/html>)/i);

  if (closingHtmlIndex !== -1) {
    return (
      html.slice(0, closingHtmlIndex) + footer + html.slice(closingHtmlIndex)
    );
  }

  return `${html}${footer}`;
};
