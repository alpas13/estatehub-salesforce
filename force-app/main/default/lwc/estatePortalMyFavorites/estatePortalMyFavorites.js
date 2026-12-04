import { LightningElement, wire } from "lwc";
import getMyFavorites from "@salesforce/apex/FavoriteController.getMyFavorites";
import { refreshApex } from "@salesforce/apex";

export default class EstatePortalMyFavorites extends LightningElement {
  items = [];
  hasError = false;
  loaded = false;
  revalidated = false;
  // Rows the user removed here; a revalidation read that started earlier must not bring them back
  removedIds = new Set();

  // Boolean @api props need a bound value: a valueless attribute passes "" (falsy).
  showFavorite = true;
  favoriteState = true;

  @wire(getMyFavorites)
  wired(result) {
    const { data, error } = result;
    if (data) {
      this.items = data.filter((p) => !this.removedIds.has(p.id));
      this.loaded = true;
      // Stale-while-revalidate: the cached list survives client-side navigation.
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
    return this.loaded && !this.hasError && this.items.length === 0;
  }

  // The cacheable wire never re-reads itself, so the row is dropped here
  // as soon as the button reports a successful un-favorite.
  handleFavoriteToggle(event) {
    if (event.detail && event.detail.isFavorite === false) {
      this.removedIds.add(event.detail.propertyId);
      this.items = this.items.filter((p) => p.id !== event.detail.propertyId);
    }
  }
}
