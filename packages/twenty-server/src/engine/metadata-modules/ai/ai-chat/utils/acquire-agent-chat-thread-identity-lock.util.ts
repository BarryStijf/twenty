import { type EntityManager } from 'typeorm';

const AGENT_CHAT_THREAD_IDENTITY_LOCK_KEY_PREFIX = 'agent-chat-thread-identity';

export const acquireAgentChatThreadIdentityLock = async ({
  manager,
  workspaceId,
  mode,
}: {
  manager: Pick<EntityManager, 'query'>;
  workspaceId: string;
  mode: 'shared' | 'exclusive';
}): Promise<void> => {
  await manager.query(
    mode === 'shared'
      ? 'SELECT pg_advisory_xact_lock_shared(hashtextextended($1, 0))'
      : 'SELECT pg_advisory_xact_lock(hashtextextended($1, 0))',
    [`${AGENT_CHAT_THREAD_IDENTITY_LOCK_KEY_PREFIX}:${workspaceId}`],
  );
};
