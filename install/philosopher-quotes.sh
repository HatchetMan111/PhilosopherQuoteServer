#!/usr/bin/env bash
# =============================================================================
#  Philosopher Quotes – Proxmox VE One-Liner Installer (Community-Scripts-Stil)
#  Repo:   https://github.com/HatchetMan111/PhilosopherQuoteServer
#  Zweck:  Erstellt einen unprivilegierten LXC-Container, installiert die
#          gleichnamige Web-App (FastAPI + React/Vite-SPA, PWA) als eigenen
#          systemd-Service, lädt den gemeinfreien Zitat-Datensatz von
#          gmalmeida/philosopher-quotes (CC-BY 4.0, Sagius) und verifiziert
#          Health-Endpunkt, UI- und PWA-Endpunkte.
#  Aufruf (auf dem Proxmox-Host, als root):
#      bash philosopher-quotes.sh [Optionen]
#  Optionen:
#      --update           Vorhandene Installation aktualisieren (statt neu anlegen)
#      --id <CTID>        Container-ID (Default: nächste freie ID)
#      --cpu <n>          vCPU-Kerne (Default: 2)
#      --ram <MB>         RAM in MB (Default: 2048)
#      --disk <GB>        Disk in GB (Default: 8)
#      --storage <name>   Storage für rootfs (Default: automatisch mit Reserve)
#      --ip <CIDR>        Statische IPv4, z. B. 192.168.1.50/24 (Default: DHCP)
#      --gw <IP>          Gateway bei statischer IP
#      --bridge <br>      Netzwerk-Bridge (Default: vmbr0)
#      --password <pw>    Root-Passwort des Containers (leer = bei interaktiv
#                         generieren, non-interactive = keines setzen)
#      --non-interactive  Keine Rückfragen, Defaults + Umgebungsvariablen nutzen
#      --debug            Bash-Trace (set -x) für vollständige Fehlersuche
#  Umgebungsvariablen: CTID CPU RAM DISK UNPRIV BRIDGE STATIC_IP GATEWAY
#                      STORAGE CT_PASSWORD
#  Nicht-interaktiv:
#      CTID=150 CPU=2 RAM=2048 DISK=8 bash philosopher-quotes.sh --non-interactive
# =============================================================================
set -Eeuo pipefail

# ── App-Konfiguration ───────────────────────────────────────────────────────
APP_NAME="Philosopher Quotes"
APP_SLUG="philosopher-quotes"
APP_PORT="8783"
GH_OWNER="HatchetMan111"
GH_REPO="PhilosopherQuoteServer"
REPO_BRANCH="main"
REPO_URL="https://github.com/${GH_OWNER}/${GH_REPO}.git"
RAW_INSTALL_URL="https://raw.githubusercontent.com/${GH_OWNER}/${GH_REPO}/${REPO_BRANCH}/install/${APP_SLUG}.sh"
DATASET_REPO_URL="https://github.com/gmalmeida/philosopher-quotes.git"
DATASET_BRANCH="main"
INSTALL_DIR="/opt/${APP_SLUG}"
SERVICE_NAME="${APP_SLUG}"
HEALTH_PATH="/health"

# ── Defaults (per Umgebungsvariable / Optionen überschreibbar) ───────────────
DEFAULT_CPU=2
DEFAULT_RAM=2048               # MB
DEFAULT_DISK=8                 # GB
DEFAULT_BRIDGE="vmbr0"
DEFAULT_OS="debian"
DEFAULT_OS_VERSION="12"

# ── Zustand ─────────────────────────────────────────────────────────────────
CTID="${CTID:-}"
CPU="${CPU:-$DEFAULT_CPU}"
RAM="${RAM:-$DEFAULT_RAM}"
DISK="${DISK:-$DEFAULT_DISK}"
UNPRIV="${UNPRIV:-1}"
BRIDGE="${BRIDGE:-$DEFAULT_BRIDGE}"
STATIC_IP="${STATIC_IP:-}"     # z. B. 192.168.1.50/24, leer = DHCP
GATEWAY="${GATEWAY:-}"         # z. B. 192.168.1.1
CT_PASSWORD="${CT_PASSWORD:-}"
STORAGE="${STORAGE:-}"
TEMPLATE_VOLID=""
CT_IP=""
NON_INTERACTIVE=0
ACTION="install"
CURRENT_STAGE="Initialisierung"

