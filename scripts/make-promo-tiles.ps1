Add-Type -AssemblyName System.Drawing

$out = Join-Path $PSScriptRoot '..\store'
New-Item -ItemType Directory -Force -Path $out | Out-Null

function New-Tile {
  param([int]$W, [int]$H, [string]$Name)

  $bmp = New-Object System.Drawing.Bitmap($W, $H)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.Clear([System.Drawing.Color]::FromArgb(255, 248, 250, 253))

  $accent = [System.Drawing.Color]::FromArgb(255, 10, 102, 194)

  $pad = [int]($W * 0.06)
  $logoSize = [int]($H * 0.30)

  $r = [Math]::Max(4, [int]($logoSize * 0.22))
  $d = 2 * $r
  $path = New-Object System.Drawing.Drawing2D.GraphicsPath
  $path.AddArc(0, 0, $d, $d, 180, 90)
  $path.AddArc($logoSize - $d, 0, $d, $d, 270, 90)
  $path.AddArc($logoSize - $d, $logoSize - $d, $d, $d, 0, 90)
  $path.AddArc(0, $logoSize - $d, $d, $d, 90, 90)
  $path.CloseFigure()

  $brush = New-Object System.Drawing.SolidBrush($accent)
  $g.FillPath($brush, $path)

  $font = New-Object System.Drawing.Font('Segoe UI', [Math]::Max(8, $logoSize * 0.42), [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
  $text = 'in'
  $sz = $g.MeasureString($text, $font)
  $g.DrawString($text, $font, [System.Drawing.Brushes]::White, ($logoSize - $sz.Width) / 2, ($logoSize - $sz.Height) / 2)

  $x = $pad
  $y = $pad

  $fontName = New-Object System.Drawing.Font('Segoe UI', [Math]::Max(10, [int]($H * 0.085)), [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
  $fontTag = New-Object System.Drawing.Font('Segoe UI', [Math]::Max(8, [int]($H * 0.042)), [System.Drawing.FontStyle]::Regular, [System.Drawing.GraphicsUnit]::Pixel)

  $g.DrawString('LinkedIn Data Scraper', $fontName, [System.Drawing.Brushes]::Black, $x, $y + $logoSize + [int]($H * 0.04))
  $g.DrawString('Scrape people, jobs, companies, connections, invitations, post likers and commenters. Export to CSV, XLSX or clipboard.', $fontTag, [System.Drawing.Brushes]::Gray, $x, $y + $logoSize + [int]($H * 0.04) + [int]($H * 0.10))

  $bmp.Save((Join-Path $out $Name), [System.Drawing.Imaging.ImageFormat]::Png)
}

New-Tile 440 280 'promo-small-440x280.png'
New-Tile 920 680 'promo-large-920x680.png'
New-Tile 1400 560 'promo-marquee-1400x560.png'
