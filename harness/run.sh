#!/usr/bin/env bash
# =============================================================================
#  🧪 Philosopher Quotes – Mock-Harness
#  Testet install/philosopher-quotes.sh end-to-end gegen gemockte PVE-Befehle
#  (pct, pvesh, pveam, pvesm, qm, curl) in einem User-Namespace (EUID 0).
#  Das echte Script läuft unverändert; alle Host-Aufrufe gehen an Mocks.
#  Aufruf: bash harness/run.sh
#  Exit 0 = alle Cases grün.
# =============================================================================
set -u

HERE=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
ROOT=$(dirname "$HERE")
SCRIPT="$ROOT/install/philosopher-quotes.sh"
FIXTURES="$HERE/fixtures"
[[ -f "$SCRIPT" ]] || { echo "✘ Installer nicht gefunden: $SCRIPT"; exit 1; }
command -v unshare >/dev/null 2>&1 || { echo "✘ unshare fehlt (util-linux)"; exit 1; }

MK=$(mktemp -d /tmp/pq-harness.XXXXXX)
KEEP="${HARNESS_KEEP:-0}"
cleanup() {
  if [[ "$KEEP" == "1" ]]; then
    echo "(Behalten: $MK)"
  else
    rm -rf "$MK"
  fi
}
trap cleanup EXIT

STATE="$MK/state"
MOCKBIN="$MK/bin"
CASES="$MK/cases"
mkdir -p "$STATE" "$MOCKBIN" "$CASES"

PASSED=0
FAILED=0
CUR_NAME=""
CUR_DIR=""
CASE_ENV=()

pass() { PASSED=$((PASSED + 1)); echo "  ✔ $CUR_NAME – $1"; }
fail() { FAILED=$((FAILED + 1)); echo "  ✘ $CUR_NAME – $1"; [[ -n "${2:-}" ]] && echo "      ↳ $2"; }

assert_exit() {
  local want="$1" got="$2"
  if [[ "$got" == "$want" ]]; then pass "exit=$got"; else fail "exit=$got (erwartet $want)"; fi
}
assert_out() {
  if grep -qF -- "$1" "$CUR_DIR/out.log" 2>/dev/null; then pass "Ausgabe enthält: $1"; else fail "Ausgabe enthält NICHT: $1"; fi
}
assert_no_out() {
  if grep -qF -- "$1" "$CUR_DIR/out.log" 2>/dev/null; then fail "Ausgabe enthält (sollte nicht): $1"; else pass "Ausgabe enthält nicht: $1"; fi
}
assert_call() {
  if grep -qF -- "$1" "$STATE/calls.log" 2>/dev/null; then pass "Host-Call: $1"; else fail "Host-Call fehlt: $1"; fi
}
assert_no_call() {
  if grep -qF -- "$1" "$STATE/calls.log" 2>/dev/null; then fail "Host-Call (sollte nicht): $1"; else pass "kein Host-Call: $1"; fi
}
assert_inner() {
  if grep -qF -- "$1" "$STATE/inner_scripts.log" 2>/dev/null; then pass "CT-Script enthält: $1"; else fail "CT-Script enthält NICHT: $1"; fi
}
assert_no_inner() {
  if grep -qF -- "$1" "$STATE/inner_scripts.log" 2>/dev/null; then fail "CT-Script enthält (sollte nicht): $1"; else pass "CT-Script enthält nicht: $1"; fi
}
assert_file() {
  if grep -qF -- "$2" "$1" 2>/dev/null; then pass "$(basename "$1") enthält: $2"; else fail "$(basename "$1") enthält NICHT: $2"; fi
}
assert_no_file() {
  if grep -qF -- "$2" "$1" 2>/dev/null; then fail "$(basename "$1") enthält (sollte nicht): $2"; else pass "$(basename "$1") enthält nicht: $2"; fi
}

