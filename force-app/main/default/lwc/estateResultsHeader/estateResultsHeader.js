import { LightningElement, api, wire } from "lwc";
import getCatalogFacets from "@salesforce/apex/PropertyController.getCatalogFacets";
import LOCALE from "@salesforce/i18n/locale";
import CURRENCY from "@salesforce/i18n/currency";

const money = new Intl.NumberFormat(LOCALE, {
  style: "currency",
  currency: CURRENCY,
  maximumFractionDigits: 0
});

export default class EstateResultsHeader extends LightningElement {
  @api status = "loading";
  @api totalCount = 0;
  @api filters = {};

  facets = { dealTypes: [], propertyTypes: [], cities: [] };

  @wire(getCatalogFacets)
  wiredFacets({ data }) {
    if (data) this.facets = data;
  }

  get resultLine() {
    if (this.status === "error") {
      return "";
    }
    if (this.status === "loading") {
      return "Loading properties...";
    }
    if (this.totalCount === 0) {
      return "No properties found";
    }

    return `${this.totalCount} ${this.totalCount === 1 ? "result" : "results"}`;
  }

  get priceChipLabel() {
    const { priceMin, priceMax } = this.filters;

    if (priceMin == null && priceMax == null) return null;
    if (priceMin != null && priceMax != null) {
      return `${money.format(priceMin)} – ${money.format(priceMax)}`;
    }
    if (priceMin != null) return `From ${money.format(priceMin)}`;
    return `Up to ${money.format(priceMax)}`;
  }

  get chips() {
    const chips = [];

    const keyword = this.filters.keyword;
    if (keyword) {
      chips.push({
        key: "keyword",
        label: `“${keyword}”`,
        ariaLabel: `Remove search: ${keyword}`
      });
    }

    const deal = this.labelFor(this.facets.dealTypes, this.filters.dealType);
    if (deal) {
      chips.push({
        key: "dealType",
        label: deal,
        ariaLabel: `Remove filter: ${deal}`
      });
    }

    const type = this.labelFor(
      this.facets.propertyTypes,
      this.filters.propertyType
    );
    if (type) {
      chips.push({
        key: "propertyType",
        label: type,
        ariaLabel: `Remove filter: ${type}`
      });
    }

    const city = this.labelFor(this.facets.cities, this.filters.city);
    if (city) {
      chips.push({
        key: "city",
        label: city,
        ariaLabel: `Remove filter: ${city}`
      });
    }

    const price = this.priceChipLabel;
    if (price) {
      chips.push({
        key: "price",
        label: price,
        ariaLabel: `Remove filter: ${price}`
      });
    }

    const bedrooms = this.filters.bedrooms;
    if (bedrooms) {
      chips.push({
        key: "bedrooms",
        label: `${bedrooms}+ bedrooms`,
        ariaLabel: `Remove filter: ${bedrooms}`
      });
    }

    const areaMin = this.filters.areaMin;
    if (areaMin) {
      chips.push({
        key: "areaMin",
        label: `${areaMin}+ m²`,
        ariaLabel: `Remove filter: ${areaMin}+ m²`
      });
    }

    return chips;
  }

  get hasChips() {
    return this.chips.length > 0;
  }

  labelFor(options, value) {
    if (!value) return null;
    return options.find((o) => o.value === value)?.label ?? value;
  }

  handleRemoveChip(event) {
    const key = event.currentTarget.dataset.key;
    this.dispatchEvent(
      new CustomEvent("filterremove", {
        detail: { key }
      })
    );
  }

  handleReset() {
    this.dispatchEvent(new CustomEvent("filtersreset"));
  }
}
