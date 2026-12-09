class CollectionRepository { 
  constructor() { 

  }
  async getBalance(client, user_id) { 
    const { rows } = await client.query('SELECT balance FROM exp_account WHERE id = $1', [user_id])
    return rows[0]
  } 
  async deduct(client, user_id, amount) { 
    const { row } = await client.query('UPDATE exp_account SET balance = balance - $1 WHERE id = $2', [amount, user_id])
    return row
  }
  async insertItem(client, collection_id, resource_id) { 
    const { rowCount } = await client.query('INSERT INTO collection_item (collection_id, resource_id) VALUES ($1, $2) ON CONFLICT (collection_id, resource_id) DO NOTHING', [collection_id, resource_id])
    return rowCount
  }
}

export default CollectionRepository