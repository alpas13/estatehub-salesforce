import { LightningElement, api } from "lwc";
import { NavigationMixin } from "lightning/navigation";

export default class EstateHeroBanner extends NavigationMixin(
  LightningElement
) {
  @api headline = "Find a home you'll love";
  @api subheadline =
    "Browse verified listings, book a viewing and make an offer — all in one place.";
  @api placeholder = "City, neighbourhood or keyword…";
  @api ctaLabel = "Find a home";
  query = "";

  handleInput(e) {
    this.query = e.target.value;
  }

  handleSubmit(event) {
    // Enter in the field and the button both submit the form; the page must not reload
    event.preventDefault();
    const query = this.query.trim();

    this.dispatchEvent(
      new CustomEvent("quicksearch", {
        detail: { query },
        bubbles: true,
        composed: true
      })
    );

    // The catalog reads c__q from the URL, so the search result is also a shareable link
    this[NavigationMixin.Navigate]({
      type: "comm__namedPage",
      attributes: { name: "Properties__c" },
      ...(query ? { state: { c__q: query } } : {})
    });
  }
}
