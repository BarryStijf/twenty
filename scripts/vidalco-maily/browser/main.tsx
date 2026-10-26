import { i18n } from '@lingui/core';
import { useCallback, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { VidalcoMailyEditor } from '../../../packages/twenty-front/src/modules/activities/emails/maily/VidalcoMailyEditor';
import { markMailyCampaignSaved } from '../../../packages/twenty-front/src/modules/activities/emails/maily/mailySaveBarrier';

i18n.loadAndActivate({ locale: 'en', messages: {} });
const VARIABLES = [
  { label: 'First name', value: '{{name.firstName}}' },
  { label: 'Last name', value: '{{name.lastName}}' },
  { label: 'Full name', value: '{{fullName}}' },
  { label: 'Email', value: '{{emails.primaryEmail}}' },
];

const Fixture = () => {
  const [initial] = useState(
    () => localStorage.getItem('maily-test-body') ?? '',
  );
  const [body, setBody] = useState(initial);
  const onChange = useCallback((value: string) => {
    localStorage.setItem('maily-test-body', value);
    setBody(value);
    markMailyCampaignSaved('fixture', value);
  }, []);
  return (
    <>
      <p>Isolated component fixture — no CRM connection, no email transport</p>
      <VidalcoMailyEditor
        campaignId="fixture"
        defaultValue={initial}
        onChange={onChange}
        onDirty={() => {}}
        onEditorReady={() => {}}
        variables={VARIABLES}
        onImageUpload={async () => ({
          url: `${location.origin}/test-image.svg`,
          fileId: '11111111-1111-4111-8111-111111111111',
        })}
      />
      <output data-testid="saved-source" style={{ display: 'none' }}>
        {body}
      </output>
    </>
  );
};

createRoot(document.getElementById('root')!).render(<Fixture />);
