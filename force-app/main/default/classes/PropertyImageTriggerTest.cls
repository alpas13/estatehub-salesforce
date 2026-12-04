@isTest
private class PropertyImageTriggerTest {
  @isTest
  static void enforcesSingleCoverOnBulkInsert() {
    Property__c p = TestDataFactory.buildProperty(false, 'Available');
    insert p;

    List<Property_Image__c> imgs = new List<Property_Image__c>();
    for (Integer i = 0; i < 5; i++) {
      imgs.add(
        new Property_Image__c(
          Property__c = p.Id,
          Asset_Key__c = 'img' + i,
          Sort_Order__c = i,
          Is_Cover__c = true // all flagged as cover -> conflict
        )
      );
    }
    Test.startTest();
    insert imgs;
    Test.stopTest();

    Integer covers = [
      SELECT COUNT()
      FROM Property_Image__c
      WHERE Property__c = :p.Id AND Is_Cover__c = TRUE
    ];
    System.assertEquals(1, covers, 'Exactly one cover must remain');
  }

  @isTest
  static void assignsCoverWhenNoneFlagged() {
    Property__c p = TestDataFactory.buildProperty(false, 'Available');
    insert p;

    insert new List<Property_Image__c>{
      new Property_Image__c(
        Property__c = p.Id,
        Asset_Key__c = 'a',
        Sort_Order__c = 2,
        Is_Cover__c = false
      ),
      new Property_Image__c(
        Property__c = p.Id,
        Asset_Key__c = 'b',
        Sort_Order__c = 1,
        Is_Cover__c = false
      )
    };

    Integer covers = [
      SELECT COUNT()
      FROM Property_Image__c
      WHERE Property__c = :p.Id AND Is_Cover__c = TRUE
    ];
    System.assertEquals(1, covers, 'Fallback must set exactly one cover');
  }
}
