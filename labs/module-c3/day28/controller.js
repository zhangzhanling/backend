import CollectionService from './service.js';

class CollectionController {
  constructor(pool, repository) {
    this.collectionService = new CollectionService(pool, repository);
  }

  async createCollection(collection_id, user_id, resource_id) {
    return this.collectionService.createCollection(collection_id, user_id, resource_id);
  }
}
export default CollectionController;