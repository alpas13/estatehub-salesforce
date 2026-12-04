import { LightningElement, api, wire } from "lwc";
import basePath from "@salesforce/community/basePath";
import getGuides from "@salesforce/apex/ManagedContentController.getGuides";

const SITE_ROOT = basePath.replace(/\/+$/, "");

export default class EstateGuideList extends LightningElement {
  // Empty string, not undefined: an undefined param keeps the Apex wire from firing.
  @api channelId = "";
  @api pageSize = 9;
  @api title = "Buyer's guides";
  @api subtitle = "Tips for searching, viewing and making offers.";

  // "1" on the guides page; "2" when the list is a teaser under another page's h1
  @api headingLevel = "1";
  @api showAllLink = false;

  allGuidesHref = `${SITE_ROOT}/guides`;

  get isTopLevel() {
    return String(this.headingLevel) !== "2";
  }

  guides = [];
  hasError = false;
  loaded = false;

  @wire(getGuides, { channelId: "$channelId", pageSize: "$pageSize" })
  wiredGuides({ data, error }) {
    if (data) {
      this.guides = data.map((g) => ({
        ...g,
        href: `${SITE_ROOT}/guides/${g.slug}`
      }));
      this.hasError = false;
      this.loaded = true;
    } else if (error) {
      this.hasError = true;
      this.loaded = true;
    }
  }

  get isLoading() {
    return !this.loaded;
  }

  get isEmpty() {
    return this.loaded && !this.hasError && this.guides.length === 0;
  }

  get hasGuides() {
    return this.loaded && !this.hasError && this.guides.length > 0;
  }

  // The link navigates natively; the event lets a host page react as well.
  handleSelect(event) {
    const slug = event.currentTarget.dataset.slug;
    this.dispatchEvent(
      new CustomEvent("select", {
        detail: { slug },
        bubbles: true,
        composed: true
      })
    );
  }
}
