@isTest
private class CatalogAvailabilityTest {
  @isTest
  static void catalogExcludesNonAvailable() {
    // 2 Available + 2 non-Available, queried with no filters
    List<Property__c> seed = new List<Property__c>();
    seed.addAll(TestDataFactory.buildProperties(2, false, 'Available'));
    seed.addAll(TestDataFactory.buildProperties(2, false, 'Draft'));
    insert seed;

    Test.startTest();
    CatalogPage page = new PropertyService()
      .searchCatalog(new CatalogFilters(), 12, 0);
    Test.stopTest();

    // The catalog query itself constrains to Available, so non-Available
    // never reaches the page regardless of sharing or filters.
    System.assertEquals(2, page.totalCount, 'Only Available rows are counted');
    System.assertEquals(
      2,
      page.cards.size(),
      'Only Available rows are returned'
    );
    for (PropertyCardDTO card : page.cards) {
      System.assertEquals(
        'Available',
        card.status,
        'Non-Available must never appear'
      );
    }
  }
}
