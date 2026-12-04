/**
 * @description Thin @AuraEnabled entry point for LWC. Delegates to PropertyService.
 * Public catalog search is served by searchCatalog (guest-safe cacheable Apex).
 */
public with sharing class PropertyController {
  private static final PropertyService service = new PropertyService();

  @AuraEnabled(cacheable=true)
  public static List<PropertyCardDTO> getFeatured(Integer limitSize) {
    return service.getFeatured(limitSize);
  }

  @AuraEnabled(cacheable=true)
  public static PropertyDetailDTO getBySlug(String slug) {
    return service.getBySlug(slug);
  }

  @AuraEnabled(cacheable=true)
  public static CatalogPage searchCatalog(
    String filtersJson,
    Integer pageSize,
    Integer offset
  ) {
    CatalogFilters filters = String.isBlank(filtersJson)
      ? new CatalogFilters()
      : (CatalogFilters) JSON.deserialize(filtersJson, CatalogFilters.class);
    return service.searchCatalog(filters, pageSize, offset);
  }

  @AuraEnabled(cacheable=true)
  public static CatalogFacets getCatalogFacets() {
    return service.getCatalogFacets();
  }
}
