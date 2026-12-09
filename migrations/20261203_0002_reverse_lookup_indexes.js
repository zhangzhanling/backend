/**
 * 0002_reverse_lookup_indexes — M:N 关联表的反向查询索引
 * 背景：PK 都是 (正向, 反向) 的左前缀形态——
 *   collection_item PK (collection_id, resource_id) 只服务"收藏集里有什么"；
 *   resource_tag    PK (resource_id, tag_id)      只服务"资源挂了哪些标签"。
 * 反向查询（"某资源被哪些收藏集收藏" / "某标签下有哪些资源"）无索引可用，全表扫描。
 * 按 DATABASE_DESIGN.md 审查记录"双向索引"补齐。
 */

/** @param pgm {import('node-pg-migrate').MigrationBuilder} */
export const up = (pgm) => {
  pgm.sql(
    'CREATE INDEX collection_item_resource_idx ON collection_item (resource_id);'
  );
  pgm.sql(
    'CREATE INDEX resource_tag_tag_idx ON resource_tag (tag_id, resource_id);'
  );
};

/** @param pgm {import('node-pg-migrate').MigrationBuilder} */
export const down = (pgm) => {
  pgm.sql('DROP INDEX IF EXISTS resource_tag_tag_idx;');
  pgm.sql('DROP INDEX IF EXISTS collection_item_resource_idx;');
};
