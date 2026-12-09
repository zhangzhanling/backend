async function favorite(userId, resourceId, collectionId) { 
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const res = await client.query(`INSERT INTO collection_item (collection_id, resource_id, created_at) VALUES ($1, $2, now()) ON CONFLICT (collection_id, resource_id) DO NOTHING`, [collectionId, resourceId]);
    if (res.rowCount === 1) { 
      await client.query(`UPDATE resource SET favorite_count = favorite_count + 1 WHERE id = $1`, [resourceId]);
    }
    await client.query('COMMIT');
  } catch (e) {
    await client.query('ROLLBACK');   // 错误路径必须回滚
    throw e;
  } finally {
    client.release();                 // 无论成败必须归还
  }
}