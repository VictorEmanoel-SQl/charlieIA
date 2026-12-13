# Script para exportar capybara.blend para .glb com compressão Draco
# Requer Blender instalado e no PATH

Write-Host "Exportando capybara.blend para capybara.glb..." -ForegroundColor Cyan

$blenderArgs = @(
    "-b", "public/capybara.blend"
    "-o", "public/capybara.glb"
    "-F", "GLB"
    "--export-draco-mesh-compression-enable", "1"
    "--export-draco-mesh-compression-level", "10"
    "--export-draco-position-quantization", "14"
    "--export-draco-normal-quantization", "10"
    "--export-draco-texcoord-quantization", "12"
    "--export-draco-generic-quantization", "12"
    "--export-draco-compress-object-ids", "1"
    "--export-apply-modifiers", "1"
    "--export-yup", "1"
)

try {
    & blender @blenderArgs
    Write-Host "`nExportação concluída! Verifique public/capybara.glb" -ForegroundColor Green
} catch {
    Write-Error "Erro ao exportar. Verifique se o Blender está instalado e no PATH."
    Write-Host "Tente rodar manualmente:" -ForegroundColor Yellow
    Write-Host "blender -b public/capybara.blend -o public/capybara.glb -F GLB --export-draco-mesh-compression-enable 1 --export-draco-mesh-compression-level 10 --export-draco-position-quantization 14 --export-draco-normal-quantization 10 --export-draco-texcoord-quantization 12 --export-draco-generic-quantization 12 --export-draco-compress-object-ids 1 --export-apply-modifiers 1 --export-yup 1"
}

Read-Host "Pressione Enter para sair"