reset_state() {
  rm -rf "$STATE"
  mkdir -p "$STATE"
  : > "$STATE/calls.log"
  : > "$STATE/inner_scripts.log"
  echo "125" > "$STATE/nextid"
  echo "f13907a91c42d47b3fe21b73d2c902dcc525adfe" > "$STATE/fake_commit"
  cp "$FIXTURES/pvesm-proxsmarthome.txt" "$STATE/pvesm.txt"
  printf 'system          debian-12-standard_12.12-1_amd64.tar.zst\n' > "$STATE/pveam_available.txt"
  printf 'local:vztmpl/debian-12-standard_12.12-1_amd64.tar.zst        118.00MB\n' > "$STATE/pveam_list.txt"
  CASE_ENV=()
  CASE_STDIN=""
}

begin_case() {
  CUR_NAME="$1"
  echo
  echo "▶ $CUR_NAME"
}

run_installer() {
  CUR_DIR=$(mktemp -d "$CASES/case.XXXXXX")
  (
    cd "$CUR_DIR" || exit 99
    env -i \
      PATH="$MOCKBIN:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin" \
      HOME="$CUR_DIR" \
      LC_ALL=C \
      HARNESS_STATE="$STATE" \
      ${CASE_ENV[@]+"${CASE_ENV[@]}"} \
      /usr/bin/unshare -r /usr/bin/bash "$SCRIPT" "$@"
  ) < "${CASE_STDIN:-/dev/null}" > "$CUR_DIR/out.log" 2>&1
}

# ── Mock-Binaries ───────────────────────────────────────────────────────────
cat > "$MOCKBIN/pct" <<'MOCK'
#!/usr/bin/env bash
set -u
STATE="${HARNESS_STATE:?}"
printf 'pct %s\n' "$*" >> "$STATE/calls.log"
cmd="${1:-}"
shift || true
case "$cmd" in
  status)
    id="${1:-}"
    [[ -f "$STATE/ct_${id}.status" ]] || { echo "Configuration file 'nodes/pve/lxc/${id}.conf' does not exist" >&2; exit 255; }
    echo "status: $(cat "$STATE/ct_${id}.status")"
    ;;
  create)
    if [[ -f "$STATE/create_fail" ]]; then echo "mock: pct create fehlgeschlagen" >&2; exit 255; fi
    id="${1:-}"
    shift || true
    printf '%s\n' "$*" > "$STATE/ct_${id}.create"
    echo "running" > "$STATE/ct_${id}.status"
    echo "mock: CT ${id} erstellt"
    ;;
  start)
    id="${1:-}"
    [[ -f "$STATE/ct_${id}.status" ]] || { echo "mock: CT ${id} unbekannt" >&2; exit 255; }
    echo "running" > "$STATE/ct_${id}.status"
    ;;
  stop)
    id="${1:-}"
    [[ -f "$STATE/ct_${id}.status" ]] || exit 255
    echo "stopped" > "$STATE/ct_${id}.status"
    ;;
  destroy)
    id="${1:-}"
    rm -f "$STATE/ct_${id}.status" "$STATE/ct_${id}.create"
    ;;
  reboot)
    id="${1:-}"
    if [[ -f "$STATE/reboot_fail" ]]; then echo "mock: reboot fehlgeschlagen" >&2; exit 1; fi
    echo "running" > "$STATE/ct_${id}.status"
    ;;
  config)
    id="${1:-}"
    [[ -f "$STATE/ct_${id}.status" ]] || exit 255
    echo "hostname: philosopher-quotes"
    echo "unprivileged: 1"
    echo "features: nesting=1,keyctl=1"
    echo "onboot: 1"
    echo "rootfs: local:${id}/vm-${id}-disk-0.raw,size=8G"
    echo "net0: name=eth0,bridge=vmbr0,ip=dhcp"
    ;;
  exec)
    id="${1:-}"
    shift || true
    [[ "${1:-}" == "--" ]] && shift
    if [[ -f "$STATE/exec_fail" ]]; then echo "mock: pct exec fehlgeschlagen" >&2; exit 255; fi
    if [[ "${1:-}" == "bash" && "${2:-}" == "-c" ]]; then
      script="${3:-}"
      printf '\n=== pct exec %s bash -c ===\n%s\n=== end ===\n' "$id" "$script" >> "$STATE/inner_scripts.log"
      if [[ -f "$STATE/inner_fail" ]]; then echo "mock: CT-Script fehlgeschlagen" >&2; exit 1; fi
      exit 0
    fi
    case "${1:-}" in
      ip)
        if [[ -f "$STATE/no_ip" ]]; then exit 1; fi
        echo "2: eth0    inet 10.120.5.42/24 brd 10.120.5.255 scope global eth0"
        ;;
      cat)
        cat "$STATE/fake_commit"
        ;;
      journalctl)
        echo "mock-journalctl: keine Fehler"
        ;;
      systemctl)
        shift
        sub="${1:-}"
        shift || true
        case "$sub" in
          is-active)
            if [[ -f "$STATE/service_down" ]]; then echo "inactive" >&2; exit 3; fi
            echo "active"
            ;;
          restart)
            if [[ -f "$STATE/restart_fail" ]]; then echo "mock: restart fehlgeschlagen" >&2; exit 1; fi
            ;;
          status)
            if [[ -f "$STATE/service_down" ]]; then
              echo "● philosopher-quotes.service"
              echo "   Active: inactive (dead)"
            else
              echo "● philosopher-quotes.service"
              echo "   Active: active (running)"
            fi
            ;;
        esac
        ;;
      install|chown|chmod|systemd-analyze)
        ;;
    esac
    ;;
  *)
    ;;
