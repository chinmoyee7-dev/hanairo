# Derive transparent, tightly cropped website sprites from the user's day design.
Add-Type -AssemblyName System.Drawing
$root=Split-Path -Parent $PSScriptRoot
$src=[Drawing.Bitmap]::new((Join-Path $root 'public\assets\world\day-reference.png'))
$out=Join-Path $root 'public\assets\world\sprites'
New-Item -ItemType Directory -Force $out | Out-Null
function Export-Sprite($name,$x,$y,$w,$h) {
  $bmp=[Drawing.Bitmap]::new($w,$h,[Drawing.Imaging.PixelFormat]::Format32bppArgb)
  for($j=0;$j -lt $h;$j++){for($i=0;$i -lt $w;$i++){
    $p=$src.GetPixel($x+$i,$y+$j)
    if([Math]::Abs($p.R-224) -lt 20 -and [Math]::Abs($p.G-248) -lt 20 -and [Math]::Abs($p.B-252) -lt 20 -and $p.B -ge ($p.G-5) -and ($p.G-$p.R) -gt 8){$bmp.SetPixel($i,$j,[Drawing.Color]::Transparent)}else{$bmp.SetPixel($i,$j,$p)}
  }}
  $bmp.Save((Join-Path $out "$name.png"),[Drawing.Imaging.ImageFormat]::Png);$bmp.Dispose()
}
Export-Sprite 'mascot' 741 748 222 369
Export-Sprite 'yellow' 1149 545 55 78
Export-Sprite 'red' 60 422 61 79
Export-Sprite 'purple' 526 475 51 81
Export-Sprite 'lavender' 436 228 38 80
Export-Sprite 'daisy' 1488 355 54 78
Export-Sprite 'red-alt' 947 130 51 76
Export-Sprite 'garden' 1540 875 188 155
$src.Dispose()
# Additional transparent sprites from source artwork, sampled to preserve pixel edges.
function Export-Sampled($source,$name,$x,$y,$w,$h,$step,$mode){
  $input=[Drawing.Bitmap]::new((Join-Path $root $source));$ow=[int][Math]::Floor($w/$step);$oh=[int][Math]::Floor($h/$step);$output=[Drawing.Bitmap]::new($ow,$oh,[Drawing.Imaging.PixelFormat]::Format32bppArgb)
  for($j=0;$j -lt $oh;$j++){for($i=0;$i -lt $ow;$i++){
    $p=$input.GetPixel($x+$i*$step,$y+$j*$step)
    $clear=if($mode -eq 'white'){$p.R -gt 240 -and $p.G -gt 240 -and $p.B -gt 240 -and [Math]::Abs($p.B-$p.R) -lt 15}else{$p.G -gt ($p.R+7) -and $p.G -gt ($p.B+5)}
    if($clear){$output.SetPixel($i,$j,[Drawing.Color]::Transparent)}else{$output.SetPixel($i,$j,$p)}
  }}
  $output.Save((Join-Path $out "$name.png"),[Drawing.Imaging.ImageFormat]::Png);$input.Dispose();$output.Dispose()
}
Export-Sampled 'public\assets\world\cloud-source.jpg' 'cloud' 98 65 516 246 2 'white'
Export-Sampled 'public\assets\world\star-source.png' 'star' 340 330 1400 1400 8 'green'

