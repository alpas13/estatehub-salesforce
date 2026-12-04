import { LightningElement, wire } from "lwc";
import getMyRequests from "@salesforce/apex/PortalController.getMyRequests";
import { refreshApex } from "@salesforce/apex";

// Status -> badge modifier, per the design system status map.
const STATUS_CLASS = {
  New: "estate-badge_info",
  Contacted: "estate-badge_warning",
  Scheduled: "estate-badge_warning",
  Completed: "estate-badge_success",
  Cancelled: "estate-badge_neutral"
};

export default class EstatePortalMyRequests extends LightningElement {
  rows = [];
  hasError = false;
  loaded = false;
  revalidated = false;

  @wire(getMyRequests)
  wired(result) {
    const { data, error } = result;
    if (data) {
      this.rows = data.map((r) => ({
        ...r,
        detailUrl: `/property/${r.propertySlug}`,
        statusClass: `estate-badge ${
          STATUS_CLASS[r.status] || "estate-badge_neutral"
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
