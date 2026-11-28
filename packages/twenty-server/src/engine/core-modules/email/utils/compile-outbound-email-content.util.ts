import {
  type JSONContent,
  reactMarkupFromJSON,
  render,
  toPlainText,
} from 'twenty-emails';
import {
  type CanvasTheme,
  type EmailDocument,
  isEmailDocumentShape,
  parseEmailDocument,
  parseJson,
  resolveCanvasTheme,
} from 'twenty-shared/utils';

import { type CompiledOutboundEmailContent } from 'src/engine/core-modules/email/types/compiled-outbound-email-content.type';
import { sanitizeOutboundEmailHtml } from 'src/engine/core-modules/email/utils/sanitize-outbound-email-html.util';

type RenderedContent = {
  html: string;
  isMaily: boolean;
  canvasTheme: CanvasTheme | null;
};

const MAILY_FOOTER_MARKER = 'VIDALCO_MAILY_FOOTER_7E3F2A91';

const isMailyDocument = (body: unknown): boolean => {
  if (body === null || typeof body !== 'object') {
    return false;
  }

  const attrs = Reflect.get(body, 'attrs');

  if (attrs === null || typeof attrs !== 'object') {
    return false;
  }

  const marker = Reflect.get(attrs, 'vidalcoMaily');

  return (
    marker !== null &&
    typeof marker === 'object' &&
    Reflect.get(marker, 'format') === 'vidalco-maily'
  );
};

