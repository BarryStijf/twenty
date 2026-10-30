# Vidalco Maily patch — Twenty v2.42.6

## Vervolg: gecontroleerde productie-uitrol

De eerder voorbereide stagingconfiguratie blijft uitsluitend als historisch testartefact bewaard en wordt niet
uitgevoerd. De gekozen route is een gecontroleerde directe uitrol na een schone commit, volledige lokale checks,
een verse gevalideerde productiebackup en een immutable rollbackdigest. De relationele resolver is niet aan de
native sendflow gekoppeld; bedrijf, projectnaam en klantadviseur worden daarom niet in de editor aangeboden.

## Status and scope

Local implementation on branch `feature/vidalco-maily-editor`, based on the official tag
`twenty/v2.42.6`, commit **`1e14eecba3a8ad8c72bb09da74f7c95d21f4cf04`**.
Clone: `C:\DEV\twenty-vidalco`. No production API requests, deployment, database migration,
record edits, Docker/Portainer changes or email delivery were performed in this phase.

**This is a locally built and component/contract-tested patch, not a completed production acceptance test.**
Company/project/adviser personalization is not silently invented or offered. Production deployment requires
all local checks, a verified backup and an immutable custom image; acceptance then uses one synthetic campaign.

## Technical decisions: A / B / C

### A. Can plain Maily HTML be stored in bodyTemplate?

**No, not as a plain string.** Both `compile-campaign-email-content.util.ts` (test/single render)
and `compile-campaign-batch-template.util.ts` (campaign batches) parse `bodyTemplate` with
`parseCanonicalEmailDocument`. The document needs `type: doc` and `attrs.schemaVersion: 1`.
`sendTest({ html })` is a misleading internal argument name: the value is passed to
`renderCampaignEmail({ bodyTemplate: html })`, not directly delivered unchanged.

### B. Is separate source storage plus server rendering necessary?

It is possible, but not the smallest verified change for this release. The existing canonical
schema already supports an `html` node and preserves extra document attributes via Zod
`looseObject`. Thus source and a native-compatible derived representation can be persisted
**atomically in the existing bodyTemplate field**. No extra field, app storage or migration is required.

### C. Implemented minimal contract

```text
bodyTemplate = JSON.stringify({
  type: 'doc',
  attrs: {
    schemaVersion: 1,
    canvasTheme: { ...native Twenty page design... },
    vidalcoMaily: {
      format: 'vidalco-maily', version: 1,
      contentJson: { ...editable Maily document... },
      imageFileIds: { '<uploaded URL>': '<Twenty file UUID>' }
    }
  },
  content: [{ type: 'html', attrs: { html: '<Maily-rendered fragment>' } }]
})
```

Maily JSON is **not** inserted as Twenty's native node tree. It is explicitly versioned source
metadata. The native content tree is a valid canonical document containing one supported HTML block.
`@maily-to/render` runs in the browser before autosave; only the latest successful render is published.
The fragment keeps Maily font/media styles but removes its outer document/body wrapper, because Twenty
owns the email page. Empty React text-separator comments are removed: tests exposed a DOMPurify
mutation-XSS false positive next to escaped personalized angle brackets if these comments remain.

The unchanged server compiler still performs variable substitution, HTML sanitization and plain-text
generation. The batch compiler still creates `v_h_*`/`v_t_*` tags and replacement maps. Native audience,
unsubscribe, billing, scheduling, permissions, recipients, statistics and lifecycle code is unchanged.
The contract is tested against the actual release's helpers, not an imitation renderer.

## Upstream files changed

Paths below are relative to the clone root.

