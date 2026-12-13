@echo off
REM Script para exportar capybara.blend para .glb com compressão Draco
REM Requer Blender instalado e no PATH

echo Exportando capybara.blend para capybara.glb...

blender -b public\capybara.blend -o public\capybara.glb -F GLB ^
  --export-draco-mesh-compression-enable 1 ^
  --export-draco-mesh-compression-level 10 ^
  --export-draco-position-quantization 14 ^
  --export-draco-normal-quantization 10 ^
  --export-draco-texcoord-quantization 12 ^
  --export-draco-generic-quantization 12 ^
  --export-draco-compress-object-ids 1 ^
  --export-apply-modifiers 1 ^
  --export-yup 1

echo.
echo Exportação concluída! Verifique public/capybara.glb
pause