# ── Ausgabe ─────────────────────────────────────────────────────────────────
if [[ -t 1 ]]; then
  GN=$'\033[1;32m'; YW=$'\033[1;33m'; RD=$'\033[1;31m'
  BL=$'\033[1;34m'; CL=$'\033[0m'
else
  GN=""; YW=""; RD=""; BL=""; CL=""
fi
msg_info() { printf '%s[INFO]%s %s\n' "$BL" "$CL" "$*"; }
msg_ok()   { printf '%s[ OK ]%s %s\n' "$GN" "$CL" "$*"; }
msg_warn() { printf '%s[WARN]%s %s\n' "$YW" "$CL" "$*"; }
msg_err()  { printf '%s[FAIL]%s %s\n' "$RD" "$CL" "$*" >&2; }

# Vollständige Fehlerkette statt nur der letzten Zeile.
on_error() {
  local exit_code=$1 line=$2 cmd=$3
  {
    printf '\n==================== FEHLER ====================\n'
    printf 'Exit-Code : %s\n' "$exit_code"
    printf 'Zeile     : %s\n' "$line"
    printf 'Befehl    : %s\n' "$cmd"
    printf 'Phase     : %s\n' "$CURRENT_STAGE"
    printf 'CTID      : %s\n' "${CTID:-<noch nicht gesetzt>}"
    printf '================================================\n'
    if [[ -n "${CTID:-}" ]] && pct status "$CTID" &>/dev/null; then
      printf -- '---- systemctl status %s ----\n' "$SERVICE_NAME"
      pct exec "$CTID" -- systemctl status "$SERVICE_NAME" --no-pager -l 2>&1 | tail -n 25 || true
      printf -- '---- journalctl -u %s -n 60 ----\n' "$SERVICE_NAME"
      pct exec "$CTID" -- journalctl -u "$SERVICE_NAME" -n 60 --no-pager 2>&1 || true
    fi
    printf 'Komplette Ausgabe steht oben. Für den vollen Trace erneut mit --debug starten.\n'
  } >&2
}
trap 'on_error "$?" "$LINENO" "$BASH_COMMAND"' ERR

usage() {
  cat <<EOF
${APP_NAME}-Installer für Proxmox VE

  bash $0 [Optionen]

Optionen:
  --update           Vorhandene Installation aktualisieren (statt neu installieren)
  --id <CTID>        Container-ID (Default: nächste freie ID)
  --cpu <n>          vCPU-Kerne (Default: 2)
  --ram <MB>         RAM in MB (Default: 2048)
  --disk <GB>        Disk in GB (Default: 8)
  --storage <name>   Storage für rootfs (Default: automatisch, Thin-Pool nur mit Reserve)
  --ip <CIDR>        Statische IPv4 (z. B. 192.168.1.50/24), Default: DHCP
  --gw <IP>          Gateway für statische IP
  --bridge <br>      Netzwerk-Bridge (Default: vmbr0)
  --password <pw>    Root-Passwort des Containers
  --non-interactive  Keine Rückfragen, Defaults + Umgebungsvariablen verwenden
  --debug            Bash-Trace (set -x) für vollständige Fehlersuche
  -h, --help         Diese Hilfe

Umgebungsvariablen: CTID CPU RAM DISK UNPRIV BRIDGE STATIC_IP GATEWAY
                    STORAGE CT_PASSWORD

Beispiele:
  bash $0
  bash $0 --non-interactive --id 150
  bash $0 --update --id 150
EOF
}

# ── Argumente ───────────────────────────────────────────────────────────────
need_arg() {
  [[ $# -ge 2 && -n "${2:-}" ]] || { msg_err "Option $1 benötigt einen Wert."; usage; exit 1; }
}
while (($#)); do
  case "$1" in
    --update)          ACTION="update" ;;
    --debug|-x)        set -x ;;
    --non-interactive) NON_INTERACTIVE=1 ;;
    --id)              need_arg "$@"; CTID="$2"; shift ;;
    --cpu)             need_arg "$@"; CPU="$2"; shift ;;
    --ram)             need_arg "$@"; RAM="$2"; shift ;;
    --disk)            need_arg "$@"; DISK="$2"; shift ;;
    --storage)         need_arg "$@"; STORAGE="$2"; shift ;;
    --ip)              need_arg "$@"; STATIC_IP="$2"; shift ;;
    --gw)              need_arg "$@"; GATEWAY="$2"; shift ;;
    --bridge)          need_arg "$@"; BRIDGE="$2"; shift ;;
    --password)        need_arg "$@"; CT_PASSWORD="$2"; shift ;;
    -h|--help)         usage; exit 0 ;;
    *)                 msg_err "Unbekannte Option: $1"; usage; exit 1 ;;
  esac
  shift
