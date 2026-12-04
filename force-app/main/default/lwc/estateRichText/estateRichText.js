import { LightningElement, api } from "lwc";

// Light DOM: the stylesheet is not scoped, so it can reach the markup
// rendered by lightning-formatted-rich-text. Every selector is prefixed
// with .estate-rich-text to keep the rules from leaking.
export default class EstateRichText extends LightningElement {
  static renderMode = "light";
  @api value;
}
