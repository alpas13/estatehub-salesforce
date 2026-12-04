import { LightningElement, api, wire } from "lwc";
import getCatalogFacets from "@salesforce/apex/PropertyController.getCatalogFacets";

const BEDROOM_MINIMUMS = [2, 3, 4];

export default class EstatePropertySearchBar extends LightningElement {
  @api filters = {};
  @api variant = "sidebar"; // "sidebar" | "sheet"

  facets = { dealTypes: [], propertyTypes: [], cities: [] };

  renderedCallback() {
    this.template.querySelectorAll("select").forEach((el) => {
      const value = String(this.filters[el.dataset.field] ?? "");
      if (el.value !== value) {
        el.value = value;
      }
    });
  }

  @wire(getCatalogFacets)
  wiredFacets({ data }) {
    if (data) this.facets = data;
  }

  get dealOptions() {
    return this.facets.dealTypes.map((o) => ({
      ...o,
      selected: o.value === (this.filters.dealType ?? "")
    }));
  }

  get typeOptions() {
    return this.facets.propertyTypes.map((o) => ({
      ...o,
      selected: o.value === (this.filters.propertyType ?? "")
    }));
  }

  get cityOptions() {
    return this.facets.cities.map((o) => ({
      ...o,
      selected: o.value === (this.filters.city ?? "")
    }));
  }

  get bedroomOptions() {
    const current = String(this.filters.bedrooms ?? "");
    return BEDROOM_MINIMUMS.map((n) => ({
      value: String(n),
      label: `${n}+`,
      selected: String(n) === current
    }));
  }

  get priceMinValue() {
    return this.filters.priceMin ?? "";
  }

  get priceMaxValue() {
    return this.filters.priceMax ?? "";
  }

  get areaMinValue() {
    return this.filters.areaMin ?? "";
  }

  get panelClass() {
    return this.variant === "sheet"
      ? "estate-filters estate-filters--sheet"
      : "estate-filters";
  }

  handleChange(event) {
    const field = event.target.dataset.field;
    let value = event.target.value;
    if (["priceMin", "priceMax", "bedrooms", "areaMin"].includes(field)) {
      value = value === "" ? null : Number(value);
    }
    this.dispatchEvent(
      new CustomEvent("filterschange", {
        detail: { ...this.filters, [field]: value }
      })
    );
  }
}