const makeImagesResponsive = (html: string): string =>
  html.replace(/<img\b[^>]*>/gi, (imageTag) => {
    const widthAttribute = imageTag.match(
      /\swidth=(['"])(\d+(?:\.\d+)?)(?:px)?\1/i,
    );
    const heightAttribute = imageTag.match(
      /\sheight=(['"])(\d+(?:\.\d+)?)(?:px)?\1/i,
    );
    const style = imageTag.match(/\sstyle=(['"])(.*?)\1/i)?.[2] ?? '';
    const pixelWidth = style.match(
      /(?:^|;)\s*width:\s*(\d+(?:\.\d+)?)px(?:;|$)/i,
    );
    const pixelHeight = style.match(
      /(?:^|;)\s*height:\s*(\d+(?:\.\d+)?)px(?:;|$)/i,
    );
    const requestedWidth = Number(pixelWidth?.[1] ?? widthAttribute?.[2]);
    const requestedHeight = Number(pixelHeight?.[1] ?? heightAttribute?.[2]);
    const hasWidth = Number.isFinite(requestedWidth);
    const hasHeight = Number.isFinite(requestedHeight);
    const isConstrained = hasWidth && requestedWidth > 600;
    const renderedWidth = hasWidth ? Math.min(requestedWidth, 600) : undefined;
    const renderedHeight =
      hasHeight && renderedWidth !== undefined
        ? isConstrained
          ? Math.round(requestedHeight * (renderedWidth / requestedWidth))
          : requestedHeight
        : undefined;
    const setDimensionAttribute = (
      tag: string,
      attribute: 'width' | 'height',
      value: number,
    ): string => {
      const attributePattern = new RegExp(
        `\\s${attribute}=(['"])(\\d+(?:\\.\\d+)?)(?:px)?\\1`,
        'i',
      );

      if (attributePattern.test(tag)) {
        return tag.replace(attributePattern, ` ${attribute}="${value}"`);
      }

      return tag.replace(
        /\/?>$/,
        (closing) => ` ${attribute}="${value}"${closing}`,
      );
    };
    let constrainedImageTag = imageTag;

    if (renderedWidth !== undefined) {
      constrainedImageTag = setDimensionAttribute(
        constrainedImageTag,
        'width',
        renderedWidth,
      );
    }
    if (renderedHeight !== undefined) {
      constrainedImageTag = setDimensionAttribute(
        constrainedImageTag,
        'height',
        renderedHeight,
      );
    }

    const responsiveStyle = `${isConstrained ? 'width:100%;' : ''}max-width:100%;${isConstrained || !hasHeight ? 'height:auto;' : ''}display:block;`;

    if (/\sstyle=(['"])/i.test(constrainedImageTag)) {
      return constrainedImageTag.replace(
        /\sstyle=(['"])(.*?)\1/i,
        (_styleAttribute, quote: string, style: string) =>
          ` style=${quote}${style}${style.endsWith(';') ? '' : ';'}${responsiveStyle}${quote}`,
      );
    }

    return constrainedImageTag.replace(
      /\/?>$/,
      (closing) => ` style="${responsiveStyle}"${closing}`,
    );
  });

const removeDefaultMailySectionBorders = (html: string): string =>
  html.replace(
    /\sstyle=(['"])(.*?)\1/gi,
    (_styleAttribute, quote: string, style: string) => {
      const isDefaultSectionBorder =
        /(?:^|;)\s*border-color:\s*#e2e2e2(?:;|$)/i.test(style) &&
        /(?:^|;)\s*border-width:\s*2px(?:;|$)/i.test(style) &&
        /(?:^|;)\s*border-style:\s*solid(?:;|$)/i.test(style);
      const isTransparentZeroWidthBorder =
        /(?:^|;)\s*border-color:\s*transparent(?:;|$)/i.test(style) &&
        /(?:^|;)\s*border-width:\s*0(?:px)?(?:;|$)/i.test(style) &&
        /(?:^|;)\s*border-style:\s*solid(?:;|$)/i.test(style);

      return ` style=${quote}${style}${style.endsWith(';') ? '' : ';'}${isDefaultSectionBorder || isTransparentZeroWidthBorder ? 'border:none;' : ''}${quote}`;
    },
  );

const makeMailyButtonsOutlookSafe = (html: string): string =>
  html.replace(
    /<a\b([^>]*?)style=(['"])([^'"]*mso-padding-alt:[^'"]*)\2([^>]*)>([\s\S]*?)<\/a>/gi,
    (
      _match,
      beforeStyle: string,
      quote: string,
      style: string,
      afterStyle: string,
      content: string,
    ) => {
      const backgroundColor =
        style.match(/(?:^|;)\s*background-color:\s*([^;]+)/i)?.[1].trim() ??
        '#95C11F';
      const color =
        style.match(/(?:^|;)\s*color:\s*([^;]+)/i)?.[1].trim() ?? '#222222';
      const padding =
        style.match(/(?:^|;)\s*padding:\s*([^;]+)/i)?.[1].trim() ?? '12px 24px';
      const borderColor = style
        .match(/(?:^|;)\s*border-color:\s*([^;]+)/i)?.[1]
        .trim();
      const borderWidth = style
        .match(/(?:^|;)\s*border-width:\s*([^;]+)/i)?.[1]
        .trim();
      const borderStyle = style
        .match(/(?:^|;)\s*border-style:\s*([^;]+)/i)?.[1]
        .trim();
      const align =
        style.match(/(?:^|;)\s*text-align:\s*([^;]+)/i)?.[1].trim() ?? 'center';
      const linkStyle = `${style}${style.endsWith(';') ? '' : ';'}display:block;background-color:${backgroundColor};color:${color};padding:0;text-align:${align};`;

      const border =
        borderColor && borderWidth && borderStyle
          ? `border:${borderWidth} ${borderStyle} ${borderColor};`
          : '';

      return `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tbody><tr><td bgcolor="${backgroundColor}" style="background-color:${backgroundColor};${border}padding:${padding};text-align:${align};"><a${beforeStyle}style=${quote}${linkStyle}${quote}${afterStyle}>${content}</a></td></tr></tbody></table>`;
    },
  );

const constrainMailyContent = (
  html: string,
  canvasTheme: CanvasTheme | null,
): string => {
  const pageBackground = canvasTheme?.pageBackground ?? '#f5f5f5';
  const bodyBackground = canvasTheme?.bodyBackground || '#ffffff';
  const textColor = canvasTheme?.textColor ?? '#222222';
  const wrapperStart =
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${pageBackground}" style="width:100%;background-color:${pageBackground};"><tbody><tr><td align="center" bgcolor="${pageBackground}" style="background-color:${pageBackground};">` +
    `<table role="presentation" align="center" width="600" cellpadding="0" cellspacing="0" border="0" bgcolor="${bodyBackground}" style="width:100%;max-width:600px;margin:0 auto;background-color:${bodyBackground};color:${textColor};"><tbody><tr><td bgcolor="${bodyBackground}" style="background-color:${bodyBackground};color:${textColor};">`;
  const wrapperEnd = '</td></tr></tbody></table></td></tr></tbody></table>';
  const responsiveHtml = makeImagesResponsive(
    makeMailyButtonsOutlookSafe(removeDefaultMailySectionBorders(html)),
  );

  if (/<body\b[^>]*>[\s\S]*<\/body>/i.test(responsiveHtml)) {
    return responsiveHtml.replace(
      /(<body\b[^>]*>)([\s\S]*)(<\/body>)/i,
      `$1${wrapperStart}$2${MAILY_FOOTER_MARKER}${wrapperEnd}$3`,
    );
  }

  return `${wrapperStart}${responsiveHtml}${MAILY_FOOTER_MARKER}${wrapperEnd}`;
};

const renderContent = async (
  body: string | EmailDocument,
): Promise<RenderedContent> => {
  const parsedBody = typeof body === 'string' ? parseJson<unknown>(body) : body;
  const parseResult = parseEmailDocument(parsedBody);

  if (parseResult.success) {
    return {
      html: await render(
        reactMarkupFromJSON(parseResult.document as JSONContent),
      ),
      isMaily: isMailyDocument(parsedBody),
      canvasTheme: resolveCanvasTheme(parseResult.document.attrs?.canvasTheme),
    };
  }

  if (typeof body !== 'string' || isEmailDocumentShape(parsedBody)) {
    throw new Error(`Invalid outbound email document: ${parseResult.error}`);
  }

  return { html: body, isMaily: false, canvasTheme: null };
};

export const compileOutboundEmailContent = async (
  body: string | EmailDocument,
): Promise<CompiledOutboundEmailContent> => {
  const rendered = await renderContent(body);
  const html = await sanitizeOutboundEmailHtml(
    rendered.isMaily
      ? constrainMailyContent(rendered.html, rendered.canvasTheme)
      : rendered.html,
  );

  return {
    html,
    plainText: toPlainText(html),
  };
};
