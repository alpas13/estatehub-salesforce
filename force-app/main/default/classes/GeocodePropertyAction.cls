/**
 * @description On-demand entry point for geocoding ONE property record.
 * Not @AuraEnabled(cacheable) — performs a callout and DML.
 */
public with sharing class GeocodePropertyAction {
  @AuraEnabled
  public static Boolean geocode(Id recordId) {
    try {
      return GeocodingService.geocodeOne(recordId);
    } catch (Exception e) {
      throw new AuraHandledException(e.getMessage());
    }
  }
}
