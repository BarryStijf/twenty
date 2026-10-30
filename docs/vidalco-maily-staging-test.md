# Vidalco Maily staging — historisch, niet uitvoeren

## Huidige status

**Deze voorbereiding blijft bewaard, maar de gekozen productieroute bouwt of start geen aparte stagingomgeving.**

De gecontroleerde branch is `feature/vidalco-maily-editor` in `C:\DEV\twenty-vidalco`.
De machine heeft geen Docker/Podman, PostgreSQL of Redis in PATH of de gecontroleerde standaardinstallatiemappen.
`wsl --list --verbose` levert slechts de WSL-installatiehelp op; er is geen bruikbare Linux-runtime aangetroffen.
Deze sessie is geen Windows-administrator. Docker/WSL installeren en eventueel herstarten vereist een actie
buiten deze sessie. Er zijn geen systemen geïnstalleerd, services gewijzigd of remote Docker-contexten gebruikt.

Er is geen productie-API-key geladen en er zijn geen productie-API-aanvragen gedaan.

## Voorbereide architectuur

`staging/vidalco-maily/compose.yaml` is een **nog niet door Docker gevalideerde/startgeteste** Compose-configuratie:

- projectnaam `vidalco-maily-staging`;
- server en worker uit de huidige lokale source, image `vidalco/twenty-maily:local-staging`;
- eigen PostgreSQL 16-database `vidalco_maily_stage` en eigen Redis 7;
- uitsluitend projectgebonden named volumes voor database, Redis, native Twenty local storage en backups;
- geen bestaande/externe volumes, host databasepoorten, productiehosts of productiegegevens;
- UI alleen gepubliceerd op `127.0.0.1:3030`;
- alle runtimecontainers uitsluitend op een Docker-netwerk met `internal: true`;
- `EMAILING_DOMAIN_DRIVER=LOG` voor campagnes en `EMAIL_DRIVER=LOGGER` voor gewone systeemmails;
- geen providercredentials, SMTP-server, Microsoft-account of productie-API-key;
- serverheap maximaal 6144 MiB, workerheap 2048 MiB; builds en tests sequentieel uitvoeren.

De opgenomen databasewachtwoorden/APP_SECRET zijn expliciete publieke **local-test-only** waarden, geen
productiesecrets. De `.dockerignore` sluit nu ook geneste `.env*`-bestanden uit, behalve `.env.example`.

`ENABLE_REAL_EMAIL_SEND=false` staat er als aanvullende conventie. Upstream Twenty gebruikt die flag
niet als verzendbeveiliging: de echte maatregelen zijn LOG/LOGGER, geen credentials en het interne netwerk.
Na starten moet een egress-proef bevestigen dat server én worker geen extern adres kunnen bereiken.
Deze netwerkbeveiliging is nog niet runtime-getest. Image pulls/build-dependencies vereisen wel internet op
de lokale Docker-host; dat geeft de runtimecontainers geen extern mailtransport.

## LOG-driver geverifieerd in bron

De bestaande `LogEmailingDomainDriver` is geschikt en hoeft niet vervangen te worden:

- `sendEmail()` voegt native unsubscribe-content toe, logt onderwerp/ontvanger/tekst/HTML en retourneert
  een synthetisch `log-...` messageId;
- `sendEmailBatch()` logt gepersonaliseerde HTML per synthetische ontvanger en retourneert synthetische resultaten;
- domain verification wordt gesimuleerd; er wordt geen externe provider aangeroepen;
- de campaign service controleert nog steeds domeinstatus, unsubscribe-hostname, credits en permissies.

Het laatste punt moet in de echte stagingomgeving worden afgehandeld; het instellen van LOG alleen bewijst
niet dat een nieuw workspace direct send-ready is. Er zijn geen bypasses voor die controles toegevoegd.

## Starten zodra Docker beschikbaar is

Eerst Docker Desktop met Linux-containers installeren/starten. Gebruik geen productie-Dockercontext.
Vanuit de repositoryroot:

```powershell
powershell -NoProfile -File staging/vidalco-maily/preflight.ps1
docker compose -f staging/vidalco-maily/compose.yaml config
```

De preflight controleert een lokale named-pipe engine, Linux-containers en een bekende lokale context;
bij Docker-host/contextoverrides weigert hij verder te gaan. De preflight start zelf niets.

Voor een geheugengecontroleerde build kan een aparte lokale BuildKit-builder worden gebruikt:

```powershell
docker buildx create --name vidalco-maily-build --driver docker-container --buildkitd-config staging/vidalco-maily/buildkitd.toml
docker buildx build --builder vidalco-maily-build --load --target twenty --build-arg APP_VERSION=2.42.6-vidalco-maily-staging -f packages/twenty-docker/twenty/Dockerfile -t vidalco/twenty-maily:local-staging .
docker compose -f staging/vidalco-maily/compose.yaml up -d --no-build
```