| File | Reason |
|---|---|
| `packages/twenty-front/package.json` | Pinned Maily, Montserrat, isolated Tiptap-2 type import |
| `yarn.lock` | Dependency resolution; deduplicated ProseMirror model |
| `.yarnrc.yml` | Supplies missing Tiptap-2 code-block peer for Maily |
| `packages/twenty-front/src/modules/activities/emails/components/CampaignBodyField.tsx` | Lazy Maily editor only for explicitly marked Maily campaigns; legacy branch preserved |
| `packages/twenty-front/src/modules/command-menu-item/engine-command/global/components/ComposeCampaignCommand.tsx` | Creates new campaigns with an explicit versioned Maily marker |
| `packages/twenty-shared/src/utils/tiptap/list-campaign-variables-for-fields.ts` | Exposes primary email and first address line through the native sender contract |
| `packages/twenty-front/src/modules/activities/emails/hooks/useCampaignBodyState.ts` | Exposes native `markDirty` during async rendering |
| `packages/twenty-front/src/modules/activities/emails/hooks/usePersistedCampaignDraft.ts` | Exposes `markDirty`; acknowledges actual network persistence and serializes Maily body saves |
| `packages/twenty-front/src/modules/activities/emails/hooks/useSendMessageCampaign.ts` | Refuses send while Maily rendering/saving failed or is pending |
| `packages/twenty-front/src/modules/activities/emails/hooks/useSendMessageCampaignTest.ts` | Same barrier; campaignId used locally, never added to mutation input |
| `packages/twenty-front/src/modules/side-panel/pages/send-campaign-test/components/SidePanelSendCampaignTestPage.tsx` | Passes campaignId to the local save barrier |
| `packages/twenty-sdk/rollup.config.sdk-dts.mjs` | Build portability: `path.isAbsolute` recognizes Windows absolute paths when bundling declarations |

No entity, metadata field, database migration, send resolver or Dockerfile is changed. The shared campaign
variable catalog is consumed by both frontend and server. The isolated relation prototype is not imported by
the sendflow. The SDK build fix is independent of the editor and can be dropped when upstream supports Windows paths.

## New files

Under `packages/twenty-front/src/modules/activities/emails/maily/`:

- `VidalcoMailyEditor.tsx` — actual native Maily editor, scoped layout, image bridge and rendering feedback.
- `types.ts` — editable source and canonical wrapper types.
- `mailyTheme.ts` — Vidalco colors, Montserrat, 640px native page defaults.
- `mailyVariables.ts` — Dutch names mapped to verified native variable names when available.
- `mailyBodyContract.ts` — marked-source reader, canonical serialization and unsafe-source rejection.
- `mailyRenderer.ts` — Maily HTML → supported native HTML node; no native node-schema masquerading.
- `mailySaveBarrier.ts` — dirty/rendered/persisted barrier and ordered body saves.
- `useMailyDesignBridge.ts` — Tiptap-3 page-design controller for Twenty's native Design panel.

Under `scripts/vidalco-maily/`:

- `contract.test.ts` — native parser, renderer, testmail compiler, batch compiler, escaping, source and save-order tests.
- `browser.spec.ts`, `playwright.config.ts`, `vite.config.mts` — isolated browser component checks.
- `browser/index.html`, `browser/main.tsx`, `browser/public/test-image.svg` — synthetic local test fixture only.
- `build-lint-plugin.mjs` — Windows-friendly invocation of the upstream lint-plugin bundler.
- `.gitignore` — excludes generated browser build/test artifacts.

The fixture is not imported into the product router or production entrypoint. Its localStorage and mock
upload callback are only test doubles; production integration uses native Twenty hooks.

## Dependencies and Tiptap isolation

- `@maily-to/core`: **0.3.7**, exact.
- `@maily-to/render`: **0.2.3**, exact.
- `@vidalco/tiptap-core-v2`: npm alias of **@tiptap/core 2.27.3**, for Maily's JSONContent type.
- Package extension supplies **@tiptap/extension-code-block 2.27.3** inside Maily's dependency tree.
- Lockfile deduplicates `prosemirror-model` to **1.25.12** within all existing compatible ranges.

