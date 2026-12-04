@isTest
private class GeocodePropertyActionTest {
  private static Property__c makeProp() {
    Property__c p = TestDataFactory.buildGeocodableProperty();
    insert p;
    return p;
  }

  @isTest
  static void geocode_success_returnsTrue() {
    Property__c p = makeProp();
    Test.setMock(
      HttpCalloutMock.class,
      new NominatimMock(200, '[{"lat":"52.52","lon":"13.405"}]')
    );

    Test.startTest();
    Boolean changed = GeocodePropertyAction.geocode(p.Id);
    Test.stopTest();

    System.assertEquals(true, changed, 'Entry point must report a write');
  }

  @isTest
  static void geocode_failure_surfacesUserFacingException() {
    Property__c p = makeProp();
    Test.setMock(HttpCalloutMock.class, new NominatimMock(500, 'error'));

    Test.startTest();
    try {
      GeocodePropertyAction.geocode(p.Id);
      System.assert(false, 'A provider failure must not be swallowed');
    } catch (AuraHandledException e) {
      // The type is the contract: only AuraHandledException reaches the client
      // with a message intended for the user.
      System.assertNotEquals(null, e, 'Failure surfaced to the caller');
    }
    Test.stopTest();
  }
}