done

require_root() {
  [[ ${EUID:-$(id -u)} -eq 0 ]] || {
    msg_err "Bitte als root ausführen (Proxmox-Shell oder sudo -i)."
    exit 1
  }
  local tool
  for tool in pct pvesh pveam pvesm qm curl; do
    command -v "$tool" >/dev/null || {
      msg_err "${tool} nicht gefunden – läuft das auf einem Proxmox-VE-Host?"
      exit 1
    }
  done
}

# ── Interaktion ─────────────────────────────────────────────────────────────
ask() { # <prompt> <default> <zielvariable>
  local prompt=$1 default=$2 __var=$3 answer=""
  if ((NON_INTERACTIVE)); then
    printf -v "$__var" '%s' "$default"
    return
  fi
  if [[ -n "$default" ]]; then
    read -erp "${prompt} [${default}]: " answer
  else
    read -erp "${prompt}: " answer
  fi
  printf -v "$__var" '%s' "${answer:-$default}"
}

ask_yes_no() { # <prompt> <default: y|n>
  local prompt=$1 default=${2:-n} answer=""
  if ((NON_INTERACTIVE)); then
    [[ "$default" == "y" ]]
    return
  fi
  read -r -p "${prompt} [j/N]: " answer
  answer=${answer:-$default}
  [[ "$answer" =~ ^[jJyY]$ ]]
}

# ── Validierung ─────────────────────────────────────────────────────────────
next_free_id() {
  local id
  id=$(pvesh get /cluster/nextid --output-format json 2>/dev/null | tr -d '"' || true)
  [[ "$id" =~ ^[0-9]+$ ]] || id=100
  while pct status "$id" &>/dev/null || qm status "$id" &>/dev/null; do
    ((id++))
  done
  printf '%s\n' "$id"
}

validate_ctid() {
  local id=$1
  [[ "$id" =~ ^[0-9]+$ ]] || { msg_err "CTID muss numerisch sein."; return 1; }
  ((id >= 100 && id <= 999999999)) || {
    msg_err "CTID muss zwischen 100 und 999999999 liegen."
    return 1
  }
  if pct status "$id" &>/dev/null || qm status "$id" &>/dev/null; then
    msg_err "ID $id ist bereits belegt (CT oder VM)."
    return 1
  fi
  return 0
}

validate_positive_int() {
  local name=$1 value=$2
  [[ "$value" =~ ^[0-9]+$ ]] && ((value > 0)) || {
    msg_err "${name} muss eine positive Ganzzahl sein (ist: '${value}')."
    exit 1
  }
}

validate_resources() {
  validate_positive_int "CPU" "$CPU"
  validate_positive_int "RAM" "$RAM"
  validate_positive_int "DISK" "$DISK"
  ((CPU <= 32)) || { msg_err "CPU=${CPU} ist unrealistisch hoch."; exit 1; }
  ((RAM >= 256)) || { msg_err "RAM=${RAM} MB ist zu klein (mind. 256 MB)."; exit 1; }
  ((DISK >= 2)) || { msg_err "DISK=${DISK} GB ist zu klein (mind. 2 GB)."; exit 1; }
}

