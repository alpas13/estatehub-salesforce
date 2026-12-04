/**
 * @description Selector layer for Property__c. All SOQL for this object lives here.
 * Runs in user mode (WITH USER_MODE) so record sharing and object/field permissions (CRUD/FLS) are enforced.
 */
public with sharing class PropertySelector {
  /** @description Featured, available properties for the home page (bulk-safe single query). */
  public List<Property__c> selectFeatured(Integer limitSize) {
    Integer safeLimit = (limitSize == null || limitSize <= 0) ? 6 : limitSize;
    return [
      SELECT
        Id,
        Name,
        Title__c,
        Slug__c,
        Price__c,
        Property_Type__c,
        Deal_Type__c,
        Bedrooms__c,
        Bathrooms__c,
        Area_sqm__c,
        Address_City__c,
        Featured__c,
        Status__c
      FROM Property__c
      WHERE Featured__c = TRUE AND Status__c = 'Available'
      WITH USER_MODE
      ORDER BY Listing_Date__c DESC NULLS LAST
      LIMIT :safeLimit
    ];
  }

  /** @description Full detail record resolved by human-readable slug. Null-safe. */
  public Property__c selectBySlug(String slug) {
    if (String.isBlank(slug)) {
      return null;
    }
    List<Property__c> rows = [
      SELECT
        Id,
        Name,
        Title__c,
        Slug__c,
        Description__c,
        Price__c,
        Property_Type__c,
        Deal_Type__c,
        Status__c,
        Bedrooms__c,
        Bathrooms__c,
        Area_sqm__c,
        Year_Built__c,
        Address_Street__c,
        Address_City__c,
        Address_Postal_Code__c,
        Address_Country__c,
        Location__Latitude__s,
        Location__Longitude__s,
        Agent__c
      FROM Property__c
      WHERE Slug__c = :slug
      WITH USER_MODE
      LIMIT 1
    ];
    return rows.isEmpty() ? null : rows[0];
  }

  /** @description Filter conditions shared by the catalog page query and its count. */
  private class CatalogCriteria {
    String whereClause;
    Map<String, Object> binds;
  }

  private CatalogCriteria buildCriteria(CatalogFilters f) {
    List<String> conditions = new List<String>{
      'Status__c = :statusAvailable'
    };
    Map<String, Object> binds = new Map<String, Object>{
      'statusAvailable' => 'Available'
    };

    if (f != null) {
      if (String.isNotBlank(f.dealType)) {
        conditions.add('Deal_Type__c = :dealType');
        binds.put('dealType', f.dealType);
      }
      if (String.isNotBlank(f.propertyType)) {
        conditions.add('Property_Type__c = :propertyType');
        binds.put('propertyType', f.propertyType);
      }
      if (String.isNotBlank(f.city)) {
        conditions.add('Address_City__c = :city');
        binds.put('city', f.city);
      }
      if (String.isNotBlank(f.keyword)) {
        // Bound, so quotes cannot alter the query; % and _ escaped so they match literally
        String term = f.keyword.trim()
          .left(100)
          .replace('\\', '\\\\')
          .replace('%', '\\%')
          .replace('_', '\\_');
        conditions.add(
          '(Title__c LIKE :keyword OR Address_City__c LIKE :keyword OR Address_Street__c LIKE :keyword)'
        );
        binds.put('keyword', '%' + term + '%');
      }
      if (f.priceMin != null) {
        conditions.add('Price__c >= :priceMin');
        binds.put('priceMin', f.priceMin);
      }
      if (f.priceMax != null) {
        conditions.add('Price__c <= :priceMax');
        binds.put('priceMax', f.priceMax);
      }
      if (f.bedrooms != null) {
        conditions.add('Bedrooms__c >= :bedrooms');
        binds.put('bedrooms', f.bedrooms);
      }
      if (f.areaMin != null) {
        conditions.add('Area_sqm__c >= :areaMin');
        binds.put('areaMin', f.areaMin);
      }
    }

    CatalogCriteria criteria = new CatalogCriteria();
    criteria.whereClause = String.join(conditions, ' AND ');
    criteria.binds = binds;
    return criteria;
  }

  /** @description Total number of properties matching the filters (user mode). */
  public Integer countCatalog(CatalogFilters f) {
    CatalogCriteria criteria = buildCriteria(f);
    String soql =
      'SELECT COUNT() ' +
      'FROM Property__c ' +
      'WHERE ' +
      criteria.whereClause;
    return Database.countQueryWithBinds(
      soql,
      criteria.binds,
      AccessLevel.USER_MODE
    );
  }

  /**
   * @description Public catalog page. Builds dynamic SOQL from the active filters, runs in user
   * mode (sharing + CRUD/FLS enforced, so guests get only shared Available records), ordered by
   * listing date. Fetches one extra row so the caller can tell whether another page remains.
   */
  public List<Property__c> selectCatalog(
    CatalogFilters f,
    Integer pageSize,
    Integer offset
  ) {
    CatalogCriteria criteria = buildCriteria(f);
    Integer safeSize = (pageSize == null ||
      pageSize <= 0)
      ? 12
      : Math.min(pageSize, 50);
    Integer safeOffset = (offset == null || offset < 0) ? 0 : offset;

    String soql =
      'SELECT Id, Slug__c, Title__c, Price__c, Property_Type__c, Deal_Type__c, ' +
      'Bedrooms__c, Bathrooms__c, Area_sqm__c, Address_City__c, Featured__c, Status__c ' +
      'FROM Property__c ' +
      'WHERE ' +
      criteria.whereClause +
      ' ' +
      'ORDER BY Listing_Date__c DESC NULLS LAST ' +
      'LIMIT ' +
      (safeSize + 1) +
      ' OFFSET ' +
      safeOffset;

    return Database.queryWithBinds(soql, criteria.binds, AccessLevel.USER_MODE);
  }

  /**
   * @description Distinct cities that currently have Available properties (user mode).
   * Data-driven so the City filter offers only cities with results.
   */
  public List<String> selectAvailableCities() {
    List<String> cities = new List<String>();
    for (AggregateResult ar : [
      SELECT Address_City__c cityName
      FROM Property__c
      WHERE Status__c = 'Available' AND Address_City__c != NULL
      WITH USER_MODE
      GROUP BY Address_City__c
      ORDER BY Address_City__c
    ]) {
      cities.add((String) ar.get('cityName'));
    }
    return cities;
  }

  /**
   * @description Deal and property type values used by Available properties (user mode).
   * One grouped query feeds both filters, so they never offer a value without results.
   */
  public Map<String, Set<String>> selectAvailableTypeValues() {
    Map<String, Set<String>> used = new Map<String, Set<String>>{
      'dealType' => new Set<String>(),
      'propertyType' => new Set<String>()
    };
    for (AggregateResult ar : [
      SELECT Deal_Type__c dealType, Property_Type__c propertyType
      FROM Property__c
      WHERE Status__c = 'Available'
      WITH USER_MODE
      GROUP BY Deal_Type__c, Property_Type__c
    ]) {
      used.get('dealType').add((String) ar.get('dealType'));
      used.get('propertyType').add((String) ar.get('propertyType'));
    }
    return used;
  }

  /**
   * @description Cover image (Is_Cover__c = true) for each of the given properties.
   * Bulk-safe: one query for the whole set, never one per record. User mode enforces
   * sharing and CRUD/FLS, so guests only see covers of records shared with them.
   */
  public Map<Id, Property_Image__c> selectCoversByProperty(
    Set<Id> propertyIds
  ) {
    Map<Id, Property_Image__c> covers = new Map<Id, Property_Image__c>();
    if (propertyIds == null || propertyIds.isEmpty()) {
      return covers;
    }
    for (Property_Image__c img : [
      SELECT Property__c, Asset_Key__c, Alt_Text__c
      FROM Property_Image__c
      WHERE Property__c IN :propertyIds AND Is_Cover__c = TRUE
      WITH USER_MODE
    ]) {
      covers.put(img.Property__c, img); // exactly one cover per property, guaranteed by the cover invariant
    }
    return covers;
  }

  /** @description Card-level fields for an explicit set of properties (bulk-safe single query). */
  public List<Property__c> selectByIds(List<Id> ids) {
    if (ids == null || ids.isEmpty()) {
      return new List<Property__c>();
    }
    return [
      SELECT
        Id,
        Name,
        Title__c,
        Slug__c,
        Price__c,
        Property_Type__c,
        Deal_Type__c,
        Bedrooms__c,
        Bathrooms__c,
        Area_sqm__c,
        Address_City__c,
        Featured__c,
        Status__c
      FROM Property__c
      WHERE Id IN :ids
      WITH USER_MODE
      ORDER BY Title__c
    ];
  }
}
