/**
 * @description Nominatim (OSM) implementation of GeocodingProvider.
 * Single GET via callout:Nominatim with a custom User-Agent. Keyless.
 * Bulk/autocomplete lookups are forbidden; this class geocodes ONE address.
 */
public with sharing class NominatimProvider implements GeocodingProvider {
  public GeocodingService.GeoPoint geocode(String address) {
    if (String.isBlank(address)) {
      return null;
    }
    Geocoding_Setting__mdt cfg = GeocodingService.config();
    HttpRequest req = new HttpRequest();
    req.setMethod('GET');
    req.setEndpoint(
      'callout:' +
        cfg.Named_Credential__c +
        '/search?format=json&limit=' +
        (cfg.Result_Limit__c == null
          ? 1
          : Integer.valueOf(cfg.Result_Limit__c)) +
        '&q=' +
        EncodingUtil.urlEncode(address, 'UTF-8')
    );
    // Custom User-Agent identifying the app — default headers are rejected.
    req.setHeader('User-Agent', cfg.User_Agent__c);
    req.setTimeout(
      cfg.Timeout_Ms__c == null ? 10000 : Integer.valueOf(cfg.Timeout_Ms__c)
    );

    HttpResponse res = new Http().send(req);
    if (res.getStatusCode() != 200) {
      throw new CalloutException(
        'Geocoder returned HTTP ' + res.getStatusCode()
      );
    }
    List<Object> rows = (List<Object>) JSON.deserializeUntyped(res.getBody());
    if (rows.isEmpty()) {
      return null;
    }
    Map<String, Object> first = (Map<String, Object>) rows[0];
    return new GeocodingService.GeoPoint(
      Double.valueOf(String.valueOf(first.get('lat'))),
      Double.valueOf(String.valueOf(first.get('lon')))
    );
  }
}
