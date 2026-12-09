/**
 * 0001_init — 个人 AI 知识库 · 初始建表
 * 依据：notes/DATABASE_DESIGN.md v0.2（2026-11-06 审查定稿）
 * 前身：notes/archive/0001_init.sql（同日内容迁移为工具格式）
 * 审查三修订均落地：① "user" 关键字加引号 ② 部分唯一索引独立 CREATE UNIQUE INDEX
 * ③ resource 行级 CHECK（url 与非空 note 至少其一）
 */

/** @param pgm {import('node-pg-migrate').MigrationBuilder} */
export const up = (pgm) => {
  pgm.sql(`
    CREATE TABLE "user" (
      id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      email         text NOT NULL UNIQUE,
      password_hash text NOT NULL,
      created_at    timestamptz NOT NULL DEFAULT now()
    );
  `);

  pgm.sql(`
    CREATE TABLE resource (
      id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      user_id    bigint NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
      title      text NOT NULL,
      url        text,
      note       text,
      type       text NOT NULL DEFAULT 'article',
      deleted_at timestamptz,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT resource_has_content_chk
        CHECK (url IS NOT NULL OR btrim(COALESCE(note, '')) <> '')
    );
  `);

  // 部分唯一索引：WHERE 不能写在表内 UNIQUE 约束里，必须独立建
  pgm.sql(`
    CREATE UNIQUE INDEX resource_url_active_uq
      ON resource (user_id, url)
      WHERE deleted_at IS NULL;
  `);

  // 1:1 冷热分离：FK²（共享主键 + 外键）
  pgm.sql(`
    CREATE TABLE resource_content (
      resource_id bigint PRIMARY KEY REFERENCES resource(id) ON DELETE CASCADE,
      content     text NOT NULL
    );
  `);

  pgm.sql(`
    CREATE TABLE tag (
      id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      user_id    bigint NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
      title      text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT tag_user_title_uq UNIQUE (user_id, title)
    );
  `);

  pgm.sql(`
    CREATE TABLE resource_tag (
      resource_id bigint NOT NULL REFERENCES resource(id) ON DELETE CASCADE,
      tag_id      bigint NOT NULL REFERENCES tag(id) ON DELETE CASCADE,
      created_at  timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (resource_id, tag_id)
    );
  `);

  pgm.sql(`
    CREATE TABLE collection (
      id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      user_id    bigint NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
      title      text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now()
    );
  `);

  // M3 收藏关联：PK (collection_id, resource_id) 防重复收藏（幂等第一层地基）
  // resource 侧 2026-11-06 审查修订为 CASCADE
  pgm.sql(`
    CREATE TABLE collection_item (
      collection_id bigint NOT NULL REFERENCES collection(id) ON DELETE CASCADE,
      resource_id   bigint NOT NULL REFERENCES resource(id) ON DELETE CASCADE,
      created_at    timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (collection_id, resource_id)
    );
  `);

  pgm.sql(`
    CREATE TABLE document (
      id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      resource_id   bigint NOT NULL REFERENCES resource(id) ON DELETE CASCADE,
      status        text NOT NULL DEFAULT 'pending',
      result        jsonb,
      error_message text,
      created_at    timestamptz NOT NULL DEFAULT now(),
      updated_at    timestamptz NOT NULL DEFAULT now()
    );
  `);
};

/** @param pgm {import('node-pg-migrate').MigrationBuilder} */
export const down = (pgm) => {
  // 逆序拆除（依赖链倒走）
  pgm.sql('DROP TABLE IF EXISTS document CASCADE;');
  pgm.sql('DROP TABLE IF EXISTS collection_item CASCADE;');
  pgm.sql('DROP TABLE IF EXISTS collection CASCADE;');
  pgm.sql('DROP TABLE IF EXISTS resource_tag CASCADE;');
  pgm.sql('DROP TABLE IF EXISTS tag CASCADE;');
  pgm.sql('DROP TABLE IF EXISTS resource_content CASCADE;');
  pgm.sql('DROP TABLE IF EXISTS resource CASCADE;'); // 级联带走 resource_url_active_uq
  pgm.sql('DROP TABLE IF EXISTS "user" CASCADE;');
};
