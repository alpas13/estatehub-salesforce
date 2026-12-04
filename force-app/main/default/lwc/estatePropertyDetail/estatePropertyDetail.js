import { LightningElement, api, wire } from "lwc";
import isGuest from "@salesforce/user/isGuest";
import getBySlug from "@salesforce/apex/PropertyController.getBySlug";
import getMyContactId from "@salesforce/apex/PortalController.getMyContactId";
import getMyFavoriteIds from "@salesforce/apex/FavoriteController.getMyFavoriteIds";
import LOCALE from "@salesforce/i18n/locale";

const DEAL_TYPE_RENT = "Rent";
const ACTION_BAR_INSET = "4.5rem";
const COMPACT_QUERY = "(max-width: 1023px)";

export default class EstatePropertyDetail extends LightningElement {
  /** Human-readable identifier taken from the page route. */
  @api slug;

  dto;
  favoriteState;
  notFound = false;
  hasError = false;
  errors;
  requestFormVisible = false;
  requestSubmitted = false;
  focusTarget;
  pendingFormFocus = false;
  pendingOfferFocus = false;
  myContactId;
  offerFormVisible = false;
  isCompact = false;

  @wire(getBySlug, { slug: "$slug" })
  wiredDetail({ data, error }) {
    if (error) {
      this.errors = error;
      this.hasError = true;
      this.dto = undefined;
      this.notFound = false;
    } else if (data === null) {
      // Unknown slug is an expected state, not a failure.
      this.notFound = true;
      this.dto = undefined;
      this.hasError = false;
    } else if (data) {
      this.dto = data;
      this.loadFavoriteState(data.id);
      this.notFound = false;
      this.hasError = false;
    }
  }

  connectedCallback() {
    // The mobile action bar is fixed to the viewport; the theme pads the page by this much
    document.documentElement.style.setProperty(
      "--estate-page-bottom-inset",
      ACTION_BAR_INSET
    );

    this.compactQuery = window.matchMedia(COMPACT_QUERY);
    this.isCompact = this.compactQuery.matches;
    this.handleCompactChange = (event) => {
      this.isCompact = event.matches;
    };
    this.compactQuery.addEventListener("change", this.handleCompactChange);

    // Guests have no contact and no access to the portal controller, so skip the call
    // entirely. No contact is an expected state, not a failure: the offer form then
    // renders its own sign-in prompt instead of the fields.
    if (isGuest) {
      return;
    }
    getMyContactId()
      .then((contactId) => {
        this.myContactId = contactId || undefined;
      })
      .catch(() => {
        this.myContactId = undefined;
      });
  }

  get isReady() {
    return !!this.dto;
  }

  get metaLine() {
    const d = this.dto || {};
    return [d.city, d.propertyType, d.dealType].filter(Boolean).join(" · ");
  }

  get addressLine() {
    const d = this.dto || {};
    return [d.street, d.postalCode, d.city, d.country]
      .filter(Boolean)
      .join(", ");
  }

  get propertySummary() {
    const dto = this.dto;
    if (!dto) {
      return "";
    }
    return dto.city ? `${dto.title} · ${dto.city}` : dto.title;
  }

  // The offer form shows the asking price next to the title, so the buyer sees what they bid against
  get offerSummary() {
    const dto = this.dto;
    if (!dto) {
      return "";
    }
    const price = new Intl.NumberFormat(LOCALE, {
      style: "currency",
      currency: dto.currencyIso,
      maximumFractionDigits: 0
    }).format(dto.price);
    return `${dto.title} · Listing ${price}`;
  }

  get isRent() {
    return this.dto?.dealType === DEAL_TYPE_RENT;
  }

  loadFavoriteState(propertyId) {
    if (isGuest) {
      return;
    }
    getMyFavoriteIds()
      .then((ids) => {
        this.favoriteState = ids.includes(propertyId);
      })
      .catch(() => {
        // Favorites are decoration: the page still works without the button state
        this.favoriteState = false;
      });
  }

  get showFavorite() {
    // The button reads its initial state once, so render it only after the state is known
    return !isGuest && this.favoriteState !== undefined;
  }

  get showRequestSection() {
    // An empty section still takes the column gap, so render it only with content
    return this.requestFormVisible || this.requestSubmitted;
  }

  get favoriteVariant() {
    // The mobile action bar has room for an icon only
    return this.isCompact ? "icon" : "text";
  }

  handleRequestOpen() {
    this.requestFormVisible = true;
    this.requestSubmitted = false;
    // The form appears below the fold; the child decides where focus lands.
    this.pendingFormFocus = true;
  }

  handleRequestCancel() {
    // Nothing new appeared on screen, so focus goes back to the control the
    // visitor used to open the form.
    this.requestFormVisible = false;
    this.focusTarget = '[data-testid="request-cta"]';
  }

  handleRequestSubmitted() {
    // The confirmation replaces the form, so focus moves to it.
    this.requestFormVisible = false;
    this.requestSubmitted = true;
    this.focusTarget = '[data-testid="request-confirmation"]';
  }

  handleOfferOpen() {
    this.offerFormVisible = true;
    // The form appears below the fold; the child decides where focus lands.
    this.pendingOfferFocus = true;
  }

  handleOfferCancel() {
    this.offerFormVisible = false;
    this.focusTarget = '[data-testid="offer-cta"]';
  }

  renderedCallback() {
    if (this.pendingFormFocus) {
      this.pendingFormFocus = false;
      const form = this.template.querySelector("c-estate-viewing-request-form");
      if (form) {
        form.focusFirstField();
      }
    }
    if (this.pendingOfferFocus) {
      this.pendingOfferFocus = false;
      const offerForm = this.template.querySelector("c-estate-offer-form");
      if (offerForm) {
        offerForm.focusFirstField();
      }
    }
    if (this.focusTarget) {
      const target = this.template.querySelector(this.focusTarget);
      this.focusTarget = undefined;
      if (target) {
        target.focus();
      }
    }
  }

  disconnectedCallback() {
    document.documentElement.style.removeProperty("--estate-page-bottom-inset");
    this.compactQuery?.removeEventListener("change", this.handleCompactChange);
  }
}