# ── Storage: Thin-Pools zuerst, aber nur mit Reserve ────────────────────────
select_storage() {
  CURRENT_STAGE="Storage-Auswahl"
  if [[ -n "$STORAGE" ]]; then
    pvesm status --content rootdir 2>/dev/null | awk 'NR>1 {print $1}' \
      | grep -qx "$STORAGE" || {
        msg_err "Storage '$STORAGE' existiert nicht oder unterstützt kein rootdir."
        exit 1
      }
    msg_warn "Storage '${STORAGE}' explizit vorgegeben – Platz/Reserve selbst geprüft?"
    return
  fi

  # pvesm status: Name Type Status Total Used Available %; PVE 9 druckt KiB
  # (Header enthält "KiB"), ältere Versionen Bytes – der Header verrät die Einheit.
  local -a rows=()
  mapfile -t rows < <(pvesm status --content rootdir 2>/dev/null | LC_ALL=C awk '
    NR==1 { kib = ($0 ~ /KiB/) ? 1 : 0; next }
    $3 != "active" { next }
    {
      total = $4
      avail = $(NF-1)
      div = kib ? 1048576 : 1073741824
      printf "%s %s %.1f %.1f\n", $1, $2, total / div, avail / div
    }')

  local thin_pick="" thin_pick_avail="" other_pick="" other_pick_avail=""
  local row name type total_gb avail_gb reserve_gb fits
  for row in "${rows[@]}"; do
    read -r name type total_gb avail_gb <<< "$row"
    case "$type" in
      lvmthin|zfspool|btrfs)
        # Thin-Pool nur wählen, wenn nach der Disk mind. 25 % (min. 5 GB) frei bleiben.
        reserve_gb=$(LC_ALL=C awk -v t="$total_gb" 'BEGIN { r = t + 0; r = r * 0.25; if (r < 5) r = 5; printf "%.1f", r }')
        fits=$(LC_ALL=C awk -v a="$avail_gb" -v d="$DISK" -v r="$reserve_gb" \
          'BEGIN { a += 0; d += 0; r += 0; print (a - d >= r) ? "1" : "0" }')
        if ((fits)) && [[ -z "$thin_pick" ]]; then
          thin_pick="$name"; thin_pick_avail="$avail_gb"
        fi
        ;;
      dir|lvm)
        # Andere Storages brauchen mindestens die Disk-Größe frei.
        fits=$(LC_ALL=C awk -v a="$avail_gb" -v d="$DISK" 'BEGIN { a += 0; d += 0; print (a >= d) ? "1" : "0" }')
        if ((fits)) && [[ -z "$other_pick" ]]; then
          other_pick="$name"; other_pick_avail="$avail_gb"
        fi
        ;;
    esac
  done

  if [[ -n "$thin_pick" ]]; then
    STORAGE="$thin_pick"
    msg_info "Storage automatisch gewählt: ${STORAGE} (Thin-Pool, ${thin_pick_avail} GB frei)"
  elif [[ -n "$other_pick" ]]; then
    STORAGE="$other_pick"
    msg_info "Storage automatisch gewählt: ${STORAGE} (${other_pick_avail} GB frei)"
    msg_info "Hinweis: Thin-Pool hatte nicht genug Platz/Reserve – daher ${STORAGE}."
  else
    msg_err "Kein Storage hat genug freien Platz für ${DISK} GB (Thin-Pool zusätzlich mit 25 %/min. 5 GB Reserve)."
    msg_info "pvesm status prüfen, aufräumen, kleineres Disk wählen oder STORAGE explizit setzen."
    exit 1
  fi
}

# ── Template ────────────────────────────────────────────────────────────────
select_template() {
  CURRENT_STAGE="Template"
  msg_info "Aktualisiere Template-Liste (pveam update)"
  pveam update >/dev/null

  local tpl
  tpl=$(pveam available --section system 2>/dev/null \
    | awk -v p="^${DEFAULT_OS}-${DEFAULT_OS_VERSION}-standard_" '$2 ~ p {print $2}' \
    | sort -V | tail -n1)
  [[ -n "$tpl" ]] || {
    msg_err "Kein Template ${DEFAULT_OS}-${DEFAULT_OS_VERSION}-standard verfügbar."
    exit 1
  }

  msg_info "Lade Template ${tpl}"
  pveam download local "$tpl" >/dev/null 2>&1 || true

  TEMPLATE_VOLID=$(pveam list local 2>/dev/null | awk '{print $1}' \
    | grep -F "$tpl" | head -n1 || true)
  [[ -n "$TEMPLATE_VOLID" ]] || {
    msg_err "Template ${tpl} wurde nicht in 'local' gefunden."
    exit 1
  }
  msg_ok "Template: ${TEMPLATE_VOLID}"
}

