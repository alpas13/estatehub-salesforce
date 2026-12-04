import { LightningElement, api, wire } from "lwc";
import { publish, MessageContext } from "lightning/messageService";
import { ShowToastEvent } from "lightning/platformShowToastEvent";
import FAVORITES_CHANNEL from "@salesforce/messageChannel/FavoritesChannel__c";
import toggle from "@salesforce/apex/FavoriteController.toggle";

export default class EstateFavoriteButton extends LightningElement {
  @api propertyId;
  @api initialState = false;
  @api size = "md";
  @api variant = "icon";

  isFavorite = false;
  busy = false;

  @wire(MessageContext) messageContext;

  connectedCallback() {
    this.isFavorite = this.initialState;
  }

  get ariaLabel() {
    // Text variant: the visible text is the name (WCAG 2.5.3 Label in Name)
    if (this.variant === "text") {
      return undefined;
    }
    return this.isFavorite ? "Remove favorite" : "Add favorite";
  }

  get buttonClass() {
    if (this.variant === "text") {
      return "estate-fav estate-fav--inline estate-fav--text";
    }
    if (this.variant === "inline") {
      return "estate-fav estate-fav--inline";
    }
    return this.size === "sm" ? "estate-fav estate-fav--sm" : "estate-fav";
  }

  get hasLabel() {
    return this.variant === "inline" || this.variant === "text";
  }

  get label() {
    if (this.variant === "text") {
      return this.isFavorite ? "Saved" : "Add to favorites";
    }
    return this.isFavorite ? "Remove" : "Add favorite";
  }

  async handleClick() {
    if (this.busy) {
      return;
    }
    this.busy = true;
    const previous = this.isFavorite;
    this.isFavorite = !previous;

    try {
      const res = await toggle({ propertyId: this.propertyId });
      this.isFavorite = res.isFavorite;
      publish(this.messageContext, FAVORITES_CHANNEL, {
        delta: res.isFavorite ? 1 : -1,
        total: res.favoritesCount
      });
      this.dispatchEvent(
        new CustomEvent("favoritetoggle", {
          detail: { propertyId: this.propertyId, isFavorite: res.isFavorite },
          bubbles: true,
          composed: true
        })
      );
    } catch {
      this.isFavorite = previous;
      this.dispatchEvent(
        new ShowToastEvent({
          title: "Could not update favorites",
          message: "Please try again.",
          variant: "error"
        })
      );
    } finally {
      this.busy = false;
    }
  }
}
