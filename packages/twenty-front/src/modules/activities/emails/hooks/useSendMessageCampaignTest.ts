import { useMutation } from '@apollo/client/react';
import { assertMailyCampaignReady } from '@/activities/emails/maily/mailySaveBarrier';

import { SEND_MESSAGE_CAMPAIGN_TEST } from '@/activities/emails/graphql/mutations/sendMessageCampaignTest';
import { getToastOptionsFromError } from '@/error-handler/utils/getToastOptionsFromError';
import { t } from '@lingui/core/macro';
import { useToast } from 'twenty-ui/components';
import {
  type SendMessageCampaignTestMutation,
  type SendMessageCampaignTestMutationVariables,
} from '~/generated-metadata/graphql';

type SendMessageCampaignTestParams = {
  campaignId: string;
  toAddress: string;
  unsubscribeTopicId?: string;
  subject: string;
  body: string;
  fromAddress: string;
};

export const useSendMessageCampaignTest = () => {
  const [sendMessageCampaignTestMutation, { loading }] = useMutation<
    SendMessageCampaignTestMutation,
    SendMessageCampaignTestMutationVariables
  >(SEND_MESSAGE_CAMPAIGN_TEST);

  const { enqueueToast } = useToast();

  const sendMessageCampaignTest = async (
    params: SendMessageCampaignTestParams,
  ): Promise<boolean> => {
    try {
      const { campaignId, ...input } = params;
      assertMailyCampaignReady(campaignId);
      const result = await sendMessageCampaignTestMutation({
        variables: { input },
      });

      if (!result.data?.sendMessageCampaignTest) {
        enqueueToast({
          variant: 'error',
          children: t`Failed to send test email`,
        });

        return false;
      }

      enqueueToast({
        variant: 'success',
        children: t`Test email sent to ${params.toAddress}`,
      });

      return true;
    } catch (error) {
      enqueueToast(getToastOptionsFromError({ error }));

      return false;
    }
  };

  return { sendMessageCampaignTest, loading };
};
