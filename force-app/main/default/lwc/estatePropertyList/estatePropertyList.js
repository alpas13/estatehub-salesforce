import { LightningElement, api } from "lwc";
import isGuest from "@salesforce/user/isGuest";
import searchCatalog from "@salesforce/apex/PropertyController.searchCatalog";
import getMyFavoriteIds from "@salesforce/apex/FavoriteController.getMyFavoriteIds";

const PAGE_SIZE = 12;

export default class EstatePropertyList extends LightningElement {
  @api pageSize = PAGE_SIZE;
  _filters = {};
  _connected = false;
  cards = [];
  offset = 0;
  hasMore = false;
  totalCount = 0;
  loaded = false;
  hasError = false;
  errors;
  showFavorite = !isGuest;
  favoriteIds = new Set();
  // Guests have no favorites to wait for
  favoritesReady = isGuest;

  @api
  get filters() {
    return this._filters;
  }
  set filters(value) {
    this._filters = value || {};
    // Reload only after the initial connect; connectedCallback runs the first load.
    if (this._connected) {
      this.resetAndLoad();
    }
  }

  connectedCallback() {
    this._connected = true;
    if (this.showFavorite) {
      this.loadFavoriteIds();
    }
    this.resetAndLoad();
  }

  resetAndLoad() {
    this.offset = 0;
    this.cards = [];
    this.totalCount = 0;
    this.loaded = false;
    this.hasError = false;
    this.emitResultsChange();
    this.loadPage();
  }

  loadFavoriteIds() {
    getMyFavoriteIds()
      .then((ids) => {
        this.favoriteIds = new Set(ids);
      })
      .catch(() => {
        // Favorites are decoration here: the catalog must render without them.
        this.favoriteIds = new Set();
      })
      .finally(() => {
        this.favoritesReady = true;
      });
  }

  handleLoadMore() {
    if (this.hasMore) {
      this.offset += this.pageSize;
      this.loadPage();
    }
  }

  // The catalog owns the filters; the list only asks it to clear them
  handleResetRequest() {
    this.dispatchEvent(new CustomEvent("filtersreset"));
  }

  get status() {
    return this.hasError ? "error" : this.loaded ? "loaded" : "loading";
  }

  emitResultsChange() {
    this.dispatchEvent(
      new CustomEvent("resultschange", {
        detail: {
          status: this.status,
          totalCount: this.totalCount
        }
      })
    );
  }

  loadPage() {
    searchCatalog({
      filtersJson: JSON.stringify(this._filters),
      pageSize: this.pageSize,
      offset: this.offset
    })
      .then((page) => {
        // Replace on a fresh load (offset 0), append on Load more.
        this.cards =
          this.offset === 0 ? page.cards : [...this.cards, ...page.cards];
        this.hasMore = page.hasMore;
        this.totalCount = page.totalCount;
        this.loaded = true;
        this.hasError = false;
        this.emitResultsChange();
      })
      .catch((error) => {
        this.errors = error;
        this.hasError = true;
        this.loaded = true;
        this.emitResultsChange();
      });
  }

  get rows() {
    return this.cards.map((p) => ({
      ...p,
      isFavorite: this.favoriteIds.has(p.id)
    }));
  }
  get isEmpty() {
    return this.loaded && !this.hasError && this.cards.length === 0;
  }
  // The favorite button reads its initial state once, so cards wait for the ids
  get showGrid() {
    return (
      this.favoritesReady &&
      this.loaded &&
      !this.hasError &&
      this.cards.length > 0
    );
  }
}
