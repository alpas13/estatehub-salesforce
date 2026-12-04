import { LightningElement, api, wire } from "lwc";
import basePath from "@salesforce/community/basePath";
import getGuideBySlug from "@salesforce/apex/ManagedContentController.getGuideBySlug";

const SITE_ROOT = basePath.replace(/\/+$/, "");
const DATE_FORMAT = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "UTC"
});

export default class EstateGuidePost extends LightningElement {
  @api slug;
  // Empty string, not undefined: an undefined param keeps the Apex wire from firing.
  @api channelId = "";

  guide;
  notFound = false;
  hasError = false;
  loaded = false;

  guidesHref = `${SITE_ROOT}/guides`;

  @wire(getGuideBySlug, { slug: "$slug", channelId: "$channelId" })
  wiredGuide({ data, error }) {
    if (error) {
      this.hasError = true;
      this.loaded = true;
    } else if (data) {
      this.guide = data;
      this.notFound = false;
      this.hasError = false;
      this.loaded = true;
    } else if (data === null) {
      // An unknown slug is a normal outcome, not a failure.
      this.notFound = true;
      this.loaded = true;
    }
  }

  get isLoading() {
    return !this.loaded;
  }

  get showPost() {
    return (
      this.loaded && !this.hasError && !this.notFound && Boolean(this.guide)
    );
  }

  get metaLine() {
    const date = this.guide.publishDate
      ? DATE_FORMAT.format(new Date(this.guide.publishDate))
      : "";
    return `${date} · ${this.guide.readingTime} min read`;
  }
}
