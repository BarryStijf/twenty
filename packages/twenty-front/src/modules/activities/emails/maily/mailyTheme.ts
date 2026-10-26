// Outgoing brand colors must not change with the CRM user's light/dark theme.
/* oxlint-disable twenty/no-hardcoded-colors */
import { CANVAS_THEME_DEFAULTS } from 'twenty-shared/utils';

export const MAILY_FONT_FAMILY = 'Montserrat, Arial, sans-serif';
export const MAILY_CANVAS_THEME = {
  ...CANVAS_THEME_DEFAULTS,
  pageBackground: '#F5F5F5',
  bodyBackground: '#ffffff',
  textColor: '#222222',
  width: '640px',
  padding: '24px',
  cornerRadius: '8px',
};

export const MAILY_RENDER_THEME = {
  font: {
    fontFamily: 'Montserrat',
    fallbackFontFamily: 'Arial' as const,
    webFont: {
      url: 'https://cdn.jsdelivr.net/npm/@fontsource/montserrat@5.3.0/files/montserrat-latin-400-normal.woff2',
      format: 'woff2' as const,
    },
  },
  colors: { heading: '#222222', paragraph: '#222222' },
  button: { backgroundColor: '#95C11F', color: '#222222' },
  link: { color: '#F35725' },
  // Twenty's canonical canvas owns the outer page. Avoid nested page padding.
  container: {
    maxWidth: '100%',
    paddingTop: '0px',
    paddingRight: '0px',
    paddingBottom: '0px',
    paddingLeft: '0px',
  },
  body: {
    backgroundColor: 'transparent',
    paddingTop: '0px',
    paddingBottom: '0px',
  },
};
