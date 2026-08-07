$root = Resolve-Path (Join-Path $PSScriptRoot '..')
$outDir = Join-Path $root 'store'
$zip = Join-Path $outDir 'linkedin-data-scraper.zip'

if (Test-Path $zip) { Remove-Item -Force $zip }

$items = @(
  'background.js',
  'manifest.json',
  'package.json',
  'tokens.css',
  'README.md',
  'content',
  'lib',
  'popup',
  'icons',
  'scripts'
) | ForEach-Object { Join-Path $root $_ }

Compress-Archive -Path $items -DestinationPath $zip -CompressionLevel Optimal

$expected = Get-ChildItem -Recurse -File $items | Measure-Object -Property Length -Sum
Write-Output "ZIP written: $zip"
Write-Output ("Files: {0}  Size: {1:N1} KB" -f $expected.Count, ($expected.Sum / 1KB))
