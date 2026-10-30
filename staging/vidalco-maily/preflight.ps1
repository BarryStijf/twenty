$ErrorActionPreference = 'Stop'

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
  throw 'Docker ontbreekt. Installeer/start Docker Desktop met Linux-containers, of gebruik een aparte staginghost.'
}
$context = docker context show
if ($LASTEXITCODE -ne 0) { throw 'Docker-context kan niet worden gelezen.' }
if ($env:DOCKER_HOST -or $env:DOCKER_CONTEXT) {
  throw 'Verwijder DOCKER_HOST/DOCKER_CONTEXT overrides; dit script accepteert alleen een expliciete lokale Docker-context.'
}
if ($context.Trim() -notin @('default', 'desktop-linux')) {
  throw "Niet-lokale/onbekende Docker-context: $context. Geen containers gestart."
}
$endpoint = docker context inspect $context --format '{{.Endpoints.docker.Host}}'
if ($LASTEXITCODE -ne 0 -or $endpoint -notmatch '^npipe://') {
  throw 'Dit Windows-preflight verwacht een lokale named-pipe Docker-engine, geen remote TCP/SSH-host.'
}
$osType = docker info --format '{{.OSType}}'
if ($LASTEXITCODE -ne 0 -or $osType.Trim() -ne 'linux') {
  throw 'Een draaiende Linux-containerengine is vereist.'
}
docker compose version
if ($LASTEXITCODE -ne 0) { throw 'Docker Compose ontbreekt.' }
docker compose -f "$PSScriptRoot\compose.yaml" config --quiet
if ($LASTEXITCODE -ne 0) { throw 'Compose-validatie mislukt.' }
'Preflight geslaagd. Nog geen containers gestart of gegevens gewijzigd.'