Twenty uses Tiptap 3.30.5. Passing a Maily/Tiptap-2 Editor into Twenty's Tiptap-3 hooks would be unsafe.
The design bridge therefore owns an independent native Tiptap-3 document with only canvas attributes.
It exposes the existing `Editor` interface to `activeEmailEditorState` and `useCampaignCanvasWidth`.
Maily's selection/bubble menus stay inside Maily; the native Design panel controls page-level settings.

The editor uses Maily's unmodified default slash-command registry and the same core configuration as the
Maily Playground: no fixed menu bar, Inter UI typography, a borderless body and 40px horizontal editor padding.
The surrounding Twenty canvas keeps its configurable email width. This exposes all 21 standard blocks,
Custom HTML, and the three built-in header and footer templates. Twenty-specific code only supplies variables,
native image upload, page design and persistence.
Outgoing email rendering remains branded with the Vidalco Montserrat theme.

The initial browser test caught two ProseMirror-model constructors loaded together; plain typing failed.
The compatible lockfile deduplication fixed this. This must be regression-tested after dependency updates.
There is no forced Tiptap-major upgrade in the existing Twenty editor stack.

## Persistence and existing campaigns

- New campaigns are created with an explicit versioned Maily marker.
- Empty existing bodies remain in the native editor and are never inferred to be Maily.
- A valid `attrs.vidalcoMaily` marker restores Maily source; the native draft autosave updates bodyTemplate.
- Unmarked existing canonical documents continue using **the original native editor and insert rail**.
- No automatic conversion, reset or destructive migration is implemented.
- Marked but unsupported/corrupted source is blocked from editing, rather than falling back to a lossy native edit.
- `markDirty` prevents a remote echo during asynchronous rendering from reseeding a pristine editor.
- Out-of-order render completions cannot publish older content. Maily body requests are serialized.
- Test/send are blocked until the latest rendered body has a successful persistence response.
- Reload while unsaved invokes the browser's beforeunload protection.

Remaining production acceptance checks: navigation/unmount during a pending render, loss of network during autosave,
multi-tab/AI edits, server normalization of extra attributes, duplicate-campaign behavior and access denial.
Twenty's existing draft policy is last-write-wins, not collaborative/optimistic-concurrency storage.

## Images

`CampaignBodyField` passes the existing `useUploadEmailImage().uploadEmailImage` to Maily's native
`ImageUploadExtension`. That hook uses `useDirectFileUpload`, `FileFolder.EmailImage`, existing MIME/size
validation and the current user session. Returned URLs are used as image src; available fileIds are preserved
in source metadata. There is no second media backend and no prototype `data/media` dependency.

In this exact release, `file-folder.interface.ts` sets `FileFolder.EmailImage.ignoreExpirationToken = true`.
`FileByIdGuard` still validates token signature, fileId, workspace and suspension status. The existing URL can
therefore remain usable beyond its JWT expiry; do not strip the token or replace this with a blob URL.

The browser upload contract was tested with a synthetic callback. **Actual upload/storage serving against
a local Twenty backend has not been exercised**, since no backend/Docker is available here.

## Variables and limits

| UI name | Native substitution | Status |
|---|---|---|
| Voornaam | `name.firstName` | Working; browser + server-compiler tested |
| Achternaam | `name.lastName` | Available when native Person metadata provides it |
| Volledige naam | `fullName` | Native computed variable |
| E-mail | `emails.primaryEmail` | Native Person composite field |
| Adres | `adres.addressStreet1` | Requires the workspace's custom Person `adres` field; street line only |
| Bedrijf | — | Not offered; relation traversal is not integrated |
| Projectnaam | — | Not offered; an explicit project-selection rule is required |
| Klantadviseur | — | Not offered; relation traversal is not integrated |

Only the five supported labels are offered. Availability is checked against
`useCampaignEmailEditorVariables`, not assumed. Existing source containing an unknown variable fails export
and remains unsaved instead of substituting an empty value.