# ── Container ───────────────────────────────────────────────────────────────
create_container() {
  CURRENT_STAGE="Container-Erstellung"
  local net="name=eth0,bridge=${BRIDGE}"
  if [[ -n "$STATIC_IP" ]]; then
    net+=",ip=${STATIC_IP}"
    [[ -n "$GATEWAY" ]] && net+=",gw=${GATEWAY}"
  else
    net+=",ip=dhcp"
  fi

  local -a args=(
    "$CTID" "$TEMPLATE_VOLID"
    --hostname "$APP_SLUG"
    --cores "$CPU"
    --memory "$RAM"
    --swap "$RAM"
    --rootfs "${STORAGE}:${DISK}"
    --net0 "$net"
    --unprivileged "$UNPRIV"
    --features "nesting=1,keyctl=1"
    --onboot 1
    --start 1
    --description "${APP_NAME} – ${REPO_URL} – Daten: gmalmeida/philosopher-quotes (CC-BY 4.0, Sagius)"
  )
  [[ -n "$CT_PASSWORD" ]] && args+=(--password "$CT_PASSWORD")

  msg_info "Erstelle Container ${CTID}: ${CPU} vCPU, ${RAM} MB RAM, ${DISK} GB Disk, ${STORAGE}"
  pct create "${args[@]}"
  msg_ok "Container ${CTID} erstellt und gestartet"
}

wait_for_container() {
  CURRENT_STAGE="Container-Start"
  local i
  for ((i = 1; i <= 60; i++)); do
    pct status "$CTID" 2>/dev/null | grep -q running && break
    sleep 1
  done
  pct status "$CTID" 2>/dev/null | grep -q running || {
    msg_err "Container ${CTID} läuft nach 60 s nicht."
    pct status "$CTID" || true
    exit 1
  }

  for ((i = 1; i <= 90; i++)); do
    CT_IP=$(pct exec "$CTID" -- ip -4 -o addr show dev eth0 2>/dev/null \
      | awk '{print $4}' | cut -d/ -f1 | head -n1 || true)
    [[ -n "$CT_IP" ]] && break
    sleep 1
  done
  [[ -n "$CT_IP" ]] || {
    msg_err "Container ${CTID} hat keine IPv4-Adresse erhalten."
    pct exec "$CTID" -- ip addr || true
    exit 1
  }
  msg_ok "Container-IP: ${CT_IP}"
}

