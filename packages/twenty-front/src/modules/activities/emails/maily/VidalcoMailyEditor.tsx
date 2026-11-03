// Tiptap owns the document; refs retain its initial snapshot and serialize
// asynchronous render/upload generations. Visible UI state uses useState.
/* oxlint-disable twenty/no-state-useref */
/* oxlint-disable twenty/no-hardcoded-colors */
import { styled } from '@linaria/react';
import { t } from '@lingui/core/macro';
import { Editor as MailyEditor } from '@maily-to/core';
import {
  ImageUploadExtension,
  VariableExtension,
  getVariableSuggestions,
} from '@maily-to/core/extensions';
import { type Editor } from '@tiptap/core';
import { type JSONContent } from '@vidalco/tiptap-core-v2';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  type CanvasTheme,
  parseCanonicalEmailDocument,
  parseJson,
} from 'twenty-shared/utils';
import { themeCssVariables } from 'twenty-ui/theme-constants';

import { type UploadedImage } from '@/advanced-text-editor/types/UploadedImage';
import { MailyEmailPreview } from './MailyEmailPreview';
import { readMailyCampaignSource } from './mailyBodyContract';
import { renderMailyCampaignBody } from './mailyRenderer';
import { MAILY_CANVAS_THEME } from './mailyTheme';
import { MAILY_VARIABLES } from './mailyVariables';
import { useMailyDesignBridge } from './useMailyDesignBridge';
import {
  assertMailyCampaignReady,
  markMailyCampaignDirty,
  markMailyCampaignRendered,
} from './mailySaveBarrier';

import '@maily-to/core/style.css';

const StyledContainer = styled.div`
  --mly-container-xs: 320px;
  --mly-radius-lg: 8px;
  --mly-radius-md: 6px;
  --mly-radius-sm: 4px;
  --mly-radius-xl: 12px;
  --mly-spacing: 4px;
  --mly-text-base: 16px;
  --mly-text-lg: 18px;
  --mly-text-sm: 14px;
  --mly-text-xs: 12px;

  background: #ffffff;
  color: ${themeCssVariables.font.color.primary};
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 16px;

  #mly-editor {
    font-family: var(--mly-font-sans);
    font-size: 16px;
    line-height: 24px;
    margin: 0 auto;
    max-width: 100%;
  }
  #mly-editor .vidalco-maily-content {
    box-sizing: border-box;
    margin: 0 auto;
    max-width: 100%;
    padding: 0 40px 40px;
  }
  #mly-editor .tiptap {
    color: var(--maily-text-color);
    font-size: 16px;
    line-height: 28px;
    min-height: 360px;
  }
  #mly-editor .tiptap > * {
    outline: 1px solid transparent;
    outline-offset: 3px;
    transition: outline-color 120ms ease;
  }
  #mly-editor .tiptap > *:hover {
    outline-color: rgba(107, 114, 128, 0.35);
  }
  #mly-editor .tiptap > .ProseMirror-selectednode {
    outline: 2px solid #6b7280;
  }
  #mly-editor .vidalco-maily-body {
    background: var(--maily-body-background);
    border: 0;
    margin-top: 0;
    padding: 0;
  }
`;

const StyledActionBar = styled.div`
  display: flex;
  justify-content: flex-end;
  margin: 0 auto 12px;
  width: 100%;
`;

const StyledRenderingStatus = styled.span`
  border: 0;
  clip: rect(0, 0, 0, 0);
  height: 1px;
  margin: -1px;
  overflow: hidden;
  padding: 0;
  position: absolute;
  white-space: nowrap;
  width: 1px;
`;

type VidalcoMailyEditorProps = {
  campaignId: string;
  defaultValue: string;
  onChange: (body: string) => void;
  onDirty: () => void;
  onEditorReady: (editor: Editor | null) => void;
  onImageUpload: (file: File) => Promise<UploadedImage>;
  variables: { label: string; value: string }[];
};

