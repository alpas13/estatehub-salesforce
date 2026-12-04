import { LightningElement, wire } from "lwc";
import getMyOffers from "@salesforce/apex/PortalController.getMyOffers";
import { refreshApex } from "@salesforce/apex";

// Status -> badge modifier, per the design system status map.
const STATUS_CLASS = {
  Submitted: "estate-badge_info",
  "Under Review": "estate-badge_warning",
  Accepted: "estate-badge_success",
  Rejected: "estate-badge_neutral",
  Withdrawn: "estate-badge_neutral"
};

export default class EstatePortalMyOffers extends LightningElement {
  rows = [];
  hasError = false;
  loaded = false;
  revalidated = false;

  @wire(getMyOffers)
  wired(result) {
    const { data, error } = result;
    if (data) {
      this.rows = data.map((o) => ({
        ...o,
        detailUrl: `/property/${o.propertySlug}`,
        statusClass: `estate-badge ${
          STATUS_CLASS[o.status] || "estate-badge_neutral"
        }`
      }));
      this.loaded = true;
      // Stale-while-revalidate: the cached result survives client-side navigation.
      if (!this.revalidated) {
        this.revalidated = true;
        refreshApex(result);
      }
    } else if (error) {
      this.hasError = true;
      this.loaded = true;
    }
  }

  get isEmpty() {
    return this.loaded && !this.hasError && this.rows.length === 0;
  }
}
