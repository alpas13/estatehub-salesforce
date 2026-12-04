@isTest
private class PropertySelectorTest {
  @TestSetup
  static void setup() {
    List<Property__c> data = new List<Property__c>();
    data.addAll(TestDataFactory.buildProperties(3, true, 'Available')); // featured + available
    data.addAll(TestDataFactory.buildProperties(2, false, 'Available')); // not featured
    data.addAll(TestDataFactory.buildProperties(1, true, 'Draft')); // featured but not available
    insert data;
  }

  @isTest
  static void selectFeatured_returnsOnlyFeaturedAvailable() {
    Test.startTest();
    List<Property__c> result = new PropertySelector().selectFeatured(10);
    Test.stopTest();

    System.assertEquals(
      3,
      result.size(),
      'Only featured + Available must be returned'
    );
    for (Property__c p : result) {
      System.assertEquals(true, p.Featured__c, 'Every row must be featured');
      System.assertEquals(
        'Available',
        p.Status__c,
        'Every row must be Available'
      );
    }
  }

  @isTest
  static void selectBySlug_blank_returnsNull() {
    Test.startTest();
    Property__c p = new PropertySelector().selectBySlug('');
    Test.stopTest();
    System.assertEquals(null, p, 'Blank slug must return null');
  }
}
