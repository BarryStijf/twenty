import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  campaignScalarWithFallback,
  resolveRecipientRelations,
  type CampaignRelationReaders,
} from './resolve-recipient-relations.util';

const scope = { workspaceId: 'synthetic-workspace', roleId: 'sender-role' };
const readers: CampaignRelationReaders = {
  company: async (receivedScope) => {
    assert.deepEqual(receivedScope, scope);
    return { name: 'Vidalco Testbedrijf' };
  },
  advisor: async () => ({ name: { firstName: 'Test', lastName: 'Adviseur' } }),
  project: async () => ({
    name: 'Testproject Urk',
    pointOfContactId: 'barry-test',
  }),
};

test('relation resolver uses explicit role and project context', async () => {
  assert.deepEqual(
    await resolveRecipientRelations({
      scope,
      recipient: {
        personId: 'barry-test',
        companyId: 'company',
        advisorId: 'advisor',
        projectId: 'project',
      },
      requested: ['bedrijf', 'projectnaam', 'klantadviseur'],
      readers,
    }),
    {
      bedrijf: 'Vidalco Testbedrijf',
      projectnaam: 'Testproject Urk',
      klantadviseur: 'Test Adviseur',
    },
  );
});

test('ambiguous project context never chooses the first or latest project', async () => {
  await assert.rejects(
    resolveRecipientRelations({
      scope,
      recipient: { personId: 'barry-test' },
      requested: ['projectnaam'],
      readers,
    }),
    /explicit projectId/,
  );
  await assert.rejects(
    resolveRecipientRelations({
      scope,
      recipient: { personId: 'other-person', projectId: 'project' },
      requested: ['projectnaam'],
      readers,
    }),
    /not linked/,
  );
});

test('relation access errors propagate, rather than turning into empty personalization', async () => {
  await assert.rejects(
    resolveRecipientRelations({
      scope,
      recipient: { personId: 'barry-test', companyId: 'denied' },
      requested: ['bedrijf'],
      readers: { ...readers, company: async () => null },
    }),
    /not readable/,
  );
  await assert.rejects(
    resolveRecipientRelations({
      scope: { ...scope, roleId: '' },
      recipient: { personId: 'barry-test' },
      requested: ['bedrijf'],
      readers,
    }),
    /sender role/,
  );
});

test('scalar normalization supports safe fallbacks without object coercion', () => {
  for (const missing of [undefined, null, ''])
    assert.equal(campaignScalarWithFallback(missing, 'klant'), 'klant');
  assert.equal(campaignScalarWithFallback('Barry', 'klant'), 'Barry');
  assert.throws(() => campaignScalarWithFallback({ name: 'Barry' }), /scalar/);
  assert.throws(() => campaignScalarWithFallback(['Barry']), /scalar/);
});
