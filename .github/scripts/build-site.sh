#!/usr/bin/env bash
# Сайтты жинайды: main түбірде, әр ашық PR-дың файлдары pr/<нөмір>/ ішінде.
# stdin: әр жолда "<PR нөмірі> <commit sha>". PR коды іске қосылмайды, тек файлдары көшіріледі.
# Қолдану: build-site.sh <шығатын папка> < prs.txt
set -euo pipefail
out=${1:?шығатын папка керек}
rm -rf "$out" && mkdir -p "$out"
git archive HEAD | tar -x -C "$out"
while read -r n sha; do
  [[ "$n" =~ ^[0-9]+$ && "$sha" =~ ^[0-9a-f]{40}$ ]] || continue
  dir="$out/pr/$n"
  mkdir -p "$dir"
  git archive "$sha" | tar -x -C "$dir"
  # Алдын ала көру әрқашан демо режимде: нақты базаға қосылмайды.
  [ -d "$dir/js" ] && printf "window.PBL_CONFIG = { supabaseUrl: '', supabaseKey: '', loginDomain: 'pbl.local' };\n" > "$dir/js/config.js"
done
