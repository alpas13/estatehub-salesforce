import { LightningElement, wire } from "lwc";
import getDashboardSummary from "@salesforce/apex/PortalController.getDashboardSummary";
import { refreshApex } from "@salesforce/apex";

export default class EstatePortalDashboard extends LightningElement {
  summary;
  hasError = false;
  loaded = false;
  revalidated = false;

  @wire(getDashboardSummary)
  wired(result) {
    const { data, error } = result;
    if (data) {
      this.summary = data;
      this.loaded = true;
      if (!this.revalidated) {
        this.revalidated = true;
        refreshApex(result);
      }
    } else if (error) {
      this.hasError = true;
      this.loaded = true;
    }
  }

  // Skeleton until the single wire resolves; also drives aria-busy.
  get isLoading() {
    return !this.loaded;
  }

  get isEmpty() {
    const s = this.summary;
    return (
      this.loaded &&
      s &&
      s.favorites === 0 &&
      s.activeRequests === 0 &&
      s.offers === 0
    );
  }

  get showTiles() {
    return this.loaded && !this.hasError && !this.isEmpty;
  }

  // Each tile needs "<number> <noun>" for screen readers, not a bare number.
  get favoritesLabel() {
    return `${this.summary ? this.summary.favorites : 0} saved favorites`;
  }

  get requestsLabel() {
    return `${this.summary ? this.summary.activeRequests : 0} active viewing requests`;
  }

  get offersLabel() {
    return `${this.summary ? this.summary.offers : 0} offers submitted`;
  }
}
