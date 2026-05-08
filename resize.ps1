Add-Type -AssemblyName System.Drawing
$originalFile = 'C:\Users\higen\.gemini\antigravity\brain\21040c93-ad9b-4cf8-83df-562a07807a94\media__1778206931003.png'
$img = [System.Drawing.Image]::FromFile($originalFile)

function CreateMaskableIcon($sourceImg, $targetSize, $outPath) {
    $bmp = New-Object System.Drawing.Bitmap($targetSize, $targetSize)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    $g.Clear([System.Drawing.Color]::Transparent)
    
    # 80% of target size
    $iconSize = [int]($targetSize * 0.8)
    $offset = [int](($targetSize - $iconSize) / 2)
    
    $g.DrawImage($sourceImg, $offset, $offset, $iconSize, $iconSize)
    $g.Dispose()
    $bmp.Save($outPath, [System.Drawing.Imaging.ImageFormat]::Png)
    $bmp.Dispose()
}

New-Item -ItemType Directory -Force -Path '.\icons' | Out-Null

CreateMaskableIcon $img 512 '.\icons\icon-512.png'
CreateMaskableIcon $img 192 '.\icons\icon-192.png'

$img.Dispose()
Write-Host 'Icons created successfully!'
