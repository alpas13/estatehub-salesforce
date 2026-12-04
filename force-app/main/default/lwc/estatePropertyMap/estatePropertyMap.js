import { LightningElement, api } from "lwc";

/**
 * Presentation-only map for a single property.
 * Coordinates are supplied by the parent component — no Apex calls here.
 */
export default class EstatePropertyMap extends LightningElement {
  @api latitude;
  @api longitude;
  @api title;
  @api addressText;

  get hasCoordinates() {
    const lat = Number(this.latitude);
    const lon = Number(this.longitude);
    return (
      this.latitude != null &&
      this.longitude != null &&
      !Number.isNaN(lat) &&
      !Number.isNaN(lon)
    );
  }

  get mapMarkers() {
    if (!this.hasCoordinates) {
      return [];
    }
    return [
      {
        location: {
          Latitude: Number(this.latitude),
          Longitude: Number(this.longitude)
        },
        title: this.title,
        description: this.addressText
      }
    ];
  }
}
