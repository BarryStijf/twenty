// Tiptap owns the document; refs retain its initial snapshot and serialize
// asynchronous render/upload generations. Visible UI state uses useState.
/* oxlint-disable twenty/no-state-useref */
import { styled } from '@linaria/react';
import { t } from '@lingui/core/macro';
import { Editor as MailyEditor } from '@maily-to/core';
import {
  button,
  columns,
  divider,
  heading1,
  heading2,
  image,
  section,
  spacer,
  text,
} from '@maily-to/core/blocks';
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

import '@fontsource/montserrat/latin-400.css';
import '@fontsource/montserrat/latin-600.css';
import '@fontsource/montserrat/latin-700.css';
import '@maily-to/core/style.css';

const StyledContainer = styled.div`
  color: ${themeCssVariables.font.color.primary};
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 16px;

  #mly-editor {
    margin: 0 auto;
    max-width: 100%;
  }
  #mly-editor .tiptap {
    color: var(--maily-text-color);
    min-height: 360px;
  }
  #mly-editor,
  #mly-editor .tiptap * {
    font-family: Montserrat, Arial, sans-serif;
  }
  #mly-editor .vidalco-maily-body {
    background: var(--maily-body-background);
    border-radius: var(--maily-body-radius);
    padding: var(--maily-body-padding);
  }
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

const BLOCKS = [
  {
    title: 'Maily',
    commands: [
      text,
      heading1,
      heading2,
      button,
      image,
      divider,
      spacer,
      section,
      columns,
    ],
  },
];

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
      onKeyDown={(event) => {
        if (
          (event.key === '/' || event.key === '@') &&
          event.target instanceof Element &&
          event.target.closest('#mly-editor .ProseMirror')
        ) {
          event.stopPropagation();
        }
      }}
      style={{ background: canvasTheme.pageBackground }}
    >
      {error && (
        <p role="alert">
          {t`Changes could not be saved:`} {error}
        </p>
      )}
      <StyledRenderingStatus role="status" aria-live="polite">
        {rendering ? t`Rendering email…` : ''}
      </StyledRenderingStatus>
      <div
        style={
          {
            maxWidth: canvasTheme.width,
            margin: 'auto',
            '--maily-body-background': canvasTheme.bodyBackground,
            '--maily-body-padding': canvasTheme.padding,
            '--maily-body-radius': canvasTheme.cornerRadius,
            '--maily-text-color': canvasTheme.textColor,
          } as React.CSSProperties
        }
      >
        <MailyEditor
          contentJson={initialContent.current}
          extensions={extensions}
          blocks={BLOCKS}
          config={{
            autofocus: false,
            immediatelyRender: false,
            bodyClassName: 'vidalco-maily-body',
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
