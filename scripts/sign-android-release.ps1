param([Parameter(Mandatory)][string]$Apk)
$ErrorActionPreference = 'Stop'
$apkPath = (Resolve-Path -LiteralPath $Apk).Path
$root = Split-Path $PSScriptRoot -Parent
$config = (Get-Content -Raw -LiteralPath (Join-Path $root 'app.json') | ConvertFrom-Json).expo
$asset = "sirum-$($config.version).apk"
$key = (Get-Content -Raw -LiteralPath (Join-Path $root 'credentials.json') | ConvertFrom-Json).android.keystore
$buildTools = Join-Path $env:ANDROID_HOME 'build-tools/37.0.0'
$signer = Join-Path $buildTools 'apksigner.bat'
$fingerprint = '893c815a2c48cbce163841a998d536d691637849dc5674f68f6a2ca8e8e9fe77'

$badging = & (Join-Path $buildTools 'aapt2.exe') dump badging $apkPath
if ($LASTEXITCODE -or ($badging -contains 'application-debuggable') -or
    !($badging[0].Contains("name='$($config.android.package)'")) -or
    !($badging[0].Contains("versionCode='$($config.android.versionCode)'")) -or
    !($badging[0].Contains("versionName='$($config.version)'"))) {
  throw 'Build a release APK matching the package, version and versionCode in app.json.'
}
$abis = @((($badging | Select-String '^native-code:').Line -split "'") | Where-Object { $_ -match '^(arm64-v8a|armeabi-v7a|x86_64|x86)$' })
if ($abis.Count -eq 1) {
  $asset = "sirum-$($config.version)-$($abis[0]).apk"
} elseif ($abis.Count -ne 4) {
  throw 'Expected a single Android architecture or a complete universal build.'
}
# Check the packaged files as well as the manifest. A stale prebuild or cached
# release bundle can otherwise leave a correctly named APK with older content.
Add-Type -AssemblyName System.IO.Compression.FileSystem
$archive = [IO.Compression.ZipFile]::OpenRead($apkPath)
try {
  $reader = [IO.StreamReader]::new($archive.GetEntry('assets/app.config').Open())
  try { $embedded = $reader.ReadToEnd() | ConvertFrom-Json } finally { $reader.Dispose() }
  $notes = [IO.File]::ReadAllText((Join-Path $root "docs/changelog-v$($config.version).md"))
  if ($embedded.version -ne $config.version -or $embedded.android.versionCode -ne $config.android.versionCode -or
      ($embedded.extra.releaseNotes.Trim() -replace "\r\n", [char]10) -cne ($notes.Trim() -replace "\r\n", [char]10) -or
      !$archive.GetEntry('assets/index.android.bundle').Length) {
    throw 'The embedded version, release notes or JavaScript bundle failed verification.'
  }
  $libs = @($archive.Entries | Where-Object { $_.FullName -match '^lib/[^/]+/[^/]+\.so$' })
  foreach ($abi in $abis) {
    foreach ($required in @('libreactnative.so', 'libexpo-modules-core.so', 'libexpo-sqlite.so')) {
      if (!$archive.GetEntry("lib/$abi/$required").Length) { throw "Missing $required for $abi." }
    }
  }
  $compressed = @($libs | Where-Object { $_.CompressedLength -ne $_.Length })
  if ($abis.Count -eq 1 -and $compressed.Count) {
    throw 'A device-specific APK must store native libraries uncompressed.'
  }
  if ($abis.Count -gt 1 -and $compressed.Count -ne $libs.Count) {
    throw 'The universal APK must use compressed native libraries.'
  }
} finally { $archive.Dispose() }

$directory = Join-Path $root 'releases/android'
[IO.Directory]::CreateDirectory($directory) | Out-Null
$output = Join-Path $directory $asset
if (Test-Path -LiteralPath $output) { throw "A signed APK already exists at $output." }
$pending = Join-Path $directory ("." + [Guid]::NewGuid() + ".apk")
$keyPath = (Resolve-Path -LiteralPath (Join-Path $root $key.keystorePath)).Path
try {
  $env:SIRUM_SIGN_STORE_PASS = $key.keystorePassword
  $env:SIRUM_SIGN_KEY_PASS = $key.keyPassword
  & $signer sign --ks $keyPath --ks-key-alias $key.keyAlias --ks-pass env:SIRUM_SIGN_STORE_PASS --key-pass env:SIRUM_SIGN_KEY_PASS --v4-signing-enabled false --out $pending $apkPath
  if ($LASTEXITCODE) { throw 'APK signing failed.' }
  $cert = & $signer verify --verbose --print-certs $pending
  $fingerprints = @($cert | ForEach-Object {
    if ($_ -match 'certificate SHA-256 digest:\s*([0-9a-f]{64})\s*$') { $Matches[1] }
  } | Sort-Object -Unique)
  if ($LASTEXITCODE -or $fingerprints.Count -ne 1 -or $fingerprints[0] -ne $fingerprint) {
    throw 'APK verification failed or the release certificate does not match.'
  }
  & (Join-Path $buildTools 'zipalign.exe') -c -P 16 4 $pending
  if ($LASTEXITCODE) { throw 'APK alignment check failed.' }
  & node (Join-Path $PSScriptRoot 'check-package-size.mjs') $pending
  if ($LASTEXITCODE) { throw 'APK exceeds the size limit.' }
  [IO.File]::Move($pending, $output)
  Get-FileHash -LiteralPath $output -Algorithm SHA256 | Format-List Hash, Path
} finally {
  Remove-Item Env:SIRUM_SIGN_STORE_PASS, Env:SIRUM_SIGN_KEY_PASS -ErrorAction SilentlyContinue
  if (Test-Path -LiteralPath $pending) { Remove-Item -LiteralPath $pending }
}
