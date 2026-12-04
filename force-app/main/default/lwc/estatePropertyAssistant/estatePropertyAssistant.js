import { LightningElement, api } from "lwc";
import suggest from "@salesforce/apex/PropertyAssistantController.suggest";

const FRIENDLY_ERROR =
  "The assistant is unavailable right now. Please try again.";

export default class EstatePropertyAssistant extends LightningElement {
  @api mode = "llm"; // "llm" | "agentforce" (needs a licensed org)
  @api maxResults = 4;

  state = "idle"; // idle | thinking | results | error | licenseNote
  query = "";
  askedQuery = "";
  message = "";
  matches = [];
  criteria;

  get isIdle() {
    return this.state === "idle";
  }
  get isThinking() {
    return this.state === "thinking";
  }
  get isResults() {
    return this.state === "results";
  }
  get isError() {
    return this.state === "error";
  }
  get isLicenseNote() {
    return this.state === "licenseNote";
  }
  get sendDisabled() {
    return this.isThinking || !this.query.trim();
  }
  get visibleMatches() {
    return this.matches.slice(0, this.maxResults);
  }

  // "Apartment · Sale · Berlin · 2+ beds · up to 350,000"
  get criteriaSummary() {
    const c = this.criteria || {};
    const parts = [c.propertyType, c.dealType, c.city];
    if (c.minBedrooms != null) {
      parts.push(`${c.minBedrooms}+ beds`);
    }
    if (c.maxPrice != null) {
      parts.push(`up to ${new Intl.NumberFormat().format(c.maxPrice)}`);
    }
    return parts.filter(Boolean).join(" · ");
  }

  handleInput(event) {
    this.query = event.target.value;
  }

  async handleSubmit(event) {
    event.preventDefault(); // the form must not reload the page
    if (this.sendDisabled) {
      return;
    }
    this.askedQuery = this.query.trim();
    this.query = "";

    if (this.mode === "agentforce") {
      this.state = "licenseNote"; // no callout without the license
      return;
    }

    this.state = "thinking"; // before await: the UI shows progress at once
    try {
      const result = await suggest({ query: this.askedQuery });
      this.criteria = result.criteria;
      this.matches = result.matches || [];
      this.message = result.message;
      this.state = "results";
      this.dispatchEvent(
        new CustomEvent("applysuggested", {
          detail: { filters: this.criteria },
          bubbles: true,
          composed: true
        })
      );
    } catch (error) {
      // Never show server text to the user; keep it for diagnosis.
      console.error("Assistant request failed", error);
      this.message = FRIENDLY_ERROR;
      this.state = "error";
    }
  }

  handleSelect(event) {
    this.dispatchEvent(
      new CustomEvent("select", {
        detail: { slug: event.currentTarget.dataset.slug },
        bubbles: true,
        composed: true
      })
    );
  }
}
