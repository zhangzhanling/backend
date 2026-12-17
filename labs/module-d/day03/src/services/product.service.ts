import { ProductRepository, type ProductRow } from "../repositories/product.repository";
import { errors } from "../errors";
import type { CreateProductInput, UpdateProductInput } from "../schemas/product.schema";

export class ProductService {
  constructor(private readonly repo = new ProductRepository()) {}

  create(input: CreateProductInput): ProductRow {
    return this.repo.create(input);
  }

  update(id: number, input: UpdateProductInput): ProductRow {
    const row = this.repo.update(id, input);
    if (!row) throw errors.notFound(`商品 #${id}`);
    return row;
  }

  getById(id: number): ProductRow {
    const row = this.repo.findById(id);
    if (!row) throw errors.notFound(`商品 #${id}`);
    return row;
  }

  listKeyset(afterId: number | undefined, limit: number) {
    return this.repo.listKeyset({ afterId, limit });
  }
}
