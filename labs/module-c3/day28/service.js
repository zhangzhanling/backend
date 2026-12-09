import { InsufficientBalanceError, ValidationError, NotFoundError } from './errors.js';


/**
 * CollectionService
 * @description CollectionService is a service that handles the business logic for the collection
 * @class
 * @constructor
 * @param {CollectionRepository} collectionRepository - The collection repository
 */
class CollectionService {
  constructor(pool, repository) {
    this.pool = pool;                          // 池由外层传入，Service 不自建
    this.collectionRepository = repository;    // 接收实例，不 new
  }

  async createCollection(collection_id, user_id, resource_id) {
    if (!collection_id || !user_id || !resource_id) {
      throw new ValidationError('collection_id, user_id, resource_id 均为必填');
    }
    const client = await this.pool.connect();
    await client.query('BEGIN');
    try {
      const row = await this.collectionRepository.getBalance(client, user_id);
      if (!row) {
        throw new NotFoundError('用户不存在');
      }
      if (Number(row.balance) < 10) {          // 业务判断在 Service，不在 SQL
        throw new InsufficientBalanceError();
      }
      // 先插入（幂等由唯一约束兜底），真插入才扣费——重复收藏不重复扣钱
      const inserted = await this.collectionRepository.insertItem(client, collection_id, resource_id);
      if (inserted === 0) {
        return { success: true, message: 'Already collected, no charge' };
      }
      await this.collectionRepository.deduct(client, user_id, 10);
      await client.query('COMMIT');
      return {
        success: true,
        message: 'Collection created successfully'
      };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
}

export default CollectionService;