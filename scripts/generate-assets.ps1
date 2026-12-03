# Generates the static PNG assets used by index.html:
#   public/og-image.png       1200 x 630 social preview
#   public/apple-touch-icon.png 180 x 180
# Run from the project root with: powershell -ExecutionPolicy Bypass -File scripts/generate-assets.ps1
Add-Type -AssemblyName System.Drawing

$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$publicDir = Join-Path $root 'public'
if (-not (Test-Path $publicDir)) { New-Item -ItemType Directory -Path $publicDir | Out-Null }

function New-RoundedPath([single]$x, [single]$y, [single]$w, [single]$h, [single]$r) {
  $path = New-Object System.Drawing.Drawing2D.GraphicsPath
  $d = $r * 2
  $path.AddArc($x, $y, $d, $d, 180, 90)
  $path.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
  $path.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90)
  $path.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
  $path.CloseFigure()
  return $path
}

function New-Font([string]$name, [single]$size, [string]$style = 'Regular') {
  try {
    return New-Object System.Drawing.Font($name, $size, [System.Drawing.FontStyle]::$style, [System.Drawing.GraphicsUnit]::Pixel)
  } catch {
    return New-Object System.Drawing.Font('Segoe UI', $size, [System.Drawing.FontStyle]::$style, [System.Drawing.GraphicsUnit]::Pixel)
  }
}

function Draw-CompassMark($g, [single]$x, [single]$y, [single]$size) {
  $rect = New-Object System.Drawing.RectangleF($x, $y, $size, $size)
  $brush = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
    $rect,
    [System.Drawing.Color]::FromArgb(99, 102, 241),
    [System.Drawing.Color]::FromArgb(124, 58, 237),
    45
  )
  $path = New-RoundedPath $x $y $size $size ($size * 0.26)
  $g.FillPath($brush, $path)

  $cx = $x + $size / 2
  $cy = $y + $size / 2
  $ring = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(150, 255, 255, 255), [single]($size * 0.045))
  $g.DrawEllipse($ring, $cx - $size * 0.27, $cy - $size * 0.27, $size * 0.54, $size * 0.54)

  $needle = New-Object System.Drawing.Drawing2D.GraphicsPath
  $needle.AddPolygon(@(
    (New-Object System.Drawing.PointF(($cx + $size * 0.12), ($cy - $size * 0.15))),
    (New-Object System.Drawing.PointF(($cx + $size * 0.055), ($cy + $size * 0.05))),
    (New-Object System.Drawing.PointF(($cx - $size * 0.12), ($cy + $size * 0.15))),
    (New-Object System.Drawing.PointF(($cx - $size * 0.055), ($cy - $size * 0.05)))
  ))
  $white = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::White)
  $g.FillPath($white, $needle)
  $g.FillEllipse((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(79, 70, 229))), $cx - $size * 0.035, $cy - $size * 0.035, $size * 0.07, $size * 0.07)

  $ring.Dispose(); $brush.Dispose(); $white.Dispose(); $path.Dispose(); $needle.Dispose()
}

# ---------------------------------------------------------------- OG image
$bmp = New-Object System.Drawing.Bitmap 1200, 630
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::ClearTypeGridFit
$g.Clear([System.Drawing.Color]::FromArgb(247, 247, 251))

# Soft indigo glow in the upper right, like the site's hero background.
$glowPath = New-Object System.Drawing.Drawing2D.GraphicsPath
$glowPath.AddEllipse(640, -260, 820, 820)
$glow = New-Object System.Drawing.Drawing2D.PathGradientBrush($glowPath)
$glow.CenterColor = [System.Drawing.Color]::FromArgb(52, 79, 70, 229)
$glow.SurroundColors = @([System.Drawing.Color]::FromArgb(0, 79, 70, 229))
$g.FillPath($glow, $glowPath)

$violetPath = New-Object System.Drawing.Drawing2D.GraphicsPath
$violetPath.AddEllipse(-220, 380, 560, 560)
$violet = New-Object System.Drawing.Drawing2D.PathGradientBrush($violetPath)
$violet.CenterColor = [System.Drawing.Color]::FromArgb(34, 124, 58, 237)
$violet.SurroundColors = @([System.Drawing.Color]::FromArgb(0, 124, 58, 237))
$g.FillPath($violet, $violetPath)

# Brand row
Draw-CompassMark $g 80 64 58
$brandFont = New-Font 'Segoe UI Semibold' 30 'Regular'
$brandBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(20, 22, 60))
$g.DrawString('LearnScout', $brandFont, $brandBrush, [single]154, [single]76)

