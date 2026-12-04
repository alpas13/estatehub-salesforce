@isTest
private class CatalogControllerTest {
  @isTest
  static void searchCatalog_returnsAvailablePage() {
    insert TestDataFactory.buildProperties(3, false, 'Available');

    Test.startTest();
    // Enter through the controller (JSON filters) rather than the service,
    // so the controller's deserialize + delegate path is exercised.
    CatalogPage page = PropertyController.searchCatalog('{}', 12, 0);
    Test.stopTest();

    System.assertEquals(3, page.totalCount, 'All Available rows are counted');
    System.assertEquals(
      3,
      page.cards.size(),
      'All Available rows are returned'
    );
  }

  @isTest
  static void searchCatalog_blankInput_usesDefaults() {
    insert TestDataFactory.buildProperties(1, false, 'Available');
    // Blank JSON and null paging exercise the defensive default branches.
    CatalogPage page = PropertyController.searchCatalog(null, null, null);
    System.assert(
      page.totalCount >= 1,
      'Blank filters fall back to a valid page'
    );
  }

  @isTest
  static void getCatalogFacets_returnsOptions() {
    insert TestDataFactory.buildProperties(2, false, 'Available');

    Test.startTest();
    CatalogFacets facets = PropertyController.getCatalogFacets();
    Test.stopTest();

    System.assertNotEquals(null, facets, 'Facets returned');
    System.assert(!facets.dealTypes.isEmpty(), 'Deal type options present');
    System.assert(
      !facets.cities.isEmpty(),
      'At least one Available city present'
    );
  }

  @isTest
  static void searchCatalog_appliesEachFilter() {
    // A single Available property matching every filter dimension
    insert TestDataFactory.buildProperties(1, false, 'Available');

    CatalogFilters f = new CatalogFilters();
    f.dealType = 'Sale';
    f.propertyType = 'Apartment';
    f.city = 'Berlin';
    f.priceMin = 1;
    f.priceMax = 1000000;
    f.bedrooms = 1;
    f.areaMin = 1;

    Test.startTest();
    CatalogPage page = PropertyController.searchCatalog(
      JSON.serialize(f),
      12,
      0
    );
    Test.stopTest();

    // Every filter branch runs and the matching property survives all of them.
    System.assertEquals(
      1,
      page.totalCount,
      'The property matching all filters is found'
    );
  }

  @isTest
  static void getCatalogFacets_offersOnlyValuesWithAvailableProperties() {
    List<Property__c> props = TestDataFactory.buildProperties(
      2,
      false,
      'Available'
    );
    Property__c draft = TestDataFactory.buildProperty(false, 'Draft');
    draft.Property_Type__c = 'House';
    draft.Deal_Type__c = 'Rent';
    props.add(draft);
    insert props;

    Test.startTest();
    CatalogFacets facets = PropertyController.getCatalogFacets();
    Test.stopTest();

    System.assertEquals(
      1,
      facets.propertyTypes.size(),
      'Only types with Available rows'
    );
    System.assertEquals(
      'Apartment',
      facets.propertyTypes[0].value,
      'Draft-only type is hidden'
    );
    System.assertEquals(
      1,
      facets.dealTypes.size(),
      'Only deal types with Available rows'
    );
    System.assertEquals(
      'Sale',
      facets.dealTypes[0].value,
      'Draft-only deal type is hidden'
    );
  }

  @isTest
  static void searchCatalog_keywordMatchesTitleCityOrStreet() {
    List<Property__c> props = TestDataFactory.buildProperties(
      3,
      false,
      'Available'
    );
    props[0].Title__c = 'Sunny loft by the river';
    props[1].Address_City__c = 'Munich';
    props[2].Address_Street__c = 'Maximilianstrasse 8';
    insert props;

    Test.startTest();
    Integer byTitle = countForKeyword('loft');
    Integer byCity = countForKeyword('munich');
    Integer byStreet = countForKeyword('Maximilian');
    Integer noMatch = countForKeyword('Hamburg');
    Test.stopTest();

    System.assertEquals(1, byTitle, 'Keyword matches the title');
    System.assertEquals(
      1,
      byCity,
      'Keyword matches the city, case-insensitively'
    );
    System.assertEquals(1, byStreet, 'Keyword matches the street');
    System.assertEquals(0, noMatch, 'Unknown keyword finds nothing');
  }

  @isTest
  static void searchCatalog_keywordWildcardsMatchLiterally() {
    insert TestDataFactory.buildProperties(3, false, 'Available');

    Test.startTest();
    Integer percent = countForKeyword('%');
    Integer underscore = countForKeyword('_');
    Test.stopTest();

    System.assertEquals(
      0,
      percent,
      '% in the input is a literal, not a wildcard'
    );
    System.assertEquals(
      0,
      underscore,
      '_ in the input is a literal, not a wildcard'
    );
  }

  private static Integer countForKeyword(String keyword) {
    CatalogFilters f = new CatalogFilters();
    f.keyword = keyword;
    return PropertyController.searchCatalog(JSON.serialize(f), 12, 0)
      .totalCount;
  }
}