# ── App-Installation ────────────────────────────────────────────────────────
install_app() {
  CURRENT_STAGE="App-Installation"

  msg_info "Installiere Basis-Abhängigkeiten im Container (Python, Node.js 22, git)"
  local deps_script
  read -r -d '' deps_script <<EOS || true
set -Eeuo pipefail
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y -qq curl ca-certificates gnupg git python3 python3-venv python3-pip
# Node.js 22 von NodeSource: ein Paket (inkl. npm) statt der vielen Debian-node-*-Pakete.
install -d -m 0755 /etc/apt/keyrings
curl -fsSL https://deb.nodesource.com/gpgkey/nodesource-repo.gpg.key | gpg --batch --yes --dearmor -o /etc/apt/keyrings/nodesource.gpg
echo "deb [signed-by=/etc/apt/keyrings/nodesource.gpg] https://deb.nodesource.com/node_22.x nodistro main" > /etc/apt/sources.list.d/nodesource.list
apt-get update -qq
apt-get install -y -qq nodejs
node --version
npm --version
# Repo liegt später im Besitz des Dienstbenutzers; root braucht safe.directory für git.
git config --system --get-all safe.directory 2>/dev/null | grep -qxF '${INSTALL_DIR}' || git config --system --add safe.directory '${INSTALL_DIR}'
git config --system --get-all safe.directory 2>/dev/null | grep -qxF '${INSTALL_DIR}/dataset' || git config --system --add safe.directory '${INSTALL_DIR}/dataset'
EOS
  pct exec "$CTID" -- bash -c "$deps_script"

  msg_info "Lege Dienstbenutzer ${APP_SLUG} an"
  pct exec "$CTID" -- bash -c "id -u '${APP_SLUG}' >/dev/null 2>&1 || useradd --system --home-dir '${INSTALL_DIR}' --shell /usr/sbin/nologin '${APP_SLUG}'"

  msg_info "Hole App-Repository ${REPO_URL} (${REPO_BRANCH})"
  local app_script
  app_script=$(cat <<EOS
set -Eeuo pipefail
if [[ -d '${INSTALL_DIR}/.git' ]]; then
  cd '${INSTALL_DIR}'
  git remote set-url origin '${REPO_URL}'
  git fetch --depth 1 origin '${REPO_BRANCH}'
  git reset --hard FETCH_HEAD
else
  rm -rf '${INSTALL_DIR}'
  git clone --depth 1 --branch '${REPO_BRANCH}' '${REPO_URL}' '${INSTALL_DIR}'
fi
EOS
)
  pct exec "$CTID" -- bash -c "$app_script"

  msg_info "Hole Zitat-Datensatz (gmalmeida/philosopher-quotes, CC-BY 4.0)"
  local dataset_script
  dataset_script=$(cat <<EOS
set -Eeuo pipefail
cd '${INSTALL_DIR}'
if [[ -d dataset/.git ]]; then
  git -C dataset remote set-url origin '${DATASET_REPO_URL}'
  git -C dataset fetch --depth 1 origin '${DATASET_BRANCH}'
  git -C dataset reset --hard FETCH_HEAD
else
  rm -rf dataset
  git clone --depth 1 --branch '${DATASET_BRANCH}' '${DATASET_REPO_URL}' dataset
fi
git -C dataset rev-parse HEAD > dataset_commit.txt
test -s dataset/data/quotes-en.jsonl
EOS
)
  pct exec "$CTID" -- bash -c "$dataset_script"
  msg_ok "Datensatz-Commit: $(pct exec "$CTID" -- cat "${INSTALL_DIR}/dataset_commit.txt")"

  msg_info "Baue React/Vite-Frontend (npm ci && npm run build)"
  local build_script
  build_script=$(cat <<EOS
set -Eeuo pipefail
cd '${INSTALL_DIR}/frontend'
npm ci --no-audit --no-fund
npm run build
EOS
)
  pct exec "$CTID" -- bash -c "$build_script"

  msg_info "Erstelle Python-venv und installiere FastAPI/uvicorn"
  local venv_script
  venv_script=$(cat <<EOS
set -Eeuo pipefail
cd '${INSTALL_DIR}'
python3 -m venv .venv
.venv/bin/pip install --no-cache-dir --upgrade pip >/dev/null
.venv/bin/pip install --no-cache-dir -r app/requirements.txt
EOS
)
  pct exec "$CTID" -- bash -c "$venv_script"

  msg_info "Setze Dateirechte (Dienstbenutzer ${APP_SLUG})"
  pct exec "$CTID" -- bash -c "chown -R '${APP_SLUG}:${APP_SLUG}' '${INSTALL_DIR}' && chmod 600 '${INSTALL_DIR}/dataset_commit.txt'"
  msg_ok "App-Code, Datensatz und Build installiert in ${INSTALL_DIR}"
}

setup_service() {
  CURRENT_STAGE="systemd-Service"
  msg_info "Installiere systemd-Unit ${SERVICE_NAME}.service (Autostart)"
  pct exec "$CTID" -- install -m 0644 "${INSTALL_DIR}/deploy/${SERVICE_NAME}.service" "/etc/systemd/system/${SERVICE_NAME}.service"
  pct exec "$CTID" -- systemctl daemon-reload
  pct exec "$CTID" -- systemctl enable "${SERVICE_NAME}.service"
  pct exec "$CTID" -- systemctl restart "${SERVICE_NAME}.service"
  msg_ok "Service ${SERVICE_NAME} aktiviert und gestartet"
}

