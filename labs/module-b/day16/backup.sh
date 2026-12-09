#!/usr/bin/env bash
# ============================================================
# backup.sh — 全库备份 + 自动冒烟验证 + 旧文件清理
# 纪律出处：Day 16 Q4（备份不演练=没备份）/ Q6（双账号制）
# cron 示例（每天 02:17，避开整点）：
#   17 2 * * * /path/to/backup.sh >> /path/to/backup.log 2>&1
# ============================================================
set -euo pipefail

# ---------- 配置区 ----------
DB_NAME="sandbox"
DB_USER="postgres"                 # 生产应为专用备份账号，非超户
CONTAINER=""                       # PG 的 Docker 容器名；本地直装（当前机器）为 ""
# 本地直装时 pg 工具不在 PATH——指向安装目录（2026-12-02 实测：PG18 原生装在 D:\soft）
[ -n "$CONTAINER" ] || export PATH="$PATH:/d/soft/PostgreSQL18/bin"

# 非交互认证：脚本禁止弹"口令:"提示（cron 无人输入会永久挂起）
# 方式：~/.pgpass 文件（推荐），形如：localhost:5432:*:postgres:你的密码
# 或运行前 export PGPASSWORD=密码（会留痕在 shell 历史，不推荐）
export PGPASSFILE="${PGPASSFILE:-$HOME/.pgpass}"
BACKUP_DIR="$(cd "$(dirname "$0")" && pwd)/backups"
RETENTION_DAYS=7                   # 保留 7 天（配合异地副本才算 3-2-1）
KEY_TABLE="exp_account"            # 冒烟校验用的关键业务表

# ---------- 工具封装：容器 or 本地直装 ----------
if [ -n "$CONTAINER" ]; then
  RUN()  { docker exec -i "$CONTAINER" "$@"; }
else
  RUN()  { "$@"; }
fi

TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
BACKUP_FILE="${BACKUP_DIR}/${DB_NAME}_${TIMESTAMP}.dump"
VERIFY_DB="verify_${TIMESTAMP}"
OK=0
LOG() { echo "[$(date '+%F %T')] $*"; }

# 失败/退出时兜底：临时库不残留（set -e 中断也走这里）
cleanup() {
  if [ "$OK" != "1" ]; then
    LOG "异常退出，清理临时库 ${VERIFY_DB}"
    RUN psql -U "$DB_USER" -d postgres -c \
      "DROP DATABASE IF EXISTS ${VERIFY_DB};" || true
  fi
}
trap cleanup EXIT

# ---------- 1. 全库备份（-Fc 自定义压缩格式） ----------
LOG "===== 备份开始 ====="
mkdir -p "$BACKUP_DIR"
LOG "1/4 pg_dump -> ${BACKUP_FILE}"
# 不写 -f -：Windows 原生 pg_dump 的 "-f -" 在此环境吐 0 字节文件且 exit=0（2026-12-02 实测）
# 用默认 stdout + 重定向；后续双闸兜住任何假成功
RUN pg_dump -U "$DB_USER" -Fc "$DB_NAME" > "$BACKUP_FILE"
# 备份产物双闸：非空 + PGDMP 魔数（Q3 判别法进自动化）——防"0 字节文件静默躺半年"
if [ ! -s "$BACKUP_FILE" ]; then
  LOG "备份失败：文件为空（认证失败？pg_dump 非零退出）"
  exit 1
fi
if [ "$(head -c 5 "$BACKUP_FILE")" != "PGDMP" ]; then
  LOG "备份失败：缺 PGDMP 魔数，不是合法的 -Fc 格式"
  exit 1
fi
LOG "备份完成，大小 $(du -h "$BACKUP_FILE" | cut -f1)"

# ---------- 2. 自动冒烟：恢复到临时库 ----------
LOG "2/4 恢复临时库 ${VERIFY_DB}（不碰生产，Q4 纪律）"
RUN psql -U "$DB_USER" -d postgres \
  -c "CREATE DATABASE ${VERIFY_DB};"
RUN pg_restore -U "$DB_USER" -d "${VERIFY_DB}" < "$BACKUP_FILE"

# ---------- 3. 校验：关键表行数比对 ----------
LOG "3/4 校验关键表 ${KEY_TABLE} 行数"
SRC_CNT="$(RUN psql -U "$DB_USER" -d "$DB_NAME"  -tAc "SELECT count(*) FROM ${KEY_TABLE};")"
NEW_CNT="$(RUN psql -U "$DB_USER" -d "$VERIFY_DB" -tAc "SELECT count(*) FROM ${KEY_TABLE};")"
LOG "源库=${SRC_CNT} 临时库=${NEW_CNT}"
if [ "$SRC_CNT" != "$NEW_CNT" ]; then
  LOG "校验失败：行数不一致，备份不可用！"
  exit 1
fi

# ---------- 4. 清理：临时库 + 过期备份 ----------
LOG "4/4 清理"
RUN psql -U "$DB_USER" -d postgres \
  -c "DROP DATABASE IF EXISTS ${VERIFY_DB};"
find "$BACKUP_DIR" -name "${DB_NAME}_*.dump" -mtime "+${RETENTION_DAYS}" -delete \
  && LOG "已清理 ${RETENTION_DAYS} 天前的旧备份"

OK=1
LOG "===== 备份成功 ====="
exit 0