`max-parallelism=1` beperkt gelijktijdige BuildKit-stappen. De officiële Dockerfile heeft eigen buildlimieten;
een lokale frontend-build gebruikt `NODE_OPTIONS=--max-old-space-size=6144`. Geen hostbuild en Dockerbuild
tegelijk starten. Een al aanwezige `packages/twenty-front/build` kan door de upstream Dockerfile worden
hergebruikt; verifieer daarom eerst dat die build bij dezelfde source hoort. Deze Dockercommando's zijn
hier **niet uitgevoerd**.

Na geslaagde migraties: UI op `http://localhost:3030`, nieuw workspace `Vidalco Maily Staging`, uitsluitend
synthetische beheerders/ontvangers. Er is nog geen loginaccount aangemaakt; er worden geen bestaande
productielogins of sessietokens gebruikt.

## Testdata

`staging/vidalco-maily/test-data.json` bevat synthetische fixtures, nog **niet geseed**:

| Entiteit | Fixture |
|---|---|
| Persoon | Barry Test, `test@example.com` |
| Bedrijf | Vidalco Testbedrijf |
| Project | Testproject Urk |
| Klantadviseur | Test Adviseur |
| Lijst | Alleen synthetische ontvangers |
| Campagne | Maily integratietest |
| Afzender | `staging@example.com` |
| Legacy-campagne | Native canvas regressietest, zonder Maily-metadata |

De fixture is geen blind API-importscript: IDs, relaties, workspace member en custom metadata moeten via
de lokale ondersteunde API/UI worden aangemaakt en teruggelezen. Vooral `klantadviseur` en `adres` zijn
workspace-customvelden uit de eerdere audit en bestaan niet vanzelf in een lege standaardworkspace.

## Relationele variabelen: onafhankelijke resolverlaag

Historisch prototype: `scripts/vidalco-maily/resolve-recipient-relations.util.ts`.

Deze laag accepteert uitsluitend expliciete `workspaceId`/`roleId`, ontvangerrelaties en geïnjecteerde readers.
Hij maakt geen ORM-systemrepository en gebruikt geen permission bypass:

- bedrijf via expliciete companyId → Company.name;
- klantadviseur via expliciete advisorId → Workspace Member firstName + lastName;
- projectnaam alleen met expliciete projectId die aan dezelfde pointOfContact/ontvanger is gekoppeld;
- geen “eerste”, “nieuwste” of willekeurige opportunity;
- onleesbare gerelateerde records geven een fout; ontbrekende relatie zonder ID geeft een lege waarde;
- objecten/arrays worden niet naar `[object Object]` of een comma-string geconverteerd.

**Nog niet in de native sendflow aangesloten.** Een productiegeschikte aansluiting moet het oorspronkelijke
sender-rolecontext ook door de worker laten gebruiken. De huidige native variable service ontvangt alleen
workspace/person, en de batchworker draait in een systeemcontext. Dat mag niet worden opgelost door nieuwe
relationele reads met `shouldBypassPermissionChecks` uit te voeren.

Projectcontext moet expliciet worden vastgelegd: bijvoorbeeld een geselecteerde opportunity per campagne
voor één contact, of een gevalideerde recipient→opportunity mapping. Campagnes met meerdere contacten/projecten
hebben geen eenduidige impliciete projectnaam. Zolang deze context ontbreekt, blijft projectnaam geblokkeerd.

## Fallbacks

De nieuwe scalarnormalisatie is unit-getest met ontbrekende waarden en fallback `klant`, en weigert objecten.
Dit is **geen bewijs van een werkende native Maily fallback in verzonden mail**. De bestaande export blokkeert
nog steeds Maily fallbacks, omdat de native batchrenderer alleen native variabelenamen begrijpt.

Een correcte vervolgstap is een versioned structured binding-contract in Maily-metadata, gedeeld door
single/test-rendering, known-variable-validatie en batchreplacement. Losse regex/stringvervanging in HTML
zonder gedeeld contract wordt niet toegevoegd. De invloed hiervan op rollback naar de originele renderer
moet tegelijk worden getest; de huidige HTML-nodecompatibiliteit mag niet stilzwijgend vervallen.

## Uitvoeringsmatrix

| Controle | Deze fase |
|---|---|
| Lokale runtime-preflight | Uitgevoerd; geblokkeerd: Docker ontbreekt |
| Relationele resolver/scalarfallback-unit-tests | 4 geslaagd |
| Statische Compose YAML/isolation-test | 1 geslaagd; geen Docker-runtimevalidatie |
| Maily contracttests | 6 geslaagd |
| Native persistence-tests | 4 geslaagd |
| Frontend lint | Geslaagd, 0 fouten/waarschuwingen op 9.383 bestanden |
| Frontend formatter | Geslaagd op 9.751 bestanden |
| Frontend volledige typecheck | Geslaagd |
| Production frontend build | Geslaagd; één build tegelijk, heaplimiet 6144 MiB |
| Nieuwe server-resolver lint / gerichte strict-typecheck | Geslaagd |
| Ingelogde volledige campagnepagina | NIET UITGEVOERD |
| Native Van/Aan/Onderwerp | NIET UITGEVOERD |
| Werkelijke native file/storage upload + refresh/reopen | NIET UITGEVOERD |
| Native Test → LOG met werkelijke HTML | NIET UITGEVOERD |
| Native Send → queue/worker/LOG/lifecycle | NIET UITGEVOERD |
| Recipients/queuedCount/sentAt/messageParticipants/duplicaten | NIET UITGEVOERD |
| Save barrier tijdens echte vertraagde of mislukte API-write | NIET UITGEVOERD |
| Legacy-campagne tegen lokale database | NIET UITGEVOERD |
| Rollback met kopie van testdatabase | NIET UITGEVOERD |