export const VidalcoMailyEditor = ({
  campaignId,
  defaultValue,
  onChange,
  onDirty,
  onEditorReady,
  onImageUpload,
  variables,
}: VidalcoMailyEditorProps) => {
  const source = useMemo(
    () => readMailyCampaignSource(defaultValue),
    [defaultValue],
  );
  const initialContent = useRef<JSONContent>(
    source?.contentJson ?? { type: 'doc', content: [{ type: 'paragraph' }] },
  );
  const currentContent = useRef(initialContent.current);
  const imageFileIds = useRef(source?.imageFileIds ?? {});
  const initialDocument = parseCanonicalEmailDocument(
    parseJson<unknown>(defaultValue),
  );
  const [canvasTheme, setCanvasTheme] = useState<CanvasTheme>(
    initialDocument.success
      ? {
          ...MAILY_CANVAS_THEME,
          ...initialDocument.document.attrs?.canvasTheme,
        }
      : MAILY_CANVAS_THEME,
  );
  const currentTheme = useRef(canvasTheme);
  const [error, setError] = useState('');
  const [rendering, setRendering] = useState(false);
  const [renderedBody, setRenderedBody] = useState(defaultValue);
  const revision = useRef(0);
  const availableNames = useMemo(
    () => new Set(variables.map(({ value }) => value.slice(2, -2))),
    [variables],
  );

  useEffect(() => {
    const preventUnsavedReload = (event: BeforeUnloadEvent) => {
      try {
        assertMailyCampaignReady(campaignId);
      } catch {
        event.preventDefault();
      }
    };
    window.addEventListener('beforeunload', preventUnsavedReload);
    return () =>
      window.removeEventListener('beforeunload', preventUnsavedReload);
  }, [campaignId]);

  const publish = useCallback(
    async (contentJson: JSONContent, theme: CanvasTheme) => {
      markMailyCampaignDirty(campaignId);
      onDirty();
      const publishingRevision = ++revision.current;
      setRendering(true);
      try {
        const body = await renderMailyCampaignBody({
          contentJson,
          canvasTheme: theme,
          imageFileIds: imageFileIds.current,
          availableNames,
        });
        if (publishingRevision !== revision.current) return;
        markMailyCampaignRendered(campaignId, body);
        setRenderedBody(body);
        onChange(body);
        setError('');
      } catch (caught) {
        if (publishingRevision === revision.current)
          setError(
            caught instanceof Error
              ? caught.message
              : t`Unable to render email`,
          );
      } finally {
        if (publishingRevision === revision.current) setRendering(false);
      }
    },
    [availableNames, campaignId, onChange, onDirty],
  );

  useMailyDesignBridge({
    canvasTheme,
    onEditorReady,
    onThemeChange: (theme) => {
      setCanvasTheme(theme);
      currentTheme.current = theme;
      void publish(currentContent.current, theme);
    },
  });

  const extensions = useMemo(
    () => [
      VariableExtension.configure({
        variables: MAILY_VARIABLES.map(({ name, label, nativeName }) => ({
          name,
          label,
          valid: availableNames.has(nativeName),
          hideDefaultValue: true,
        })),
        suggestion: getVariableSuggestions('@'),
        disableInput: true,
      }),
      ImageUploadExtension.configure({
        allowedMimeTypes: [
          'image/png',
          'image/jpeg',
          'image/gif',
          'image/webp',
        ],
        onImageUpload: async (blob) => {
          markMailyCampaignDirty(campaignId);
          try {
            const file =
              blob instanceof File
                ? blob
                : new File([blob], 'image', { type: blob.type });
            const uploaded = await onImageUpload(file);
            if (uploaded.fileId)
              imageFileIds.current[uploaded.url] = uploaded.fileId;
            return uploaded.url;
          } catch (caught) {
            setError(t`Image upload failed`);
            throw caught;
          }
        },
      }),
    ],
    [availableNames, campaignId, onImageUpload],
  );

  return (
    <StyledContainer
      aria-label={t`Campaign email content`}
      className="vidalco-maily-scope"
      onKeyDown={(event) => event.stopPropagation()}
      onKeyUp={(event) => event.stopPropagation()}
    >
      {error && (
        <p role="alert">
          {t`Changes could not be saved:`} {error}
        </p>
      )}
      <StyledRenderingStatus role="status" aria-live="polite">
        {rendering ? t`Rendering email…` : ''}
      </StyledRenderingStatus>
      <StyledActionBar
        style={{ maxWidth: `calc(${canvasTheme.width} + 80px)` }}
      >
        <MailyEmailPreview
          body={renderedBody}
          campaignId={campaignId}
          rendering={rendering}
        />
      </StyledActionBar>
      <div
        style={
          {
            maxWidth: `calc(${canvasTheme.width} + 80px)`,
            margin: 'auto',
            '--maily-body-background': canvasTheme.bodyBackground,
            '--maily-text-color': canvasTheme.textColor,
          } as React.CSSProperties
        }
      >
        <MailyEditor
          contentJson={initialContent.current}
          extensions={extensions}
          config={{
            hasMenuBar: false,
            autofocus: false,
            immediatelyRender: false,
            bodyClassName: 'vidalco-maily-body',
            contentClassName: 'vidalco-maily-content',
            toolbarClassName: 'vidalco-maily-toolbar',
            spellCheck: false,
          }}
          onUpdate={(editor) => {
            currentContent.current = editor.getJSON();
            void publish(currentContent.current, currentTheme.current);
          }}
        />
      </div>
    </StyledContainer>
  );
};
