import { RecordShareRowCause } from 'twenty-shared/types';
import { type EntityManager } from 'typeorm';

import { getWorkspaceSchemaName } from 'src/engine/workspace-datasource/utils/get-workspace-schema-name.util';

export const findAgentChatChannelGrantSourceIds = async ({
  manager,
  workspaceId,
  objectMetadataId,
  threadId,
}: {
  manager: Pick<EntityManager, 'createQueryBuilder'>;
  workspaceId: string;
  objectMetadataId: string;
  threadId: string;
}): Promise<string[]> => {
  const grants = await manager
    .createQueryBuilder()
    .select('record_share."sourceId"', 'channelId')
    .distinct(true)
    .from(`${getWorkspaceSchemaName(workspaceId)}.recordShare`, 'record_share')
    .where('record_share."objectMetadataId" = :objectMetadataId', {
      objectMetadataId,
    })
    .andWhere('record_share."recordId" = :threadId', { threadId })
    .andWhere('record_share."rowCause" = :rowCause', {
      rowCause: RecordShareRowCause.RULE,
    })
    .getRawMany<{ channelId: string }>();

  return grants.map(({ channelId }) => channelId);
};
