import { LightningElement, api } from "lwc";

export default class EstateFooter extends LightningElement {
  @api attributionText = "Location data © OpenStreetMap contributors";

  get copyrightText() {
    return `© ${new Date().getFullYear()} EstateHub`;
  }
}
