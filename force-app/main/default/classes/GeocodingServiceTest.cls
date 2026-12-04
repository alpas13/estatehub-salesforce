@isTest
private class GeocodingServiceTest {
  private static Property__c makeProp() {
    Property__c p = TestDataFactory.buildGeocodableProperty();
    insert p;
    return p;
  }

  @isTest
  static void geocodeOne_success_writesCoordinates() {
    Property__c p = makeProp();
    NominatimMock mock = new NominatimMock(
      200,
      '[{"lat":"52.52","lon":"13.405"}]'
    );
    Test.setMock(HttpCalloutMock.class, mock);

    Test.startTest();
    Boolean changed = GeocodingService.geocodeOne(p.Id);
    Test.stopTest();

    System.assertEquals(true, changed, 'First geocode must write coordinates');
    System.assertEquals(1, mock.calls, 'Exactly one callout expected');

    Property__c reloaded = [
      SELECT Location__Latitude__s, Location__Longitude__s, Geocoded_Address__c
      FROM Property__c
      WHERE Id = :p.Id
    ];
    System.assertEquals(
      52.52,
      reloaded.Location__Latitude__s,
      'Latitude written'
    );
    System.assertEquals(
      13.405,
      reloaded.Location__Longitude__s,
      'Longitude written'
    );
    System.assertNotEquals(
      null,
      reloaded.Geocoded_Address__c,
      'Cache field populated'
    );
  }

  @isTest
  static void geocodeOne_unchangedAddress_skipsCallout() {
    Property__c p = makeProp();
    // Pre-populate the cache exactly as the service builds it.
    p.Location__Latitude__s = 52.52;
    p.Location__Longitude__s = 13.405;
    p.Geocoded_Address__c = 'Main St 1, Berlin, Germany';
    update p;

    // Provider stub that fails the test if it is ever reached.
    GeocodingService.provider = new ThrowingProvider();

    Test.startTest();
    Boolean changed = GeocodingService.geocodeOne(p.Id);
    Test.stopTest();

    System.assertEquals(false, changed, 'Unchanged address must be skipped');
  }

  @isTest
  static void geocodeOne_httpError_throws() {
    Property__c p = makeProp();
    Test.setMock(HttpCalloutMock.class, new NominatimMock(500, 'error'));

    Test.startTest();
    try {
      GeocodingService.geocodeOne(p.Id);
      System.assert(false, 'HTTP 500 must throw');
    } catch (CalloutException e) {
      System.assert(e.getMessage().contains('500'), 'Message names the status');
    }
    Test.stopTest();
  }

  @isTest
  static void geocodeOne_timeout_throws() {
    Property__c p = makeProp();
    Test.setMock(HttpCalloutMock.class, NominatimMock.timeout());

    Test.startTest();
    try {
      GeocodingService.geocodeOne(p.Id);
      System.assert(false, 'Timeout must surface as an exception');
    } catch (CalloutException e) {
      System.assert(
        e.getMessage().containsIgnoreCase('timed out'),
        'Timeout surfaced'
      );
    }
    Test.stopTest();
  }

  // Must never be invoked: reaching it means the cache check failed.
  private class ThrowingProvider implements GeocodingProvider {
    public GeocodingService.GeoPoint geocode(String address) {
      System.assert(
        false,
        'Provider must NOT be called when address is unchanged'
      );
      return null;
    }
  }
}
