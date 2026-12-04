import { LightningElement, api, wire } from "lwc";
import getFeatured from "@salesforce/apex/PropertyController.getFeatured";
import isGuest from "@salesforce/user/isGuest";
import getMyFavoriteIds from "@salesforce/apex/FavoriteController.getMyFavoriteIds";

export default class EstateFeaturedProperties extends LightningElement {
  @api title = "Featured properties";
  @api limit = 6;
  items = [];
  hasError = false;
  loaded = false;
  showFavorite = !isGuest;
  favoriteIds = new Set();
  // Guests have no favorites to wait for
  favoritesReady = isGuest;

  @wire(getFeatured, { limitSize: "$limit" })
  wired({ data, error }) {
    if (data) {
      this.items = data;
      this.loaded = true;
    } else if (error) {
      this.hasError = true;
      this.loaded = true;
    }
  }

  connectedCallback() {
    if (this.showFavorite) {
      getMyFavoriteIds()
        .then((ids) => {
          this.favoriteIds = new Set(ids);
        })
        .catch(() => {
          // Favorites are decoration here: featured cards must render without them
          this.favoriteIds = new Set();
        })
        .finally(() => {
          this.favoritesReady = true;
        });
    }
  }

  // The favorite button reads its initial state once, so cards wait for the ids
  get rows() {
    return this.items.map((p) => ({
      ...p,
      isFavorite: this.favoriteIds.has(p.id)
    }));
  }

  get show() {
    // Hide the block only when loading succeeded with no items; an error must stay visible
    return !this.loaded || this.hasError || this.items.length > 0;
  }
}