$pillPath = New-RoundedPath 76 150 176 36 18
$pillBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(238, 238, 255))
$g.FillPath($pillBrush, $pillPath)
$pillFont = New-Font 'Segoe UI Semibold' 15 'Regular'
$pillBrushText = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(67, 56, 202))
$g.DrawString('RESEARCH, NOT GUESSING', $pillFont, $pillBrushText, [single]96, [single]161)

# Headline
$headFont = New-Font 'Segoe UI Bold' 63 'Regular'
$navy = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(18, 20, 50))
$indigo = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(79, 70, 229))
$g.DrawString('Learn Anything.', $headFont, $navy, [single]76, [single]212)
$g.DrawString('Find the Right Path.', $headFont, $indigo, [single]76, [single]288)

# Subheadline
$subFont = New-Font 'Segoe UI' 23 'Regular'
$muted = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(78, 82, 110))
$g.DrawString('Real resources, evaluated against your goal, level and budget.', $subFont, $muted, [single]80, [single]386)
$g.DrawString('Transparent match scores and a roadmap from beginner to advanced.', $subFont, $muted, [single]80, [single]420)

# Feature pills
$featureFont = New-Font 'Segoe UI Semibold' 15 'Regular'
$featureText = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(42, 46, 78))
$featureX = 80
foreach ($label in @('Real search results', 'Six-criterion scoring', 'Honest link checks')) {
  $width = [System.Drawing.GraphicsUnit]::Pixel
  $measured = $g.MeasureString($label, $featureFont)
  $w = [single]($measured.Width + 34)
  $p = New-RoundedPath $featureX 488 $w 42 21
  $g.FillPath((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 255, 255))), $p)
  $g.DrawPath((New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(226, 226, 240), 1)), $p)
  $g.DrawString($label, $featureFont, $featureText, [single]($featureX + 17), [single]500)
  $featureX += $w + 12
}

# Small footer line
$footFont = New-Font 'Segoe UI' 15 'Regular'
$footBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(125, 130, 156))
$g.DrawString('No account required  |  Keys stay server-side  |  Every link comes from a real search result', $footFont, $footBrush, [single]80, [single]574)

# Score card
$cardShadow = New-RoundedPath 842 150 300 356 30
$shadowBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(18, 30, 30, 70))
$g.FillPath($shadowBrush, $cardShadow)
$card = New-RoundedPath 830 138 300 356 30
$g.FillPath((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::White)), $card)
$g.DrawPath((New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(231, 231, 243), 1)), $card)

$labelFont = New-Font 'Segoe UI Semibold' 14 'Regular'
$g.DrawString('LEARNSCOUT MATCH SCORE', $labelFont, $footBrush, [single]862, [single]174)

$scoreFont = New-Font 'Segoe UI Bold' 76 'Regular'
$g.DrawString('9.1', $scoreFont, $navy, [single]858, [single]204)
$ofFont = New-Font 'Segoe UI Semibold' 24 'Regular'
$g.DrawString('/ 10', $ofFont, $footBrush, [single]1006, [single]258)

$fitFont = New-Font 'Segoe UI Semibold' 19 'Regular'
$g.DrawString('Excellent fit', $fitFont, $indigo, [single]862, [single]304)

$barLabels = @(
  @('Goal & level', 0.90),
  @('Credibility', 0.82),
  @('Coverage', 0.76),
  @('Freshness', 0.88)
)
$barLabelFont = New-Font 'Segoe UI' 14 'Regular'
$barY = 350
foreach ($bar in $barLabels) {
  $g.DrawString($bar[0], $barLabelFont, $muted, [single]862, [single]$barY)
  $track = New-RoundedPath 862 ($barY + 22) 236 9 4.5
  $g.FillPath((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(236, 236, 246))), $track)
  $fill = New-RoundedPath 862 ($barY + 22) ([single](236 * $bar[1])) 9 4.5
  $g.FillPath((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(79, 70, 229))), $fill)
  $barY += 42
}

$g.Dispose()
$bmp.Save((Join-Path $publicDir 'og-image.png'), [System.Drawing.Imaging.ImageFormat]::Png)
$bmp.Dispose()
Write-Host 'Created public/og-image.png'

# ---------------------------------------------------------------- Apple touch icon
$icon = New-Object System.Drawing.Bitmap 180, 180
$ig = [System.Drawing.Graphics]::FromImage($icon)
$ig.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$ig.Clear([System.Drawing.Color]::Transparent)
Draw-CompassMark $ig 0 0 180
$ig.Dispose()
$icon.Save((Join-Path $publicDir 'apple-touch-icon.png'), [System.Drawing.Imaging.ImageFormat]::Png)
$icon.Dispose()
Write-Host 'Created public/apple-touch-icon.png'
