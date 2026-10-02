-- ============================================================================
-- 001_viewer.schema.sql
--
-- viewer 表结构（与 doc/viewer_db_plan.md §二 的 DDL 一致）
-- 由 scripts/migrations/001_viewer_from_json.js 读取并执行 —— 本文件是表结构的
-- 唯一来源（single source of truth），改结构请改这里并在文档同步。
--
-- 存储规则（详见 doc/viewer_db_plan.md）：
--   1. 标量 id / timestamp / d / code 用原生类型，不套 JSON
--   2. 数组 tags / system / tradeInfo 存 JSON.stringify 后的文本，读时 JSON.parse
--      —— 这样 null / [] / "" 三种情况都能原样还原
--   3. 所有列不加 NOT NULL（system / tags / tradeInfo / d / code 都可能为 null）
--   4. 字段缺失与显式 null 一律落成 SQL NULL
-- ============================================================================

CREATE TABLE IF NOT EXISTS viewer (
  img        TEXT PRIMARY KEY,
  id         TEXT,
  timestamp  INTEGER,
  d          TEXT,
  code       TEXT,
  tags       TEXT,
  system     TEXT,
  trade_info TEXT
);
