// This imperative editor has one lifetime; callback refs avoid recreating it
// (and losing the native Design-panel selection) on every React render.
/* oxlint-disable twenty/no-state-useref */
import { Editor } from '@tiptap/core';
import { Paragraph } from '@tiptap/extension-paragraph';
import { Text } from '@tiptap/extension-text';
import { useEffect, useRef } from 'react';
import { type CanvasTheme, resolveCanvasTheme } from 'twenty-shared/utils';

import { EmailThemedDocument } from '@/activities/emails/editor/extensions/EmailThemedDocument';

export const useMailyDesignBridge = ({
  canvasTheme,
  onThemeChange,
  onEditorReady,
}: {
  canvasTheme: CanvasTheme;
  onThemeChange: (theme: CanvasTheme) => void;
  onEditorReady: (editor: Editor | null) => void;
}) => {
  const callbacks = useRef({ onThemeChange, onEditorReady });
  callbacks.current = { onThemeChange, onEditorReady };
  const initialTheme = useRef(canvasTheme);

  useEffect(() => {
    // Twenty uses Tiptap 3, Maily 0.3.7 uses Tiptap 2. Share only page-design
    // attributes, never pass one editor's state/plugins into the other editor.
    const bridge = new Editor({
      extensions: [EmailThemedDocument, Paragraph, Text],
      content: {
        type: 'doc',
        attrs: { canvasTheme: initialTheme.current },
        content: [{ type: 'paragraph' }],
      },
      onUpdate: ({ editor }) => {
        const theme = resolveCanvasTheme(editor.state.doc.attrs.canvasTheme);
        if (theme) callbacks.current.onThemeChange(theme);
      },
    });
    callbacks.current.onEditorReady(bridge);
    return () => {
      callbacks.current.onEditorReady(null);
      bridge.destroy();
    };
  }, []);
};
