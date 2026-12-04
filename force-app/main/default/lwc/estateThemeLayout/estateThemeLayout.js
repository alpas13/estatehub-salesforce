import { LightningElement, api } from "lwc";

/**
 * @slot header
 * @slot footer
 */
export default class EstateThemeLayout extends LightningElement {
  @api maxContentWidth = 1200;

  renderedCallback() {
    const main = this.template.querySelector(".estate-main");
    if (main) {
      main.style.setProperty(
        "--estate-max-content-width",
        `${this.maxContentWidth}px`
      );
    }
  }
}
