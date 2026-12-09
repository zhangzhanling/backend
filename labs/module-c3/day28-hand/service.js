import  { InsufficientBalanceError, ValidationError, NotFoundError } from './errors.js'

export default class CollectionService { 
  constructor(pool, repository) { 
    this.pool = pool
    this.repository = repository
  }
  async createCollection({ collection_id, resource_id, user_id }) { 
    if (!collection_id || !resource_id || !user_id) { 
      throw new ValidationError('collection_id, user_id, resource_id 均为必填')
    }
    const client = await this.pool.connect()
    await client.query('BEGIN')
    try {
      const row = await this.repository.getBalance(client, user_id)
      if (!row) { 
        throw new NotFoundError('用户不存在')
      }
      if (Number(row.balance) < 10) { 
        throw new InsufficientBalanceError()
      }
      const effectRow = await this.repository.insertItem(client, collection_id, resource_id)
      if (effectRow === 0) { 
        return { success: true, message: 'Already collected, no charge' }
      }
      await this.repository.deduct(client, user_id, 10)
      await client.query('COMMIT')
      return {
        success: true,
        message: 'Collection created successfully'
      }
    } catch (err) {
      await client.query('ROLLBACK')
      throw err
    } finally { 
      await client.release()
    }
  }
}