import { LightningElement, api, wire } from "lwc";
import getImages from "@salesforce/apex/PropertyImageController.getImages";

const RESOURCE_PREFIX = "/sfsites/c/resource/";

export default class EstatePropertyGallery extends LightningElement {
  @api propertyId;

  images = [];
  failedIds = [];
  activeIndex = 0;
  loaded = false;
  hasError = false;
  errors;
  observer;
  observedImages;
  thumbsFadeStart = false;
  thumbsFadeEnd = false;

  handleResize = () => this.updateThumbsFade();

  @wire(getImages, { propertyId: "$propertyId" })
  wiredImages({ data, error }) {
    if (data) {
      this.images = data;
      this.activeIndex = 0;
      this.loaded = true;
    } else if (error) {
      this.errors = error;
      this.hasError = true;
      this.loaded = true;
    }
  }

  get hasImages() {
    return this.loaded && !this.hasError && this.images.length > 0;
  }

  get isEmpty() {
    return this.loaded && !this.hasError && this.images.length === 0;
  }

  get slides() {
    const total = this.images.length;
    return this.images.map((image, index) => {
      const isActive = index === this.activeIndex;
      return {
        id: image.id,
        index,
        tabId: `gallery-tab-${image.id}`,
        panelId: `gallery-panel-${image.id}`,
        url: this.toUrl(image.assetKey),
        alt: image.altText,
        ariaHidden: isActive ? null : "true",
        ariaSelected: isActive ? "true" : "false",
        tabIndex: isActive ? 0 : -1,
        isBroken: this.failedIds.includes(image.id),
        tabClass: isActive
          ? "estate-gallery__thumb estate-gallery__thumb_active estate-media-placeholder"
          : "estate-gallery__thumb estate-media-placeholder",
        dotClass: isActive
          ? "estate-gallery__dot estate-gallery__dot_active"
          : "estate-gallery__dot",
        positionLabel: `${index + 1} of ${total}`
      };
    });
  }

  // Asset key is either a static resource path or an absolute URL to an external image host.
  toUrl(assetKey) {
    if (!assetKey) {
      return null;
    }
    return assetKey.startsWith("https://")
      ? assetKey
      : `${RESOURCE_PREFIX}${assetKey}`;
  }

  handleThumbClick(event) {
    this.goTo(Number(event.currentTarget.dataset.index));
  }

  get positionLabel() {
    return `${this.activeIndex + 1} of ${this.images.length}`;
  }

  handlePrev() {
    this.goTo((this.activeIndex - 1 + this.images.length) % this.images.length);
  }

  handleNext() {
    this.goTo((this.activeIndex + 1) % this.images.length);
  }

  goTo(index) {
    this.activeIndex = index;
    const track = this.template.querySelector(".estate-gallery__track");
    if (track) {
      // Smooth scrolling comes from CSS (scroll-behavior), reduced motion included
      track.scrollLeft = index * track.clientWidth;
    }
    this.keepThumbInView(index);
  }

  get thumbsClass() {
    let cls = "estate-gallery__thumbs";
    if (this.thumbsFadeStart) {
      cls += " estate-gallery__thumbs_fade-start";
    }
    if (this.thumbsFadeEnd) {
      cls += " estate-gallery__thumbs_fade-end";
    }
    return cls;
  }

  connectedCallback() {
    window.addEventListener("resize", this.handleResize);
  }

  handleThumbsScroll() {
    this.updateThumbsFade();
  }

  updateThumbsFade() {
    const row = this.template.querySelector(".estate-gallery__thumbs");
    if (!row) {
      return;
    }
    // 1px tolerance: fractional widths never reach the exact end
    const start = row.scrollLeft > 1;
    const end = row.scrollLeft + row.clientWidth < row.scrollWidth - 1;
    // Assign only on change: renderedCallback calls this, and every assignment re-renders
    if (start !== this.thumbsFadeStart) {
      this.thumbsFadeStart = start;
    }
    if (end !== this.thumbsFadeEnd) {
      this.thumbsFadeEnd = end;
    }
  }

  keepThumbInView(index) {
    const row = this.template.querySelector(".estate-gallery__thumbs");
    const thumb = row && row.querySelector(`[data-index="${index}"]`);
    if (!thumb) {
      return;
    }
    // Scroll only the row: scrollIntoView would also scroll the page vertically
    const rowRect = row.getBoundingClientRect();
    const thumbRect = thumb.getBoundingClientRect();
    if (thumbRect.left < rowRect.left) {
      row.scrollLeft -= rowRect.left - thumbRect.left;
    } else if (thumbRect.right > rowRect.right) {
      row.scrollLeft += thumbRect.right - rowRect.right;
    }
  }

  renderedCallback() {
    this.updateThumbsFade();
    // Observe once per image set: re-observing on every render would report the
    // old slide mid-scroll and pull the active index back
    if (
      typeof IntersectionObserver === "undefined" ||
      this.observedImages === this.images
    ) {
      return;
    }
    const track = this.template.querySelector(".estate-gallery__track");
    if (!track) {
      return;
    }
    if (this.observer) {
      this.observer.disconnect();
    }
    this.observer = new IntersectionObserver(
      (entries) => this.handleIntersect(entries),
      { root: track, threshold: 0.6 }
    );
    track
      .querySelectorAll(".estate-gallery__panel")
      .forEach((panel) => this.observer.observe(panel));
    this.observedImages = this.images;
  }

  disconnectedCallback() {
    window.removeEventListener("resize", this.handleResize);
    if (this.observer) {
      this.observer.disconnect();
      this.observer = null;
    }
    this.observedImages = null;
  }

  handleIntersect(entries) {
    const visible = entries.filter((entry) => entry.isIntersecting).pop();
    if (visible) {
      this.activeIndex = Number(visible.target.dataset.slide);
      this.keepThumbInView(this.activeIndex);
    }
  }

  handleThumbKeyDown(event) {
    const last = this.images.length - 1;
    let next;

    switch (event.key) {
      case "ArrowRight":
        next = this.activeIndex === last ? 0 : this.activeIndex + 1;
        break;
      case "ArrowLeft":
        next = this.activeIndex === 0 ? last : this.activeIndex - 1;
        break;
      case "Home":
        next = 0;
        break;
      case "End":
        next = last;
        break;
      default:
        return;
    }

    event.preventDefault();
    this.goTo(next);
    this.focusTab(next);
  }

  focusTab(index) {
    const tab = this.template.querySelector(`[data-index="${index}"]`);
    if (tab) {
      tab.focus();
    }
  }

  handleImageError(event) {
    const id = event.target.dataset.id;
    if (!this.failedIds.includes(id)) {
      // Reassign so LWC re-renders: mutating the array in place is not tracked
      this.failedIds = [...this.failedIds, id];
    }
  }
}
