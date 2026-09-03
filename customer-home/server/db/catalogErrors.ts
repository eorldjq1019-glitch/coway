export class CatalogUnavailableError extends Error {
  code = "CATALOG_UNAVAILABLE";

  constructor(message = "CATALOG_UNAVAILABLE") {
    super(message);
    this.name = "CatalogUnavailableError";
  }
}