esac
exit 0
MOCK

cat > "$MOCKBIN/pvesh" <<'MOCK'
#!/usr/bin/env bash
set -u
STATE="${HARNESS_STATE:?}"
printf 'pvesh %s\n' "$*" >> "$STATE/calls.log"
case "$*" in
  *"/cluster/nextid"*)
    printf '"%s"\n' "$(cat "$STATE/nextid")"
    ;;
esac
exit 0
MOCK

cat > "$MOCKBIN/pveam" <<'MOCK'
#!/usr/bin/env bash
set -u
STATE="${HARNESS_STATE:?}"
printf 'pveam %s\n' "$*" >> "$STATE/calls.log"
case "${1:-}" in
  available)
    [[ -f "$STATE/no_template_available" ]] && exit 0
    cat "$STATE/pveam_available.txt"
    ;;
  download)
    if [[ -f "$STATE/template_download_fail" ]]; then echo "mock: download fehlgeschlagen" >&2; exit 1; fi
    touch "$STATE/template_downloaded"
    ;;
  list)
    if [[ -f "$STATE/template_downloaded" && ! -f "$STATE/template_missing" ]]; then
      cat "$STATE/pveam_list.txt"
    fi
    ;;
esac
exit 0
MOCK

cat > "$MOCKBIN/pvesm" <<'MOCK'
#!/usr/bin/env bash
set -u
STATE="${HARNESS_STATE:?}"
printf 'pvesm %s\n' "$*" >> "$STATE/calls.log"
[[ -f "$STATE/pvesm_fail" ]] && exit 1
cat "$STATE/pvesm.txt"
exit 0
MOCK

cat > "$MOCKBIN/qm" <<'MOCK'
#!/usr/bin/env bash
set -u
STATE="${HARNESS_STATE:?}"
printf 'qm %s\n' "$*" >> "$STATE/calls.log"
if [[ "${1:-}" == "status" ]]; then
  id="${2:-}"
  if [[ -f "$STATE/qm_${id}.exists" ]]; then
    echo "status: stopped"
    exit 0
  fi
  exit 255
fi
exit 0
MOCK

cat > "$MOCKBIN/curl" <<'MOCK'
#!/usr/bin/env bash
set -u
STATE="${HARNESS_STATE:?}"
printf 'curl %s\n' "$*" >> "$STATE/calls.log"
[[ -f "$STATE/curl_fail" ]] && exit 7
url=""
for arg in "$@"; do
  case "$arg" in http://*|https://*) url="$arg" ;; esac
