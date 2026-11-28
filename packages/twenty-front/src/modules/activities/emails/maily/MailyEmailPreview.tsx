// Email preview colors must not change with the CRM user's dark theme.
/* oxlint-disable twenty/no-hardcoded-colors */
import { styled } from '@linaria/react';
import { t } from '@lingui/core/macro';
import { useMemo } from 'react';
import {
  CANVAS_THEME_DEFAULTS,
  parseCanonicalEmailDocument,
  parseJson,
  resolveCanvasTheme,
} from 'twenty-shared/utils';
import { IconEye, IconX } from 'twenty-ui/icon';
import { Button } from 'twenty-ui/primitives/input';
import { Dialog } from 'twenty-ui/primitives/surfaces';
import { themeCssVariables } from 'twenty-ui/theme-constants';

import { DialogInstance } from '@/ui/layout/dialog/components/DialogInstance';
import { useDialog } from '@/ui/layout/dialog/hooks/useDialog';
import { IconButton } from 'twenty-ui/components';

const StyledPreviewFrame = styled.iframe`
  background: #ffffff;
  border: 0;
  height: calc(80vh / var(--t-zoom, 1));
  margin: 0 auto;
  width: 100%;
`;

const StyledHeader = styled.div`
  align-items: center;
  display: flex;
  justify-content: space-between;
  min-height: 40px;
  width: 100%;
`;

const StyledTitle = styled.span`
  color: ${themeCssVariables.font.color.primary};
`;

const getPreview = (
  body: string,
): { document: string; width: string } | null => {
  const parsed = parseCanonicalEmailDocument(parseJson<unknown>(body));
  if (!parsed.success) return null;
  const htmlNode = parsed.document.content?.find(
    (node) => node.type === 'html' && typeof node.attrs?.html === 'string',
  );
  if (typeof htmlNode?.attrs?.html !== 'string') return null;
  const theme =
    resolveCanvasTheme(parsed.document.attrs?.canvasTheme) ??
    CANVAS_THEME_DEFAULTS;
  return {
    document: `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head><body style="margin:0;padding:${theme.pagePadding};background-color:${theme.pageBackground};color:${theme.textColor}"><div style="box-sizing:border-box;margin:0 auto;max-width:${theme.width};padding:${theme.padding};background-color:${theme.bodyBackground};color:${theme.textColor};text-align:${theme.textAlign};border:${theme.borderWidth === '' || theme.borderWidth === '0px' ? 'none' : `${theme.borderWidth} solid ${theme.borderColor}`};border-radius:${theme.cornerRadius}">${htmlNode.attrs.html}</div></body></html>`,
    width: theme.width,
  };
};

export const MailyEmailPreview = ({
  campaignId,
  body,
  rendering,
}: {
  campaignId: string;
  body: string;
  rendering: boolean;
}) => {
  const dialogId = `maily-email-preview-${campaignId}`;
  const { openDialog, closeDialog } = useDialog();
  const preview = useMemo(() => getPreview(body), [body]);

  return (
    <>
      <Button
        aria-label={t`Preview email`}
        disabled={!preview || rendering}
        onClick={() => openDialog(dialogId)}
        size="sm"
        startIcon={<IconEye />}
      >
        {t`Preview email`}
      </Button>
      {preview && (
        <DialogInstance
          dialogId={dialogId}
          dismissible
          onClose={() => closeDialog(dialogId)}
          renderInDocumentBody
        >
          {({ container, backdrop, viewportProps, onKeyDown }) => (
            <Dialog.Popup
              aria-label={t`Email preview`}
              {...{ container, backdrop, viewportProps, onKeyDown }}
              size="lg"
              style={{ padding: themeCssVariables.spacing[2], gap: 0 }}
            >
              <Dialog.Header style={{ height: 'auto', padding: 0 }}>
                <StyledHeader>
                  <StyledTitle>{t`Email preview`}</StyledTitle>
                  <IconButton
                    aria-label={t`Close preview`}
                    onClick={() => closeDialog(dialogId)}
                    size="sm"
                  >
                    <IconX />
                  </IconButton>
                </StyledHeader>
              </Dialog.Header>
              <Dialog.Body style={{ padding: 0 }}>
                <StyledPreviewFrame
                  referrerPolicy="no-referrer"
                  sandbox=""
                  srcDoc={preview.document}
                  style={{ maxWidth: preview.width }}
                  title={t`Email preview`}
                />
              </Dialog.Body>
            </Dialog.Popup>
          )}
        </DialogInstance>
      )}
    </>
  );
};
