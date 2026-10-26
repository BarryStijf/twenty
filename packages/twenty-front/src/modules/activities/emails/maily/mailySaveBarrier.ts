const PENDING_CAMPAIGNS = new Map<string, string | null>();
const SAVE_QUEUES = new Map<string, Promise<void>>();

export const persistCampaignBodyInOrder = <TResult>(
  campaignId: string,
  persist: () => Promise<TResult>,
): Promise<TResult> => {
  const operation = (SAVE_QUEUES.get(campaignId) ?? Promise.resolve()).then(
    persist,
  );
  const settled = operation.then(
    () => undefined,
    () => undefined,
  );
  SAVE_QUEUES.set(campaignId, settled);
  void settled.then(() => {
    if (SAVE_QUEUES.get(campaignId) === settled) SAVE_QUEUES.delete(campaignId);
  });
  return operation;
};

export const hasPendingMailyCampaign = (campaignId: string) =>
  PENDING_CAMPAIGNS.has(campaignId);

export const markMailyCampaignDirty = (campaignId: string) => {
  PENDING_CAMPAIGNS.set(campaignId, null);
};

export const markMailyCampaignRendered = (campaignId: string, body: string) => {
  PENDING_CAMPAIGNS.set(campaignId, body);
};

export const markMailyCampaignSaved = (campaignId: string, body: string) => {
  // A late response for an earlier revision cannot unlock the current draft.
  if (PENDING_CAMPAIGNS.get(campaignId) === body)
    PENDING_CAMPAIGNS.delete(campaignId);
};

export const assertMailyCampaignReady = (campaignId: string) => {
  if (PENDING_CAMPAIGNS.has(campaignId)) {
    throw new Error(
      'The Maily campaign has unsaved changes. Wait for rendering and saving, or resolve the editor error before sending.',
    );
  }
};
