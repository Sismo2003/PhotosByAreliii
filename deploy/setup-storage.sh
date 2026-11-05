#!/usr/bin/env bash
# =============================================================================
#  setup-storage.sh — fixed-size disks for the photos and MySQL (docs/almacenamiento-fotos.md §2)
# -----------------------------------------------------------------------------
#  Docker can't limit a bind mount, so each one is a loop-mounted ext4 file: when PHOTOS_SIZE fills
#  up, only that file is full and the rest of the server doesn't notice. The API reads the real
#  size with statfs, so the admin bar and the 500 MB upload block work on this limit by themselves.
#
#  Run as root (server-setup.sh calls it). Idempotent: an existing disk is mounted, never formatted.
#  Sizes and DATA_DIR come from deploy/.env. Growing a disk: docs/almacenamiento-fotos.md §2.4.
# =============================================================================
set -euo pipefail

DEPLOY_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ENV_FILE="$DEPLOY_DIR/.env"

log() { echo "[storage] $*"; }
die() { echo "[storage] ERROR: $*" >&2; exit 1; }

[ "$(id -u)" -eq 0 ] || die "run as root"
[ -f "$ENV_FILE" ]   || die "missing $ENV_FILE (run deploy/server-setup.sh)"

envval() { grep -E "^$1=" "$ENV_FILE" | tail -n1 | cut -d= -f2- || true; }

DATA_DIR="$(envval DATA_DIR)";        DATA_DIR="${DATA_DIR:-/srv/pba}"
PHOTOS_SIZE="$(envval PHOTOS_SIZE)";  PHOTOS_SIZE="${PHOTOS_SIZE:-35G}"
MYSQL_SIZE="$(envval MYSQL_SIZE)";    MYSQL_SIZE="${MYSQL_SIZE:-10G}"

[[ "$DATA_DIR" =~ ^/[A-Za-z0-9._/-]+$ ]] || die "DATA_DIR invalid in deploy/.env"
[[ "$PHOTOS_SIZE" =~ ^[1-9][0-9]*[MG]$ ]] || die "PHOTOS_SIZE invalid in deploy/.env (e.g. 35G)"
[[ "$MYSQL_SIZE" =~ ^[1-9][0-9]*[MG]$ ]]  || die "MYSQL_SIZE invalid in deploy/.env (e.g. 10G)"

mkdir -p "$DATA_DIR"
chmod 750 "$DATA_DIR"

# make_disk <name> <size> <extra mount options>
make_disk() {
  local name="$1" size="$2" extra="$3"
  local img="$DATA_DIR/$name.img" mnt="$DATA_DIR/$name"

  mkdir -p "$mnt"
  if mountpoint -q "$mnt"; then
    log "$name: already mounted ($(df -h --output=size "$mnt" | tail -n1 | tr -d ' '))"
    return
  fi

  if [ ! -f "$img" ]; then
    [ -z "$(ls -A "$mnt")" ] || die "$mnt has files and isn't a disk yet: move them away first"
    local need avail
    need="$(numfmt --from=iec "$size")"
    avail="$(df --output=avail -B1 "$DATA_DIR" | tail -n1 | tr -d ' ')"
    [ "$avail" -gt "$need" ] || die "not enough room in $DATA_DIR for $size"
    fallocate -l "$size" "$img"       # really reserves the space (not sparse)
    chmod 600 "$img"
    mkfs.ext4 -q -m 0 -L "pba-$name" "$img"   # -m 0: without it ext4 hides 5% and the admin bar lies
    log "$name: created $img ($size)"
  fi

  # Immutable while nothing is mounted on it: if the disk is ever missing, writes fail loudly
  # instead of landing outside the limit, on the host disk.
  chattr +i "$mnt"

  if ! grep -qF "$img " /etc/fstab; then
    # nofail: a missing disk must not stop a server shared with other projects from booting.
    # before=docker.service: containers must never bind the empty folder under the mount.
    echo "$img $mnt ext4 loop,noatime,$extra,nofail,x-systemd.requires-mounts-for=$DATA_DIR,x-systemd.before=docker.service 0 0" >> /etc/fstab
    systemctl daemon-reload
    log "$name: added to /etc/fstab"
  fi

  mount "$mnt"
  log "$name: mounted on $mnt"
}

make_disk photos "$PHOTOS_SIZE" "nodev,nosuid,noexec"
make_disk mysql  "$MYSQL_SIZE"  "nodev,nosuid"

chown 1000:1000 "$DATA_DIR/photos"    # the API container runs as uid 1000
chmod 750 "$DATA_DIR/photos"
# mysqld refuses to initialize a data directory that holds anything, and mkfs leaves this one.
rmdir "$DATA_DIR/mysql/lost+found" 2>/dev/null || true

df -h "$DATA_DIR/photos" "$DATA_DIR/mysql"
