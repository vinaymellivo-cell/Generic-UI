$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
try {
  node .verify/release.cjs
  if ($LASTEXITCODE) { throw 'Bundle build failed' }
  New-Item -ItemType Directory -Force releases | Out-Null
  foreach ($pkg in 'universal-content-core','universal-content-ui') {
    npm.cmd pack "./$pkg" --pack-destination releases --ignore-scripts --silent --cache .verify/npm-cache
    if ($LASTEXITCODE) { throw 'Package build failed' }
  }
  Compress-Archive -Path universal-content-ui/dist/*,universal-content-core/dist/*,QUICKSTART.md,standalone.html -DestinationPath releases/universal-chat.zip -Force
} finally { Pop-Location }
