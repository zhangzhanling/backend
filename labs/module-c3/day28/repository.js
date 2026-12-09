

/**
 * CollectionRepository
 * @description CollectionRepository is a repository that handles the data for the collection
 * @class
 * @constructor
 * @param {Array} collections - The collections
 */

class CollectionRepository {
  constructor() {

  }
  // 用 sandbox 已有的 exp_account 表做实验载体
  async getBalance(client, user_id) {
    const { rows } = await client.query('SELECT balance FROM exp_account WHERE id = $1', [user_id]);
    return rows[0];   // 原样返回数值，不在这里判断"够不够"
  }
  async deduct(client, user_id, amount) {
    const { rows } = await client.query('UPDATE exp_account SET balance = balance - $1 WHERE id = $2', [amount, user_id]);
    return rows;
  }
  async insertItem(client, collection_id, resource_id) {
    const { rowCount } = await client.query('INSERT INTO collection_item (collection_id, resource_id) VALUES ($1, $2) ON CONFLICT (collection_id, resource_id) DO NOTHING', [collection_id, resource_id]);
    return rowCount;   // 1=真插入, 0=重复（唯一约束兜底幂等）
  }
}

export default CollectionRepository;