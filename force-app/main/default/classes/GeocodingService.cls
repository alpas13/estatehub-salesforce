/**
 * @description Orchestrates on-demand geocoding of ONE property.
 * Cache is mandatory: skip the callout if the address is unchanged.
 * Single record, on-demand — never from a trigger, never in bulk.
 */
public with sharing class GeocodingService {
  public class GeoPoint {
    public Double latitude;
    public Double longitude;
    public GeoPoint(Double lat, Double lon) {
      this.latitude = lat;
      this.longitude = lon;
    }
  }

  // Swappable provider; @TestVisible so tests can inject a fake.
  @TestVisible
  private static GeocodingProvider provider = new NominatimProvider();

  public static Geocoding_Setting__mdt config() {
    return Geocoding_Setting__mdt.getInstance('Default');
  }

  /**
   * @return true if coordinates were (re)written; false if skipped by cache.
   */
  public static Boolean geocodeOne(Id recordId) {
    Property__c p = [
      SELECT
        Id,
        Address_Street__c,
        Address_City__c,
        Address_Postal_Code__c,
        Address_Country__c,
        Location__Latitude__s,
        Location__Longitude__s,
        Geocoded_Address__c
      FROM Property__c
      WHERE Id = :recordId
      WITH USER_MODE
      LIMIT 1
    ];
    String address = buildAddress(p);
    if (String.isBlank(address)) {
      throw new CalloutException('Property has no address to geocode');
    }
    // Cache: unchanged address + existing coordinates -> skip the callout.
    if (
      p.Location__Latitude__s != null && address.equals(p.Geocoded_Address__c)
    ) {
      return false;
    }
    GeoPoint point = provider.geocode(address);
    if (point == null) {
      throw new CalloutException('No geocoding match for: ' + address);
    }
    p.Location__Latitude__s = point.latitude;
    p.Location__Longitude__s = point.longitude;
    p.Geocoded_Address__c = address;
    update as user p;
    return true;
  }

  private static String buildAddress(Property__c p) {
    List<String> parts = new List<String>();
    for (
      String v : new List<String>{
        p.Address_Street__c,
        p.Address_Postal_Code__c,
        p.Address_City__c,
        p.Address_Country__c
      }
    ) {
      if (String.isNotBlank(v)) {
        parts.add(v);
      }
    }
    return String.join(parts, ', ');
  }
}
