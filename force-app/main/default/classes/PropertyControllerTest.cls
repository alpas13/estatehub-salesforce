@isTest
private class PropertyControllerTest {
  @isTest
  static void getBySlug_existing_returnsDetail() {
    Property__c p = TestDataFactory.buildProperty(true, 'Available');
    p.Title__c = 'Sea View Flat';
    insert p; // trigger assigns slug
    String slug = [SELECT Slug__c FROM Property__c WHERE Id = :p.Id].Slug__c;

    Test.startTest();
    PropertyDetailDTO dto = PropertyController.getBySlug(slug);
    Test.stopTest();

    System.assertNotEquals(null, dto, 'Existing slug must resolve');
    System.assertEquals('Sea View Flat', dto.title, 'Title must match');
    System.assertEquals(slug, dto.slug, 'Slug must round-trip');
  }

  @isTest
  static void getBySlug_unknown_returnsNull() {
    Test.startTest();
    PropertyDetailDTO dto = PropertyController.getBySlug('no-such-slug-xyz');
    Test.stopTest();
    System.assertEquals(null, dto, 'Unknown slug must return null, not throw');
  }

  @isTest
  static void getFeatured_returnsList() {
    insert TestDataFactory.buildProperties(4, true, 'Available');
    Test.startTest();
    List<PropertyCardDTO> cards = PropertyController.getFeatured(10);
    Test.stopTest();
    System.assertEquals(
      4,
      cards.size(),
      'All featured available cards returned'
    );
  }
}
