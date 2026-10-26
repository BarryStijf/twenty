import { t } from '@lingui/core/macro';
import { CoreObjectNameSingular } from 'twenty-shared/types';

import { type MessageCampaign } from '@/activities/emails/types/MessageCampaign';
import { useUpdateOneRecord } from '@/object-record/hooks/useUpdateOneRecord';
import { useRecordSeededDraft } from '@/object-record/record-seeded-draft/hooks/useRecordSeededDraft';
import { useToast } from 'twenty-ui/components';
import {
  hasPendingMailyCampaign,
  markMailyCampaignSaved,
  persistCampaignBodyInOrder,
} from '@/activities/emails/maily/mailySaveBarrier';

type UsePersistedCampaignDraftArgs<TDraft extends object> = {
  campaignId: string;
  initialDraft: () => TDraft;
  toUpdateOneRecordInput: (
    draft: TDraft,
  ) => Partial<Omit<MessageCampaign, 'id'>>;
};

export const usePersistedCampaignDraft = <TDraft extends object>({
  campaignId,
  initialDraft,
  toUpdateOneRecordInput,
}: UsePersistedCampaignDraftArgs<TDraft>) => {
  const { updateOneRecord } = useUpdateOneRecord();
  const { enqueueToast } = useToast();

  const { draft, updateDraft, markDirty, flush, draftResyncKey } =
    useRecordSeededDraft({
      upstreamDraft: initialDraft(),
      onPersist: (nextDraft) => {
        const updateOneRecordInput = toUpdateOneRecordInput(nextDraft);
        const persist = () =>
          updateOneRecord<MessageCampaign>({
            objectNameSingular: CoreObjectNameSingular.MessageCampaign,
            idToUpdate: campaignId,
            updateOneRecordInput,
          });
        const request =
          typeof updateOneRecordInput.bodyTemplate === 'string' &&
          hasPendingMailyCampaign(campaignId)
            ? persistCampaignBodyInOrder(campaignId, persist)
            : persist();
        request
          .then(() => {
            if (typeof updateOneRecordInput.bodyTemplate === 'string') {
              markMailyCampaignSaved(
                campaignId,
                updateOneRecordInput.bodyTemplate,
              );
            }
          })
          .catch(() =>
            enqueueToast({
              variant: 'error',
              children: t`Failed to save the campaign`,
            }),
          );
      },
    });

  return {
    draft,
    updateDraft,
    markDirty,
    flush,
    // Inputs seeded through defaultValue (TipTap editors, record picker) read
    // the draft on mount only; key them with this to remount on adoption.
    draftResyncKey: `${campaignId}-${draftResyncKey}`,
  };
};
