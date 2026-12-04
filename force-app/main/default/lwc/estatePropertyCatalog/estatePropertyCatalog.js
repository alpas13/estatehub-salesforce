import { LightningElement, api, wire } from "lwc";
import { CurrentPageReference, NavigationMixin } from "lightning/navigation";

const EMPTY_FILTERS = {
  dealType: "",
  propertyType: "",
  city: "",
  keyword: "",
  priceMin: null,
  priceMax: null,
  bedrooms: null,
  areaMin: null
};

export default class EstatePropertyCatalog extends NavigationMixin(
  LightningElement
) {
  @api pageSize = 12;
  @api heading = "Browse properties";

  draftFilters = { ...EMPTY_FILTERS };
  filters = { ...EMPTY_FILTERS };
  status = "loading";
  totalCount = 0;

  // Quick search from the home page arrives as ?c__q=…; the URL only seeds the keyword,
  // after that the catalog owns the filters as before
  @wire(CurrentPageReference)
  handlePageReference(pageRef) {
    this.pageRef = pageRef;
    const keyword = (pageRef?.state?.c__q ?? "").trim();
    if (keyword !== (this.filters.keyword ?? "")) {
      this.filters = { ...this.filters, keyword };
    }
  }

  // The search bar (child) emits filterschange with the active criteria. The catalog owns the
  // filters (single source of truth).
  handleFiltersChange(event) {
    this.filters = { ...event.detail };
  }

  handleFiltersReset() {
    this.filters = { ...EMPTY_FILTERS };
    this.clearKeywordFromUrl();
  }

  handleFilterRemove(event) {
    const { key } = event.detail;

    if (key === "price") {
      this.filters = {
        ...this.filters,
        priceMin: EMPTY_FILTERS.priceMin,
        priceMax: EMPTY_FILTERS.priceMax
      };
    } else if (Object.hasOwn(EMPTY_FILTERS, key)) {
      this.filters = {
        ...this.filters,
        [key]: EMPTY_FILTERS[key]
      };
    }

    if (key === "keyword") {
      this.clearKeywordFromUrl();
    }
  }

  // The URL only seeds the keyword; once it is cleared, drop c__q too, so a reload
  // does not bring it back. Replace, not push: Back must not restore a removed filter.
  clearKeywordFromUrl() {
    if (!this.pageRef?.state?.c__q) {
      return;
    }
    this[NavigationMixin.Navigate](
      { ...this.pageRef, state: { ...this.pageRef.state, c__q: undefined } },
      true
    );
  }

  handleResultsChange(event) {
    this.status = event.detail.status;
    this.totalCount = event.detail.totalCount;
  }

  get activeFilterCount() {
    const f = this.filters;
    // Counted like the chips: the price range is one filter even with both bounds set
    return [
      f.dealType,
      f.propertyType,
      f.city,
      f.priceMin ?? f.priceMax,
      f.bedrooms,
      f.areaMin
    ].filter((v) => v !== null && v !== undefined && v !== "").length;
  }

  get filtersButtonLabel() {
    return this.activeFilterCount
      ? `Filters (${this.activeFilterCount})`
      : "Filters";
  }

  get drawer() {
    return this.template.querySelector(".estate-catalog__drawer");
  }

  openFilters() {
    // The sheet edits a draft; the catalog changes only on Apply
    this.draftFilters = { ...this.filters };
    this.drawer.showModal();
  }

  handleDraftChange(event) {
    this.draftFilters = { ...event.detail };
  }

  applyFilters() {
    this.filters = { ...this.draftFilters };
    this.closeFilters();
  }

  closeFilters() {
    this.drawer.close();
  }

  handleDrawerClick(event) {
    // A click on the backdrop targets the dialog element itself
    if (event.target === this.drawer) {
      this.closeFilters();
    }
  }

  handleDrawerClose() {
    this.template.querySelector('[data-testid="filters-open"]').focus();
  }
}
