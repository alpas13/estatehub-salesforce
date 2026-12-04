import { LightningElement, wire } from "lwc";
import {
  subscribe,
  unsubscribe,
  MessageContext
} from "lightning/messageService";
import { refreshApex } from "@salesforce/apex";
import isGuest from "@salesforce/user/isGuest";
import FAVORITES_CHANNEL from "@salesforce/messageChannel/FavoritesChannel__c";
import getCount from "@salesforce/apex/FavoriteController.getCount";
import basePath from "@salesforce/community/basePath";

const SITE_ROOT = basePath.replace(/\/+$/, "");

export default class EstateFavoritesCounter extends LightningElement {
  count = 0;
  subscription = null;
  revalidated = false;

  @wire(MessageContext) messageContext;

  @wire(getCount)
  wiredCount(result) {
    if (result.data !== undefined) {
      this.count = result.data;
      // Stale-while-revalidate: the first value may come from the client cache,
      // which survives client-side navigation. Confirm it with the server once.
      if (!this.revalidated) {
        this.revalidated = true;
        refreshApex(result);
      }
    }
  }

  connectedCallback() {
    if (!this.subscription) {
      this.subscription = subscribe(
        this.messageContext,
        FAVORITES_CHANNEL,
        (message) => this.handleMessage(message)
      );
    }
  }

  // Whatever connectedCallback takes, disconnectedCallback must give back:
  // a subscription outlives the DOM node and would double-count on remount.
  disconnectedCallback() {
    if (this.subscription) {
      unsubscribe(this.subscription);
      this.subscription = null;
    }
  }

  handleMessage(message) {
    if (!message) {
      return;
    }
    if (typeof message.total === "number") {
      this.count = message.total;
    } else if (typeof message.delta === "number") {
      this.count = Math.max(0, this.count + message.delta);
    }
  }

  get isVisible() {
    return !isGuest;
  }

  get hasBadge() {
    return this.count > 0;
  }

  get srText() {
    return `Favorites, ${this.count} saved`;
  }

  get favoritesUrl() {
    return `${SITE_ROOT}/portal/favorites`;
  }
}
