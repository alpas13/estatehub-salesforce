/**
 * @description Abstraction over a geocoding provider. A different
 * provider/protocol is a new implementing class — service and UI stay unchanged.
 */
public interface GeocodingProvider {
  GeocodingService.GeoPoint geocode(String address);
}
