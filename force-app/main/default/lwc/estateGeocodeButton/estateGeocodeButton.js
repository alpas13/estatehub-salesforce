import { LightningElement, api } from "lwc";
import { CloseActionScreenEvent } from "lightning/actions";
import { ShowToastEvent } from "lightning/platformShowToastEvent";
import geocode from "@salesforce/apex/GeocodePropertyAction.geocode";

export default class EstateGeocodeButton extends LightningElement {
  @api recordId;
  inFlight = false; // best-effort UI guard against double submits

  get disabled() {
    return this.inFlight;
  }

  async handleClick() {
    if (this.inFlight) {
      return; // ignore rapid re-clicks while a request is in flight
    }
    this.inFlight = true;
    try {
      const changed = await geocode({ recordId: this.recordId });
      this.toast(
        "success",
        changed ? "Coordinates updated" : "Skipped — address unchanged"
      );
    } catch (e) {
      this.toast("error", e?.body?.message || "Geocoding failed");
    } finally {
      this.inFlight = false;
      this.dispatchEvent(new CloseActionScreenEvent());
    }
  }

  toast(variant, message) {
    this.dispatchEvent(
      new ShowToastEvent({ title: "Geocode", message, variant })
    );
  }
}