Native campaign batch substitution also has no Maily fallback syntax. The fallback input is hidden and a
document containing a nonempty fallback is rejected, rather than silently discarding it. Extending relation
resolution/fallbacks requires a separately tested server contract, with permissions and a project-selection
rule. These relation variables are explicitly outside the first production rollout.

Maily's Repeat block is available and its editable source round-trips, matching the Playground. The current
native campaign variable catalog is scalar, however, so no iterable CRM field is offered for a data-driven
loop. Repeat content without iterable data is omitted by Maily's renderer rather than expanded with invented
values.

## Test and send path

```text
Native campaign form
  → Maily onUpdate
  → @maily-to/render
  → canonical doc / html node + vidalcoMaily source metadata
  → useCampaignBodyState / native updateOneRecord

Native Test
  → existing sendMessageCampaignTest mutation (same input shape)
  → MessageCampaignService.sendTest
  → renderCampaignEmail → compileCampaignEmailContent
  → canonical binding resolution + compileOutboundEmailContent + sanitizer
  → existing marketing sender / unsubscribe / rate limits

Native Send
  → existing sendMessageCampaign mutation (campaignId, scheduledAt)
  → existing prepare/permission/audience/credit/lifecycle/materialization path
  → compileCampaignBatchTemplate → native replacement tags
  → existing batch sender / unsubscribe / billing / stats
```

Source inspection additionally resolves the earlier audit's provider uncertainty at code level:
`EmailingDomainDriverFactory` selects **AWS_SES, RESEND or LOG** from `EMAILING_DOMAIN_DRIVER`.
This campaign pipeline is not the normal Microsoft Graph mailbox-send path. The production setting itself
was not read in this phase. Local/staging acceptance tests should use `EMAILING_DOMAIN_DRIVER=LOG`, no real
provider credentials, isolated data and blocked outbound provider traffic. Merely setting the prototype's
`ENABLE_REAL_EMAIL_SEND=false` does not configure upstream Twenty's sender.

## Verification results

- Focused Yarn dependency installation succeeded (existing upstream peer warnings remain).
- Full frontend Oxlint, type-aware: **0 warnings, 0 errors**, over 9,383 files.
- Full frontend oxfmt check: **passed**, over 9,751 files.
- Full frontend direct `tsgo -p tsconfig.json --noEmit`: **passed**.
- Complete frontend Vite production build: **passed**; no chunk-size-limit override.
- Browser tests: **passed** — Playground styling and complete block/template registry, formerly omitted block
  insertion/rendering, typing, @voornaam, slash commands, heading, button, section, columns, mock image
  callback/fileId, source serialization, browser HTML generation and reload.
- Native contract tests: **7 passed** — parser/source preservation, real test/batch compilers, escaping,
  temporary image URL rejection, unsupported-variable rejection, send barrier and ordered saves.
  No sender/provider action is executed.
- Existing native `usePersistedCampaignDraft` Jest suite: **4 passed**.

Not claimed as tested: authenticated full campaign page, actual From/To pickers, production permissions,
native Test/Send network invocation, scheduling workers, actual Twenty storage upload, dark mode acceptance,
cross-client Outlook/Gmail rendering, broad regression coverage or a Docker image run.

The full Nx orchestration encountered a Windows-only upstream quoted-glob/rimraf failure in the SDK build.
The necessary packages were built with their equivalent direct tools; the declaration bundler also needed
the Windows `isAbsolute` fix above. The final frontend Vite build and direct typecheck pass. A clean Linux
Docker build is still required before release.

## Reproducing local checks

Use Node 24 and the repository's Yarn 4.13.0, not npm install in this monorepo.