done
if [[ -f "$STATE/health_fail" && "$url" == */health ]]; then exit 22; fi
if [[ -f "$STATE/asset_fail" && "$url" == */manifest.webmanifest ]]; then exit 22; fi
if [[ "$url" == */health ]]; then printf '{"status":"ok"}\n'; fi
exit 0
MOCK

cat > "$MOCKBIN/sleep" <<'MOCK'
#!/usr/bin/env bash
exit 0
MOCK

chmod +x "$MOCKBIN"/*

# ═════════════════════════════════════════════════════════════════════════════
#  Testfälle
# ═════════════════════════════════════════════════════════════════════════════

begin_case "01 --help"
reset_state
run_installer --help; code=$?
assert_exit 0 "$code"
assert_out "--non-interactive"
assert_out "--update"
assert_no_call "pct create"

begin_case "02 Unbekannte Option"
reset_state
run_installer --bogus; code=$?
assert_exit 1 "$code"
assert_out "Unbekannte Option: --bogus"

begin_case "03 Standard-Installation (non-interactive, ProxSmartHome-Storage)"
reset_state
run_installer --non-interactive; code=$?
assert_exit 0 "$code"
assert_out "[ OK ] Philosopher Quotes wurde erfolgreich installiert."
assert_out "http://10.120.5.42:8783/"
assert_out "CTID      : 125"
assert_out "Ressourcen: 2 vCPU, 2048 MB RAM, 8 GB Disk (local)"
assert_out "Update    : bash -c"
assert_out "Storage automatisch gewählt: local"
assert_no_out "FEHLER"
assert_call "pvesh get /cluster/nextid --output-format json"
assert_call "pveam update"
assert_call "pveam download local debian-12-standard_12.12-1_amd64.tar.zst"
assert_call "pct create 125"
assert_call "pct exec 125 -- systemctl enable philosopher-quotes.service"
assert_call "pct exec 125 -- systemctl restart philosopher-quotes.service"
assert_call "curl -fsS --max-time 5 http://10.120.5.42:8783/health"
assert_call "curl -fsS --max-time 5 -o /dev/null http://10.120.5.42:8783/"
assert_call "curl -fsS --max-time 5 -o /dev/null http://10.120.5.42:8783/manifest.webmanifest"
assert_call "curl -fsS --max-time 5 -o /dev/null http://10.120.5.42:8783/sw.js"
assert_call "curl -fsS --max-time 5 -o /dev/null http://10.120.5.42:8783/icons/icon-maskable-512.png"
assert_file "$STATE/ct_125.create" "--hostname philosopher-quotes"
assert_file "$STATE/ct_125.create" "--cores 2"
assert_file "$STATE/ct_125.create" "--memory 2048"
assert_file "$STATE/ct_125.create" "--swap 2048"
assert_file "$STATE/ct_125.create" "--rootfs local:8"
assert_no_file "$STATE/ct_125.create" "local-lvm:8"
assert_file "$STATE/ct_125.create" "--unprivileged 1"
assert_file "$STATE/ct_125.create" "--features nesting=1,keyctl=1"
assert_file "$STATE/ct_125.create" "--onboot 1"
assert_file "$STATE/ct_125.create" "--start 1"
assert_file "$STATE/ct_125.create" "--net0 name=eth0,bridge=vmbr0,ip=dhcp"
assert_file "$STATE/ct_125.create" "--description"
assert_inner "apt-get install -y -qq curl ca-certificates gnupg git python3 python3-venv python3-pip"
assert_inner "https://deb.nodesource.com/gpgkey/nodesource-repo.gpg.key"
assert_inner "https://deb.nodesource.com/node_22.x nodistro main"
assert_inner "apt-get install -y -qq nodejs"
assert_inner "git config --system --add safe.directory '/opt/philosopher-quotes'"
assert_inner "git config --system --add safe.directory '/opt/philosopher-quotes/dataset'"
assert_inner "git clone --depth 1 --branch 'main' 'https://github.com/HatchetMan111/PhilosopherQuoteServer.git' '/opt/philosopher-quotes'"
assert_inner "git clone --depth 1 --branch 'main' 'https://github.com/gmalmeida/philosopher-quotes.git' dataset"
assert_inner "git reset --hard FETCH_HEAD"
assert_inner "npm ci --no-audit --no-fund"
assert_inner "npm run build"
assert_inner "python3 -m venv .venv"
assert_inner ".venv/bin/pip install --no-cache-dir -r app/requirements.txt"
assert_inner "chown -R 'philosopher-quotes:philosopher-quotes' '/opt/philosopher-quotes'"
assert_inner "chmod 600 '/opt/philosopher-quotes/dataset_commit.txt'"
assert_call "pct exec 125 -- install -m 0644 /opt/philosopher-quotes/deploy/philosopher-quotes.service /etc/systemd/system/philosopher-quotes.service"
[[ "$(cat "$STATE/ct_125.status")" == "running" ]] && pass "CT-Status running" || fail "CT-Status nicht running"

begin_case "04 Thin-Pool mit genug Reserve wird bevorzugt"
reset_state
cp "$FIXTURES/pvesm-thin-ok.txt" "$STATE/pvesm.txt"
run_installer --non-interactive --id 150; code=$?
assert_exit 0 "$code"
assert_out "Storage automatisch gewählt: local-lvm (Thin-Pool"
assert_file "$STATE/ct_150.create" "--rootfs local-lvm:8"
assert_inner "git clone --depth 1 --branch 'main'"

begin_case "05 Kein Storage mit genug Platz bricht vor pct create ab"
reset_state
cp "$FIXTURES/pvesm-no-space.txt" "$STATE/pvesm.txt"
run_installer --non-interactive; code=$?
assert_exit 1 "$code"
assert_out "Kein Storage hat genug freien Platz"
assert_no_call "pct create"
[[ ! -f "$STATE/ct_125.status" ]] && pass "kein Container angelegt" || fail "Container wurde angelegt"

begin_case "06 Altes pvesm-Format (Bytes statt KiB) wird korrekt erkannt"
reset_state
cp "$FIXTURES/pvesm-old-bytes.txt" "$STATE/pvesm.txt"
run_installer --non-interactive --id 151; code=$?
assert_exit 0 "$code"
assert_out "Storage automatisch gewählt: local-lvm (Thin-Pool"
assert_file "$STATE/ct_151.create" "--rootfs local-lvm:8"

begin_case "07 Explizite Ressourcen, statische IP, Passwort und Storage"
reset_state
CASE_ENV=(
  CTID=152 CPU=4 RAM=4096 DISK=12 STORAGE=local
  STATIC_IP=192.168.1.50/24 GATEWAY=192.168.1.1 CT_PASSWORD=Testpw123
)
run_installer --non-interactive; code=$?
assert_exit 0 "$code"
assert_out "http://10.120.5.42:8783/"
assert_out "Ressourcen: 4 vCPU, 4096 MB RAM, 12 GB Disk (local)"
assert_out "Root-PW   : Testpw123"
assert_file "$STATE/ct_152.create" "--cores 4"
assert_file "$STATE/ct_152.create" "--memory 4096"
assert_file "$STATE/ct_152.create" "--rootfs local:12"
assert_file "$STATE/ct_152.create" "--net0 name=eth0,bridge=vmbr0,ip=192.168.1.50/24,gw=192.168.1.1"
assert_file "$STATE/ct_152.create" "--password Testpw123"
assert_no_file "$STATE/ct_152.create" "--start 0"

begin_case "08 Unprivileged=0 wird durchgereicht"
reset_state
CASE_ENV=(UNPRIV=0)
run_installer --non-interactive --id 153; code=$?
assert_exit 0 "$code"
assert_file "$STATE/ct_153.create" "--unprivileged 0"

begin_case "09 Expliziter unbekannter Storage wird abgelehnt"
reset_state
CASE_ENV=(STORAGE=bogus)
run_installer --non-interactive; code=$?
assert_exit 1 "$code"
assert_out "Storage 'bogus' existiert nicht"
assert_no_call "pct create"

begin_case "10 Belegte CT-ID (CT) wird abgelehnt"
reset_state
echo "stopped" > "$STATE/ct_125.status"
CASE_ENV=(CTID=125)
run_installer --non-interactive; code=$?
assert_exit 1 "$code"
assert_out "existiert bereits"
assert_out "Nutze --update --id 125"
assert_no_call "pct create"

begin_case "11 Belegte ID durch VM (qm) wird abgelehnt"
reset_state
touch "$STATE/qm_125.exists"
CASE_ENV=(CTID=125)
run_installer --non-interactive; code=$?
assert_exit 1 "$code"
assert_out "existiert bereits"
assert_out "Nutze --update --id 125"
assert_no_call "pct create"

begin_case "12 Interaktive Rückfrage bei bestehendem CT → Update"
reset_state
echo "running" > "$STATE/ct_125.status"
CASE_STDIN="$MK/stdin.txt"
printf 'j\n' > "$CASE_STDIN"
run_installer --id 125; code=$?
assert_exit 0 "$code"
assert_out "Update abgeschlossen."
assert_out "[ OK ] Philosopher Quotes wurde erfolgreich installiert."
assert_no_call "pct create"
assert_inner "git fetch --depth 1 origin 'main'"
assert_inner "git reset --hard FETCH_HEAD"
assert_inner "npm ci --no-audit --no-fund"
assert_inner "npm run build"
assert_inner ".venv/bin/pip install --no-cache-dir -r app/requirements.txt"
assert_inner "systemctl restart 'philosopher-quotes.service'"

begin_case "13 Update auf bestehendem CT (--update --id)"
reset_state
echo "running" > "$STATE/ct_125.status"
run_installer --update --id 125 --non-interactive; code=$?
assert_exit 0 "$code"
assert_out "[ OK ] Update abgeschlossen."
assert_out "CTID      : 125"
assert_out "Ressourcen: 2 vCPU, 2048 MB RAM, 8 GB Disk (local)"
assert_no_call "pct create"
assert_call "curl -fsS --max-time 5 http://10.120.5.42:8783/health"
assert_inner "git fetch --depth 1 origin 'main'"
assert_inner "git reset --hard FETCH_HEAD"
assert_inner "git -C dataset fetch --depth 1 origin 'main'"
assert_inner "git -C dataset reset --hard FETCH_HEAD"
assert_inner "git -C dataset rev-parse HEAD > dataset_commit.txt"
assert_inner "npm ci --no-audit --no-fund"
assert_inner "npm run build"
assert_inner "install -m 0644 deploy/philosopher-quotes.service /etc/systemd/system/philosopher-quotes.service"
assert_inner "systemctl daemon-reload"
assert_inner "chown -R 'philosopher-quotes:philosopher-quotes' '/opt/philosopher-quotes'"
assert_inner "systemctl restart 'philosopher-quotes.service'"

begin_case "14 Update startet gestoppten CT"
reset_state
echo "stopped" > "$STATE/ct_125.status"
run_installer --update --id 125 --non-interactive; code=$?
assert_exit 0 "$code"
assert_call "pct start 125"
assert_out "Update abgeschlossen."

begin_case "15 Update ohne existierenden CT bricht ab"
reset_state
run_installer --update --id 999 --non-interactive; code=$?
assert_exit 1 "$code"
assert_out "Container 999 existiert nicht."
assert_no_call "pct exec"

begin_case "16 Update non-interactive ohne CTID bricht ab"
reset_state
run_installer --update --non-interactive; code=$?
assert_exit 1 "$code"
assert_out "muss CTID gesetzt sein"

begin_case "17 Template nicht verfügbar → Abbruch vor pct create"
reset_state
touch "$STATE/no_template_available"
run_installer --non-interactive; code=$?
assert_exit 1 "$code"
assert_out "Kein Template debian-12-standard verfügbar"
assert_no_call "pct create"

begin_case "18 Template-Download schlägt fehl → Abbruch vor pct create"
reset_state
touch "$STATE/template_download_fail"
run_installer --non-interactive; code=$?
assert_exit 1 "$code"
assert_out "wurde nicht in 'local' gefunden"
assert_no_call "pct create"

begin_case "19 Validierung: ungültige CPU/RAM/Disk/CTID"
reset_state
CASE_ENV=(CPU=0)
run_installer --non-interactive; code=$?
assert_exit 1 "$code"
assert_out "CPU muss eine positive Ganzzahl sein"
reset_state
CASE_ENV=(RAM=128)
run_installer --non-interactive; code=$?
assert_exit 1 "$code"
assert_out "RAM=128 MB ist zu klein"
reset_state
CASE_ENV=(DISK=1)
run_installer --non-interactive; code=$?
assert_exit 1 "$code"
assert_out "DISK=1 GB ist zu klein"
reset_state
CASE_ENV=(CTID=abc)
run_installer --non-interactive; code=$?
assert_exit 1 "$code"
assert_out "CTID muss numerisch sein"
reset_state
CASE_ENV=(CTID=99)
run_installer --non-interactive; code=$?
assert_exit 1 "$code"
assert_out "CTID muss zwischen 100 und 999999999 liegen"
assert_no_call "pct create"

begin_case "20 Fehlerkette: pct create schlägt fehl (ERR-Trap)"
reset_state
touch "$STATE/create_fail"
run_installer --non-interactive; code=$?
assert_exit 255 "$code"
assert_out "FEHLER"
assert_out "Exit-Code : 255"
assert_out "Phase     : Container-Erstellung"
assert_out "CTID      : 125"
assert_out "pct create"
assert_out "Komplette Ausgabe steht oben"

begin_case "21 Fehlerkette: CT-Script schlägt fehl + journalctl-Ausgabe"
reset_state
touch "$STATE/inner_fail"
run_installer --non-interactive; code=$?
assert_exit 1 "$code"
assert_out "FEHLER"
assert_out "Exit-Code : 1"
assert_out "Phase     : App-Installation"
assert_out "---- systemctl status philosopher-quotes ----"
assert_out "---- journalctl -u philosopher-quotes -n 60 ----"
assert_out "mock-journalctl: keine Fehler"

begin_case "22 Keine IPv4-Adresse → Abbruch"
reset_state
touch "$STATE/no_ip"
run_installer --non-interactive; code=$?
assert_exit 1 "$code"
assert_out "hat keine IPv4-Adresse erhalten"
assert_no_call "pct exec 125 -- install"

begin_case "23 Verifikation: Service inaktiv → Diagnose + Exit 1"
reset_state
touch "$STATE/service_down"
run_installer --non-interactive; code=$?
assert_exit 1 "$code"
assert_out "Service philosopher-quotes ist NICHT aktiv"
assert_out "Diagnose"
assert_call "pct exec 125 -- systemctl status philosopher-quotes.service --no-pager -l"
assert_call "pct exec 125 -- journalctl -u philosopher-quotes.service -n 100 --no-pager"
assert_out "mock-journalctl: keine Fehler"
assert_out "Installation unvollständig"

begin_case "24 Verifikation: PWA-Asset fehlt → Exit 1"
reset_state
touch "$STATE/asset_fail"
run_installer --non-interactive; code=$?
assert_exit 1 "$code"
assert_out "HTTP-Check fehlgeschlagen: /manifest.webmanifest"
assert_out "Installation unvollständig"

begin_case "25 --debug aktiviert Bash-Trace"
reset_state
run_installer --debug --non-interactive --id 160; code=$?
assert_exit 0 "$code"
if grep -qE '^\+ ' "$CUR_DIR/out.log"; then pass "Trace-Ausgabe (set -x) vorhanden"; else fail "keine Trace-Ausgabe"; fi

echo
echo "================ MOCK-HARNESS ERGEBNIS ================"
echo "Bestanden: $PASSED  Fehlgeschlagen: $FAILED"
if ((FAILED > 0)); then
  echo "ERGEBNIS: FAIL"
  exit 1
fi
echo "ERGEBNIS: PASS"
exit 0
