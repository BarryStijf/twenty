// Prototype only: the caller must supply role-scoped readers. This module deliberately cannot
// instantiate a system/bypass repository or choose an arbitrary opportunity.
export type CampaignRelationScope = {
  workspaceId: string;
  roleId: string;
};

export type CampaignRecipientRelations = {
  personId: string;
  companyId?: string | null;
  advisorId?: string | null;
  projectId?: string | null;
};

export type CampaignRelationReaders = {
  company: (
    scope: CampaignRelationScope,
    id: string,
  ) => Promise<{ name: string | null } | null>;
  advisor: (
    scope: CampaignRelationScope,
    id: string,
  ) => Promise<{
    name: { firstName?: string | null; lastName?: string | null } | null;
  } | null>;
  project: (
    scope: CampaignRelationScope,
    id: string,
  ) => Promise<{ name: string | null; pointOfContactId: string | null } | null>;
};

export const campaignScalarWithFallback = (
  value: unknown,
  fallback = '',
): string => {
  if (value === null || value === undefined || value === '') return fallback;
  if (typeof value === 'string') return value;
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  if (typeof value === 'boolean') return String(value);
  throw new Error(
    'Campaign variable must resolve to a scalar, not an object or array.',
  );
};

export const resolveRecipientRelations = async ({
  scope,
  recipient,
  requested,
  readers,
}: {
  scope: CampaignRelationScope;
  recipient: CampaignRecipientRelations;
  requested: readonly ('bedrijf' | 'projectnaam' | 'klantadviseur')[];
  readers: CampaignRelationReaders;
}): Promise<Record<string, string>> => {
  if (!scope.workspaceId || !scope.roleId)
    throw new Error('A workspace and sender role are required.');
  const values: Record<string, string> = {};
  for (const variable of requested) {
    switch (variable) {
      case 'bedrijf': {
        const company = recipient.companyId
          ? await readers.company(scope, recipient.companyId)
          : null;
        if (recipient.companyId && !company)
          throw new Error('Company is missing or not readable by the sender.');
        values.bedrijf = campaignScalarWithFallback(company?.name);
        break;
      }
      case 'klantadviseur': {
        const advisor = recipient.advisorId
          ? await readers.advisor(scope, recipient.advisorId)
          : null;
        if (recipient.advisorId && !advisor)
          throw new Error('Advisor is missing or not readable by the sender.');
        values.klantadviseur = [
          advisor?.name?.firstName,
          advisor?.name?.lastName,
        ]
          .map((value) => campaignScalarWithFallback(value))
          .filter(Boolean)
          .join(' ');
        break;
      }
      case 'projectnaam': {
        if (!recipient.projectId)
          throw new Error(
            'Projectnaam requires an explicit projectId for this recipient.',
          );
        const project = await readers.project(scope, recipient.projectId);
        if (!project || project.pointOfContactId !== recipient.personId) {
          throw new Error(
            'The selected project is not readable or is not linked to this recipient.',
          );
        }
        values.projectnaam = campaignScalarWithFallback(project.name);
        break;
      }
      default:
        throw new Error(`Unsupported campaign relation: ${String(variable)}`);
    }
  }
  return values;
};
