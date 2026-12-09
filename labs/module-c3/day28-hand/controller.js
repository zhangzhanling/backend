import CollectionService from './service.js'

class CollectionController { 
  constructor(pool, repository) { 
    this.collectionService = new CollectionService(pool, repository)
  }
  createCollection({ user_id, collection_id, resource_id }) { 
    return this.collectionService.createCollection({ user_id, collection_id, resource_id })
  }
}

export default CollectionController