```powershell
corepack yarn workspaces focus twenty twenty-front twenty-server twenty-emails twenty-shared
# Build workspace dependencies with Nx on a supported Linux environment:
corepack yarn nx build twenty-front
corepack yarn nx build twenty-emails

# From packages/twenty-front:
node ../../node_modules/@typescript/native-preview/bin/tsgo.js -p tsconfig.json --noEmit
node ../../node_modules/oxlint/bin/oxlint --type-aware -c .oxlintrc.json src/
node ../../node_modules/oxfmt/bin/oxfmt --check src/
node ../../node_modules/vite/bin/vite.js build

# From the repository root (pure native compiler tests; no DB/network):
$env:TSX_TSCONFIG_PATH='packages/twenty-server/tsconfig.json'
node --import tsx --test scripts/vidalco-maily/contract.test.ts

# Isolated browser fixture; no CRM credentials or mail transport:
node node_modules/@playwright/test/cli.js install chromium
node node_modules/@playwright/test/cli.js test --config scripts/vidalco-maily/playwright.config.ts
```

`PLAYWRIGHT_CHROMIUM_EXECUTABLE` may point to an already installed Chromium binary.
The fixture listens only on 127.0.0.1:4317 and the browser test blocks non-local requests.
For the native frontend use its usual localhost Vite server and a **separate local backend**; never point
this development build at production for testing writes.

## Upgrade/reapply strategy

1. Start from a new clean official release tag and create a new integration branch.
2. Cherry-pick the dependency, isolated-module/integration and test/docs commits from this branch.
3. Inspect CampaignBodyField, native draft persistence/markDirty and the Test/Send hooks first.
4. Reverify the canonical schema: HTML-node support, max HTML length (100,000 characters in v2.42.6),
   schemaVersion and preservation of extra doc attributes. Fail closed if any contract changes.
5. Reverify variable collection, context-sensitive escaping, compiler/sanitizer and batch-tag behavior.
6. Reverify native Design-panel editor API, image upload return shape and EmailImage token policy.
7. Re-run unit/browser/full-page/staging checks, including unrelated native rich-text editors, because
   ProseMirror deduplication affects the common underlying model package.
8. Remove the Windows SDK workaround once upstream fixes its declaration bundler.

Likely conflicts: CampaignBodyField props, draft/save hooks, send-test parameter types, Tiptap major versions,
native canonical schema changes, sanitizer changes and dependency peer resolution. The isolated module is
easy to carry, but this is still a maintained source patch/custom image—not a zero-maintenance Twenty App.

## Building a custom Docker image later (not executed)

After full staging acceptance, build on a Linux/Docker machine from a clean checkout of the exact patch commit.
Use the existing Dockerfile and explicitly select target **twenty** (the Dockerfile also contains other targets).

```sh
docker build --target twenty \
  --build-arg APP_VERSION=2.42.6-vidalco-maily.1 \
  -f packages/twenty-docker/twenty/Dockerfile \
  -t vidalco/twenty:2.42.6-maily.1 .
```

The Dockerfile may reuse `packages/twenty-front/build` if present; use a clean checkout so an old host build
cannot be picked up accidentally. No `.env`, prototype credentials or test artifacts belong in the image context.
First run it against isolated PostgreSQL/Redis/storage and a LOG sender. Preserve the production stack export,
current immutable image digest and recoverable DB/storage backup before a separately authorized rollout.

## Rollback

Restore the **previous recorded image digest**, not merely a floating `latest` tag. This patch adds no schema
migrations and changes no server lifecycle code. Existing unmarked campaigns are unaffected. Newly created
Maily campaigns still contain a canonical native HTML node, so the original v2.42.6 renderer can render/send
their exported content (covered by contract tests).

However, editing a Maily campaign in the original native editor may discard its extra source metadata.
Before rollback, back up all marked bodyTemplate values, freeze edits to marked campaigns and retain the
patched image/source. A rollback is not permission to perform a bulk destructive conversion. Verify rendering
and data preservation in staging first; restore backups only through a deliberate recovery procedure.