Mock-/componenttests uit de voorgaande fase tellen niet als vervanging van deze ontbrekende controles.

De nieuwe tests zijn te herhalen vanuit de repositoryroot:

```powershell
node --import tsx --test scripts/vidalco-maily/relations.test.ts scripts/vidalco-maily/staging-config.test.ts
$env:TSX_TSCONFIG_PATH='packages/twenty-server/tsconfig.json'
node --import tsx --test scripts/vidalco-maily/contract.test.ts
```

## Rollback-proef: nog uit te voeren

1. Maak uitsluitend lokale testcampagnes en wacht tot alle autosaves klaar zijn.
2. Stop de stagingworker voor een consistente testperiode; maak `pg_dump -Fc` in het eigen backupvolume
   en kopieer de eigen local-storage naar een aparte rollback-storagekopie.
3. Herstel de dump naar een **nieuw, leeg** PostgreSQL-volume in project `vidalco-maily-rollback`; gebruik
   eveneens een aparte Redis en storagekopie. Geen restore op de actieve stagingdatabase.
4. Start een geverifieerde originele v2.42.6-image/digest met LOG/LOGGER en hetzelfde interne-netwerkbeleid.
5. Open de Maily-campagne zonder de inhoud te bewerken; vergelijk bronhash, native rendering en log-output.
6. Test native send alleen naar de synthetische lijst. Bewaar states, aantallen en LOG-output als bewijs.
7. Bewerk source-metadata niet in de oude editor. Die kan onbekende bronmetadata verliezen.

Er is nog geen backup gemaakt, geen image getrokken en geen rollback gestart. De bestaande compiler-tests
bewijzen het huidige canonical HTML-contract; zij bewijzen niet deze database/image-rollbackproef.

## Dependency/security-review

Uitgevoerd tegen de echte workspace:
`corepack yarn workspace twenty-front npm audit --recursive --environment production --json`.
Een audit op de dependencyloze repositoryroot is hiervoor niet representatief.

| Categorie | Bevinding / consequentie |
|---|---|
| Maily runtime, transitief | Tiptap 2.27.3: GHSA-cp6q-959q-f8rh, moderate, prototype-attributen. Aanwezig in de browserbundel. De source-reader weigert prototype/eventkeys, maar dat is geen upstreamfix. Geen compatibele Tiptap-2-fix vastgesteld; niet blind naar Tiptap 3 upgraden. |
| Maily runtime, onderhoud | React Email 0.x transitives zijn deprecated. Yarn presenteert dit als moderate meldingen; deprecation is niet automatisch een afzonderlijke exploiteerbare CVE. |
| Dev-only tooling | Storybook 10.4.6: critical/high origin/code-injection (GHSA-f2ph-cmg5-wxc8, GHSA-px85-f4q5-jh77); Vitest-mocker en Vite/launch-editor Windows-meldingen. Niet als Storybook/devserver in de productieruntime aanbieden. |
| Overige upstream runtime | Onder andere Zod 4.1.11/4.4.3 (collection-memory DoS), react-doc-viewer en GraphiQL/markdown-it worden gemeld. Geen Maily-specifieke oorzaak; apart beoordelen vóór deployment. |
| Transitieve/mixed-context packages | Axios/follow-redirects via SDK, undici via jsdom/AI, sharp via SDK/Argos, brace-expansion/source-map-js. Workspace-recursie neemt ook ontwikkeldependencies van afhankelijke workspaces mee. Het label `production` alleen bewijst geen bereikbaarheid in de uiteindelijke image. |

Er zijn geen dependency-majorupgrades of audit-force-fixes uitgevoerd. De audit is niet schoon. De uiteindelijke
Linux-image en serverdependencies moeten nog worden gescand; exacte runtimebereikbaarheid van de overige
meldingen is hiermee niet volledig vastgesteld.

## Wat ontbreekt voor Portainer

Eerst een werkende lokale Linux-containerengine of expliciet geïsoleerde staginghost beschikbaar maken.
Daarna de volledige matrix uitvoeren, variabelen/fallbacks aan de native service koppelen met correcte
autorisatie, een geslaagde rollback-proef vastleggen en de image-audit beoordelen. Pas daarna is een
afzonderlijk geautoriseerde productie-uitrol verantwoord. Deze fase levert nog geen productie-go op.