verify() {
  CURRENT_STAGE="Verifikation"
  local ok=1 i

  for ((i = 1; i <= 30; i++)); do
    if pct exec "$CTID" -- systemctl is-active --quiet "${SERVICE_NAME}.service" 2>/dev/null; then
      break
    fi
    sleep 1
  done
  if pct exec "$CTID" -- systemctl is-active --quiet "${SERVICE_NAME}.service"; then
    msg_ok "Service ${SERVICE_NAME} ist aktiv"
  else
    msg_err "Service ${SERVICE_NAME} ist NICHT aktiv"
    ok=0
  fi

  local healthy=0
  for ((i = 1; i <= 30; i++)); do
    if curl -fsS --max-time 5 "http://${CT_IP}:${APP_PORT}${HEALTH_PATH}" >/dev/null 2>&1; then
      healthy=1
      break
    fi
    sleep 1
  done
  if ((healthy)); then
    msg_ok "Health-Check antwortet: http://${CT_IP}:${APP_PORT}${HEALTH_PATH}"
  else
    msg_err "Health-Check antwortet nicht auf Port ${APP_PORT}"
    ok=0
  fi

  # UI- und PWA-Bausteine direkt prüfen (Manifest, SW, Icons).
  local path
  for path in "/" "/manifest.webmanifest" "/sw.js" "/icons/icon-192.png" "/icons/icon-512.png" "/icons/icon-maskable-512.png" "/icons/apple-touch-icon-180.png"; do
    if curl -fsS --max-time 5 -o /dev/null "http://${CT_IP}:${APP_PORT}${path}"; then
      msg_ok "HTTP 200: ${path}"
    else
      msg_err "HTTP-Check fehlgeschlagen: ${path}"
      ok=0
    fi
  done

  if ((!ok)); then
    msg_info "---- Diagnose ----"
    pct exec "$CTID" -- systemctl status "${SERVICE_NAME}.service" --no-pager -l || true
    pct exec "$CTID" -- journalctl -u "${SERVICE_NAME}.service" -n 100 --no-pager || true
    pct exec "$CTID" -- bash -c "test -f '${INSTALL_DIR}/frontend/dist/index.html' && echo 'dist/index.html vorhanden' || echo 'dist/index.html FEHLT'" || true
    msg_err "Installation unvollständig – siehe Ausgabe oben."
    exit 1
  fi
}

summary() {
  printf '\n'
  msg_ok "${APP_NAME} wurde erfolgreich installiert."
  printf '  URL       : %shttp://%s:%s/%s\n' "$GN" "$CT_IP" "$APP_PORT" "$CL"
  printf '  Health    : http://%s:%s%s\n' "$CT_IP" "$APP_PORT" "$HEALTH_PATH"
  printf '  Hostname  : %s\n' "$APP_SLUG"
  printf '  CTID      : %s\n' "$CTID"
  local storage_info="${STORAGE:-}"
  if [[ -z "$storage_info" ]]; then
    storage_info=$(pct config "$CTID" 2>/dev/null \
      | awk -F': ' '/^rootfs/ {split($2, a, ":"); print a[1]; exit}' || true)
  fi
  printf '  Ressourcen: %s vCPU, %s MB RAM, %s GB Disk' "$CPU" "$RAM" "$DISK"
  [[ -n "$storage_info" ]] && printf ' (%s)' "$storage_info"
  printf '\n'
  if [[ -n "$CT_PASSWORD" ]]; then
    printf '  Root-PW   : %s (wird im Klartext angezeigt – danach ändern!)\n' "$CT_PASSWORD"
  fi
  printf '  Update    : bash -c "$(curl -fsSL %s)" -- --update --id %s\n' "$RAW_INSTALL_URL" "$CTID"
  printf '  Konsole   : pct enter %s\n' "$CTID"
  printf '  UI-Check  : python3 harness/ui_check.py --base-url http://%s:%s --screenshots /tmp/%s-shots\n' "$CT_IP" "$APP_PORT" "$APP_SLUG"
  printf '  Hinweis   : PWA vollständig (Service Worker/Install-Prompt) erst über HTTPS oder localhost;\n'
  printf '              im LAN per http://%s:%s funktionieren Manifest, Icons und iOS-Web-Clip.\n' "$CT_IP" "$APP_PORT"
}

