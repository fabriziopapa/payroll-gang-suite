#!/usr/bin/env bash
# ============================================================
# PAYROLL GANG SUITE — verifica del client pubblicato (sola lettura)
#
# Uso:   bash pgs-verifica-client.sh https://pre.fabriziopapa.com
#
# Dopo un aggiornamento controlla, dall'esterno come un browser:
#   1. la cache di index.html: se il browser la tiene a lungo, chi ricarica
#      dopo un deploy riprende la versione vecchia (e i file a richiesta,
#      cancellati dalla build, non si trovano piu');
#   2. che tutti i file JavaScript/CSS citati (blocco principale e pagine
#      caricate a richiesta) rispondano 200 con il tipo giusto: un .js
#      servito come application/octet-stream viene rifiutato dal browser.
#
# Non scrive niente, non tocca il database, non serve root.
# ============================================================
set -u

BASE="${1:-}"
if [ -z "$BASE" ]; then
  echo "Uso: bash $0 https://indirizzo-di-pgs" >&2
  exit 2
fi
BASE="${BASE%/}"
CURL=(curl -sS --max-time 20 -A "pgs-verifica-client")
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
OK=0; ATT=0
ok()  { echo "  OK         $*"; OK=$((OK+1)); }
att() { echo "  ATTENZIONE $*"; ATT=$((ATT+1)); }

echo "== PGS: verifica del client su $BASE"
echo

# ── 1. index.html ──────────────────────────────────────────────
echo "-- 1. index.html e cache"
if ! STATO=$("${CURL[@]}" -D "$TMP/h-tutti" -o "$TMP/index.html" -w '%{http_code}' "$BASE/"); then
  echo "  ERRORE     $BASE/ non risponde" >&2
  exit 1
fi
# solo le intestazioni dell'ultima risposta (un proxy di mezzo aggiunge la sua, «200 Connection Established»)
awk '/^HTTP\//{b=""} {b=b $0 "\n"} END{printf "%s", b}' "$TMP/h-tutti" > "$TMP/h"
CC=$(grep -i '^cache-control:' "$TMP/h" | tail -1 | cut -d: -f2- | tr -d '\r' | sed 's/^ *//')
ET=$(grep -i '^etag:' "$TMP/h" | tail -1 | cut -d: -f2- | tr -d '\r' | sed 's/^ *//')
LM=$(grep -i '^last-modified:' "$TMP/h" | tail -1 | cut -d: -f2- | tr -d '\r' | sed 's/^ *//')
echo "  stato HTTP:     ${STATO:-?}"
echo "  Cache-Control:  ${CC:-(assente)}"
echo "  ETag:           ${ET:-(assente)}"
echo "  Last-Modified:  ${LM:-(assente)}"
if [ "$STATO" != "200" ]; then
  att "index.html risponde $STATO invece di 200: la pagina ricevuta non e' PGS (es. 403 dal filtro d'accesso davanti al sito)."
  echo "             Lanciare lo script dal server stesso o da una rete ammessa."
  echo
  echo "== Riepilogo: $OK OK, $ATT da guardare"
  exit 1
fi
ok "index.html risponde 200"
MAXAGE=$(echo "$CC" | grep -oiE 'max-age=[0-9]+' | head -1 | cut -d= -f2)
if echo "$CC" | grep -qiE 'no-cache|no-store'; then
  ok "index.html si riconvalida a ogni apertura (${CC})"
elif [ -n "$MAXAGE" ] && [ "$MAXAGE" -le 300 ]; then
  ok "index.html in cache al massimo ${MAXAGE} s"
elif [ -n "$MAXAGE" ]; then
  att "index.html in cache per ${MAXAGE} s: dopo un aggiornamento chi ricarica puo' riprendere la versione vecchia (consigliato: Cache-Control: no-cache su index.html)"
else
  att "nessun Cache-Control su index.html: il browser decide da solo quanto tenerla (consigliato: Cache-Control: no-cache su index.html)"
fi
echo

# ── 2. file JavaScript e CSS ───────────────────────────────────
echo "-- 2. file JavaScript e CSS"
# file citati da index.html
grep -oE '/assets/[A-Za-z0-9_.-]+\.(js|css)' "$TMP/index.html" | sed 's|^/||' | sort -u > "$TMP/da-fare"
: > "$TMP/fatti"
N=0
while [ -s "$TMP/da-fare" ] && [ "$N" -lt 200 ]; do
  F=$(head -1 "$TMP/da-fare"); sed -i '1d' "$TMP/da-fare"
  grep -qxF "$F" "$TMP/fatti" && continue
  echo "$F" >> "$TMP/fatti"; N=$((N+1))
  CODICE_TIPO=$("${CURL[@]}" -o "$TMP/file" -w '%{http_code} %{content_type}' "$BASE/$F" 2>/dev/null || echo "000 -")
  CODICE=${CODICE_TIPO%% *}; TIPO=${CODICE_TIPO#* }
  case "$F" in
    *.js)  ATTESO='javascript' ;;
    *.css) ATTESO='text/css' ;;
  esac
  if [ "$CODICE" = "200" ] && echo "$TIPO" | grep -qi "$ATTESO"; then
    ok "$F"
  else
    att "$F → $CODICE ${TIPO}"
  fi
  # pezzi citati da questo file (pagine a richiesta e loro dipendenze)
  if [ "$CODICE" = "200" ] && [ "${F##*.}" = "js" ]; then
    grep -oE '"/?(assets/|\./)[A-Za-z0-9_.-]+\.(js|css)"' "$TMP/file" | tr -d '"' \
      | sed -e 's|^/||' -e 's|^\./|assets/|' | sort -u >> "$TMP/da-fare"
  fi
done
echo "  file controllati: $N"
[ "$N" -gt 0 ] || att "nessun file /assets/ citato in index.html: la pagina ricevuta non sembra PGS"
echo

echo "== Riepilogo: $OK OK, $ATT da guardare"
[ "$ATT" -eq 0 ]
