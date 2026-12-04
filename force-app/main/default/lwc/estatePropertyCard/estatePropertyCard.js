import { LightningElement, api } from "lwc";

const DEAL_TYPE_RENT = "Rent";
const PHONE_QUERY = "(max-width: 599px)";

function countLabel(count, one, other = one) {
  if (count == null) return null;

  return `${count} ${count === 1 ? one : other}`;
}

export default class EstatePropertyCard extends LightningElement {
  @api property; // PropertyCardDTO
  @api variant = "grid";
  @api showFavorite = false;
  @api favoriteState = false;
  imageFailed = false;

  isPhone = false;

  connectedCallback() {
    // Only the list row changes its favorite button on phones; grid cards skip the listener
    if (this.variant !== "list") return;
    this.phoneQuery = window.matchMedia(PHONE_QUERY);
    this.isPhone = this.phoneQuery.matches;
    this.handlePhoneChange = (event) => {
      this.isPhone = event.matches;
    };
    this.phoneQuery.addEventListener("change", this.handlePhoneChange);
  }

  disconnectedCallback() {
    this.phoneQuery?.removeEventListener("change", this.handlePhoneChange);
  }

  get detailUrl() {
    return `/property/${this.property?.slug}`;
  }

  get metaLine() {
    const p = this.property || {};
    return [
      p.propertyType,
      countLabel(p.bedrooms, "bed", "beds"),
      countLabel(p.bathrooms, "bath", "baths"),
      countLabel(p.areaSqm, "m²")
    ]
      .filter(Boolean)
      .join(" · ");
  }

  get coverUrl() {
    const key = this.property?.coverAssetKey;
    if (!key) {
      return null;
    }
    // Asset key is either a static resource path or an absolute URL to an external image host.
    return key.startsWith("https://") ? key : `/sfsites/c/resource/${key}`;
  }

  get coverAltText() {
    return this.property?.coverAlt || this.property?.title || "Property photo";
  }

  get isRent() {
    return this.property?.dealType === DEAL_TYPE_RENT;
  }

  get showBadge() {
    return Boolean(this.property?.featured) && this.variant !== "list";
  }

  get cardClass() {
    return this.variant === "list"
      ? "estate-card estate-card--list"
      : "estate-card";
  }

  get favoriteVariant() {
    return this.variant === "list" && !this.isPhone ? "inline" : "icon";
  }

  get showImage() {
    return Boolean(this.coverUrl) && !this.imageFailed;
  }

  handleImageError() {
    // A missing or unreachable photo falls back to the media placeholder
    this.imageFailed = true;
  }
}
