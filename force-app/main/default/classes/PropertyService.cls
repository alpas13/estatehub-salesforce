/**
 * @description Service layer: business logic + DTO shaping for Property__c.
 * Catalog search is served by searchCatalog (dynamic SOQL in user mode).
 */
public with sharing class PropertyService {
  private final PropertySelector selector = new PropertySelector();

  public List<PropertyCardDTO> getFeatured(Integer limitSize) {
    return toCardsWithCover(selector.selectFeatured(limitSize));
  }

  public PropertyDetailDTO getBySlug(String slug) {
    Property__c p = selector.selectBySlug(slug);
    return p == null ? null : toDetail(p);
  }

  public List<PropertyCardDTO> getByIds(List<Id> ids) {
    return toCardsWithCover(selector.selectByIds(ids));
  }

  private PropertyCardDTO toCard(Property__c p) {
    PropertyCardDTO d = new PropertyCardDTO();
    d.id = p.Id;
    d.slug = p.Slug__c;
    d.title = p.Title__c;
    d.price = p.Price__c;
    d.currencyIso = UserInfo.getDefaultCurrency();
    d.propertyType = p.Property_Type__c;
    d.dealType = p.Deal_Type__c;
    d.bedrooms = p.Bedrooms__c;
    d.bathrooms = p.Bathrooms__c;
    d.areaSqm = p.Area_sqm__c;
    d.city = p.Address_City__c;
    d.featured = p.Featured__c;
    d.status = p.Status__c;
    return d;
  }

  private List<PropertyCardDTO> toCardsWithCover(List<Property__c> rows) {
    Map<Id, Property_Image__c> covers = selector.selectCoversByProperty(
      new Map<Id, Property__c>(rows).keySet()
    );
    List<PropertyCardDTO> out = new List<PropertyCardDTO>();
    for (Property__c p : rows) {
      PropertyCardDTO d = toCard(p);
      Property_Image__c cover = covers.get(p.Id);
      if (cover != null) {
        d.coverAssetKey = cover.Asset_Key__c;
        d.coverAlt = cover.Alt_Text__c;
      }
      out.add(d);
    }
    return out;
  }

  private PropertyDetailDTO toDetail(Property__c p) {
    PropertyDetailDTO d = new PropertyDetailDTO();
    d.id = p.Id;
    d.slug = p.Slug__c;
    d.title = p.Title__c;
    d.descriptionRichText = p.Description__c;
    d.price = p.Price__c;
    d.currencyIso = UserInfo.getDefaultCurrency();
    d.propertyType = p.Property_Type__c;
    d.dealType = p.Deal_Type__c;
    d.status = p.Status__c;
    d.bedrooms = p.Bedrooms__c;
    d.bathrooms = p.Bathrooms__c;
    d.areaSqm = p.Area_sqm__c;
    d.yearBuilt = p.Year_Built__c;
    d.city = p.Address_City__c;
    d.street = p.Address_Street__c;
    d.postalCode = p.Address_Postal_Code__c;
    d.country = p.Address_Country__c;
    d.latitude = p.Location__Latitude__s;
    d.longitude = p.Location__Longitude__s;
    d.agentId = p.Agent__c;
    return d;
  }

  public CatalogPage searchCatalog(
    CatalogFilters filters,
    Integer pageSize,
    Integer offset
  ) {
    Integer safeSize = (pageSize == null ||
      pageSize <= 0)
      ? 12
      : Math.min(pageSize, 50);
    List<Property__c> rows = selector.selectCatalog(filters, safeSize, offset);

    CatalogPage page = new CatalogPage();
    page.hasMore = rows.size() > safeSize;
    if (page.hasMore) {
      rows.remove(rows.size() - 1); // drop the extra probe row
    }
    page.cards = toCardsWithCover(rows);
    page.totalCount = selector.countCatalog(filters);
    return page;
  }

  /**
   * @description Assistant search: maps LLM-derived criteria onto the catalog
   * filters, so the assistant and the catalog share one set of search rules.
   */
  public List<PropertyCardDTO> searchByCriteria(
    AssistantCriteria c,
    Integer maxResults
  ) {
    CatalogFilters f = new CatalogFilters();
    if (c != null) {
      f.dealType = c.dealType;
      f.propertyType = c.propertyType;
      f.city = c.city;
      f.priceMax = c.maxPrice;
      f.bedrooms = c.minBedrooms;
    }
    return searchCatalog(f, maxResults, 0).cards;
  }

  public CatalogFacets getCatalogFacets() {
    Map<String, Set<String>> used = selector.selectAvailableTypeValues();
    CatalogFacets facets = new CatalogFacets();
    facets.dealTypes = describePicklist(
      Property__c.Deal_Type__c.getDescribe(),
      used.get('dealType')
    );
    facets.propertyTypes = describePicklist(
      Property__c.Property_Type__c.getDescribe(),
      used.get('propertyType')
    );
    facets.cities = new List<PicklistOption>();
    for (String c : selector.selectAvailableCities()) {
      facets.cities.add(new PicklistOption(c, c));
    }
    return facets;
  }

  private List<PicklistOption> describePicklist(
    Schema.DescribeFieldResult dfr,
    Set<String> usedValues
  ) {
    List<PicklistOption> options = new List<PicklistOption>();
    for (Schema.PicklistEntry e : dfr.getPicklistValues()) {
      if (e.isActive() && usedValues.contains(e.getValue())) {
        options.add(new PicklistOption(e.getLabel(), e.getValue()));
      }
    }
    return options;
  }
}
