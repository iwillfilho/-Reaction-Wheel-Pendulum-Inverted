#!/usr/bin/env bash
# Traz o projeto do repositório (a pasta acima de site/) para o site:
#   - uma STL por peça da montagem, separadas por grupo de movimento (3D);
#   - STLs de impressão, vistas do CAD e documentos (relatório, guia de montagem);
#   - public/dados/projeto.json com parâmetros, ganhos e simulações (dados_rwp.py).
# Rode de novo sempre que o repositório mudar:   npm run dados
set -euo pipefail
cd -P "$(dirname "$0")"   # -P: caminho real, mesmo chamando por um atalho
RWP=../..
OPENSCAD="${OPENSCAD:-$(command -v openscad || echo "$HOME/Applications/OpenSCAD.AppImage")}"
PY="${PY:-$RWP/.venv/bin/python}"
OUT=../public/cad/montagem
mkdir -p "$OUT" ../public/cad/stl ../public/cad/vistas ../public/docs ../public/dados

PARTES=(base bandeja almofadas barra protecao braco suporte_sensores motor sensores mpu6050 rolamentos
  roda flange parafusos_m8 marca)

exporta() {
  local p="$1"
  "$OPENSCAD" --backend=manifold --export-format=binstl -D "parte=\"$p\"" \
    -o "$OUT/$p.stl" rwp_partes.scad >/dev/null 2>"$OUT/$p.log" \
    && echo "ok   $p" || { echo "ERRO $p (veja $OUT/$p.log)"; return 1; }
}
export -f exporta; export OPENSCAD OUT
printf '%s\n' "${PARTES[@]}" | xargs -P "$(nproc)" -I{} bash -c 'exporta {}'
rm -f "$OUT"/*.log

# medidas da montagem (eco do OpenSCAD)
MED=$(mktemp)
# a parte "medidas" não desenha nada (só o eco), então o OpenSCAD sai com erro: é esperado
{ "$OPENSCAD" --backend=manifold -D 'parte="medidas"' -o "$MED.stl" rwp_partes.scad 2>&1 || true; } \
  | sed -n 's/^ECHO: "MEDIDAS \(.*\)"$/\1/p' | sed 's/\\"/"/g' > "$MED"
rm -f "$MED.stl"

cp "$RWP"/cad/stl/*.stl ../public/cad/stl/
cp "$RWP"/cad/previews/*.png "$RWP"/cad/previews/*.gif ../public/cad/vistas/
cp "$RWP"/relatorio/relatorio.pdf ../public/docs/relatorio.pdf
[ -f "$RWP"/plano/montagem_fisica.pdf ] && cp "$RWP"/plano/montagem_fisica.pdf ../public/docs/montagem_fisica.pdf || true
cp "$RWP"/sim/out/*.png ../public/dados/ 2>/dev/null || true

"$PY" dados_rwp.py "$MED"
rm -f "$MED"