# ── Update ──────────────────────────────────────────────────────────────────
update_script() {
  CURRENT_STAGE="Update"
  if [[ -z "$CTID" ]]; then
    if ((NON_INTERACTIVE)); then
      msg_err "Für --update muss CTID gesetzt sein (z. B. --id 150 oder CTID=150)."
      exit 1
    fi
    ask "Container-ID der bestehenden Installation" "" CTID
  fi
  pct status "$CTID" &>/dev/null || {
    msg_err "Container ${CTID} existiert nicht."
    exit 1
  }
  pct status "$CTID" | grep -q running || pct start "$CTID"
  wait_for_container

  msg_info "Aktualisiere ${APP_NAME} in CT ${CTID} aus ${REPO_URL} (${REPO_BRANCH})"
  local upd_script
  upd_script=$(cat <<EOS
set -Eeuo pipefail
git config --system --get-all safe.directory 2>/dev/null | grep -qxF '${INSTALL_DIR}' || git config --system --add safe.directory '${INSTALL_DIR}'
git config --system --get-all safe.directory 2>/dev/null | grep -qxF '${INSTALL_DIR}/dataset' || git config --system --add safe.directory '${INSTALL_DIR}/dataset'
cd '${INSTALL_DIR}'
git remote set-url origin '${REPO_URL}' 2>/dev/null || true
git fetch --depth 1 origin '${REPO_BRANCH}'
git reset --hard FETCH_HEAD

if [[ -d dataset/.git ]]; then
  git -C dataset remote set-url origin '${DATASET_REPO_URL}'
  git -C dataset fetch --depth 1 origin '${DATASET_BRANCH}'
  git -C dataset reset --hard FETCH_HEAD
else
  rm -rf dataset
  git clone --depth 1 --branch '${DATASET_BRANCH}' '${DATASET_REPO_URL}' dataset
fi
git -C dataset rev-parse HEAD > dataset_commit.txt

cd frontend
npm ci --no-audit --no-fund
npm run build
cd ..

.venv/bin/pip install --no-cache-dir -r app/requirements.txt
install -m 0644 deploy/${SERVICE_NAME}.service /etc/systemd/system/${SERVICE_NAME}.service
systemctl daemon-reload
chown -R '${APP_SLUG}:${APP_SLUG}' '${INSTALL_DIR}'
chmod 600 '${INSTALL_DIR}/dataset_commit.txt'
systemctl restart '${SERVICE_NAME}.service'
EOS
)
  pct exec "$CTID" -- bash -c "$upd_script"
  verify
  msg_ok "Update abgeschlossen."
}

# ── Hauptablauf ─────────────────────────────────────────────────────────────
main() {
  require_root

  if [[ "$ACTION" == "update" ]]; then
    update_script
    summary
    exit 0
  fi

  if [[ -z "$CTID" ]]; then
    CTID=$(next_free_id)
  fi

  # Idempotenz: existierender Container → Update anbieten statt neu anlegen.
  if pct status "$CTID" &>/dev/null || qm status "$CTID" &>/dev/null; then
    msg_warn "Container ${CTID} existiert bereits."
    if ((NON_INTERACTIVE)); then
      msg_err "Container ${CTID} existiert bereits. Nutze --update --id ${CTID} oder eine freie ID."
      exit 1
    fi
    if ask_yes_no "Update von ${APP_NAME} in ${CTID} durchführen?" y; then
      update_script
      summary
      exit 0
    fi
    msg_info "Kein Update gewünscht – beende."
    exit 0
  fi

  # Interaktive Abfragen (Defaults in Klammern).
  if ((!NON_INTERACTIVE)); then
    local input
    ask "Container-ID" "$CTID" input
    while ! validate_ctid "$input"; do
      ask "Container-ID" "$CTID" input
    done
    CTID="$input"

    ask "CPU-Kerne" "$CPU" CPU
    ask "RAM in MB" "$RAM" RAM
    ask "Disk in GB" "$DISK" DISK

    if ask_yes_no "Unprivileged Container (empfohlen)?" y; then
      UNPRIV=1
    else
      UNPRIV=0
      msg_warn "Privileged Container: mehr Rechte im Host-Kernel. Nur wenn die App es zwingend braucht."
    fi

    ask "Statische IP (CIDR, leer = DHCP)" "$STATIC_IP" STATIC_IP
    if [[ -n "$STATIC_IP" ]]; then
      ask "Gateway" "$GATEWAY" GATEWAY
    fi
    ask "Root-Passwort für den Container (leer = generieren)" "$CT_PASSWORD" CT_PASSWORD
    [[ -n "$CT_PASSWORD" ]] || CT_PASSWORD=$(openssl rand -base64 12)
  fi

  validate_ctid "$CTID" || exit 1
  validate_resources
  select_storage
  select_template
  create_container
  wait_for_container
  install_app
  setup_service
  verify
  summary
}

main "$@"
