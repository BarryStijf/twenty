import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { load } from 'js-yaml';

type Service = {
  environment?: Record<string, string>;
  networks: string[];
  ports?: string[];
  volumes?: string[];
  env_file?: unknown;
};

test('staging configuration has isolated resources and no external mail transport', () => {
  const config = load(
    readFileSync('staging/vidalco-maily/compose.yaml', 'utf8'),
  ) as {
    name: string;
    services: Record<string, Service>;
    networks: Record<string, { internal: boolean }>;
    volumes: Record<string, { external?: boolean } | null>;
  };
  assert.equal(config.name, 'vidalco-maily-staging');
  assert.equal(config.networks.isolated.internal, true);
  for (const service of Object.values(config.services)) {
    assert.deepEqual(service.networks, ['isolated']);
    assert.equal(service.env_file, undefined);
    for (const volume of service.volumes ?? [])
      assert.ok(Object.hasOwn(config.volumes, volume.split(':')[0]));
  }
  for (const volume of Object.values(config.volumes))
    assert.notEqual(volume?.external, true);
  for (const service of [config.services.server, config.services.worker]) {
    assert.equal(service.environment?.EMAIL_DRIVER, 'LOGGER');
    assert.equal(service.environment?.EMAILING_DOMAIN_DRIVER, 'LOG');
    assert.equal(service.environment?.ENABLE_REAL_EMAIL_SEND, 'false');
    assert.equal(new URL(service.environment!.PG_DATABASE_URL).hostname, 'db');
    assert.equal(new URL(service.environment!.REDIS_URL).hostname, 'redis');
    assert.ok(
      !Object.keys(service.environment!).some((key) =>
        /API_KEY|SMTP_HOST|ACCESS_KEY/.test(key),
      ),
    );
  }
  assert.deepEqual(config.services.server.ports, ['127.0.0.1:3030:3000']);
  assert.equal(config.services.db.ports, undefined);
  assert.equal(config.services.redis.ports, undefined);
});
