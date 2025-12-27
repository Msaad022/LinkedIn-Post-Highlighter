(() => {
  /**
   * Prevents the content script from running multiple times in the same page.
   * Uses a global flag on the window object.
   */
  if (window.__LINKEDIN_POST_PICKER_LOADED__) {
    return;
  }
  window.__LINKEDIN_POST_PICKER_LOADED__ = true;

  /* ================= CONFIG ================= */
  const CONFIG = {
    ACTIVITY_BODY: "linkedin-post-highlighter",
    TARGET_FEED: ".scaffold-finite-scroll__content",
    ACTOR_SELECTOR:
      ".fie-impression-container > div:first-child .update-components-actor__meta",
    PUBLIC_ICON: 'li-icon[type="globe-americas"]',
    PICKED_CLASS: "in-picked-post",
    THROTTLE_MS: 200,
    ACTIVITY_SUFFIX: "/recent-activity/all/",
  };

  /* ================= HELPERS ================= */
  /**
   * Gets LinkedIn profile slug from URL.
   * @returns {string|null} Profile slug or null
   */
  const getProfileSlug = () =>
    location.pathname.match(/\/in\/[^/]+/)?.[0] ?? null;

  /**
   * Checks if current page is "recent activity" page.
   * @returns {boolean} True if activity page
   */
  const isActivityPage = () =>
    location.pathname.endsWith(CONFIG.ACTIVITY_SUFFIX);

  /**
   * Throttles a function to run at most once per delay.
   * @param {Function} fn - Function to throttle
   * @param {number} delay - Delay in ms
   * @returns {Function} Throttled function
   */
  const throttle = (fn, delay) => {
    let locked = false;
    return () => {
      if (locked) return;
      locked = true;
      setTimeout(() => {
        locked = false;
        fn();
      }, delay);
    };
  };

  /* ================= POSTS PICKER CORE ================= */
  /**
   * Marks posts by the given profile in the container.
   * @param {HTMLElement} container - Feed container element
   * @param {string} profileSlug - Profile slug to match posts
   * @returns {void}
   */
  let lastPickedPost = null;

  const markMyPosts = (container, profileSlug) => {
    let current = lastPickedPost
      ? lastPickedPost.nextElementSibling
      : container.querySelector(":scope ul > li");
    while (current) {
      const actor = current.querySelector(CONFIG.ACTOR_SELECTOR);
      if (
        actor &&
        actor.querySelector(CONFIG.PUBLIC_ICON) &&
        actor.querySelector(`a[href*="${profileSlug}"]`)
      ) {
        current.classList.add(CONFIG.PICKED_CLASS);
        lastPickedPost = current;
        console.log("[LinkedIn Picker] marking a post");
      }

      current = current.nextElementSibling;
    }
  };

  /* ================= OBSERVER HANDLER ================= */
  /**
   * Starts observing the feed and marks posts by the profile.
   * Uses a MutationObserver with throttling to handle dynamic content.
   * @returns {void}
   */
  let feedObserver = null;

  const startObserver = () => {
    const profileSlug = getProfileSlug();

    if (!isActivityPage() || !profileSlug) {
      stopObserver();
      return;
    }

    if (feedObserver) return;

    const container = document.querySelector(CONFIG.TARGET_FEED);
    if (!container) return;

    const throttledMark = throttle(() => {
      if (!isActivityPage()) {
        stopObserver();
        return;
      }
      markMyPosts(container, profileSlug);
    }, CONFIG.THROTTLE_MS);

    // Initial scan
    throttledMark();

    feedObserver = new MutationObserver((mutations) => {
      if (mutations.some((m) => m.addedNodes.length)) throttledMark();
    });

    feedObserver.observe(container, { childList: true, subtree: true });
    document.body.classList.add(CONFIG.ACTIVITY_BODY);
    console.log("[LinkedIn Picker]: ON");
  };
  /**
   * Stops the feed observer and clears marked posts.
   * @returns {void}
   */
  const stopObserver = () => {
    if (feedObserver) {
      feedObserver.disconnect();
      feedObserver = null;
      lastPickedPost = null;
      document.body.classList.remove(CONFIG.ACTIVITY_BODY);
      console.log("[LinkedIn Picker]: OFF");
    }
  };

  /* ================= MESSAGE LISTENER ================= */
  /**
   * Listens for messages from the background script to enable or disable the observer.
   * @param {Object} request - Message object containing an action
   * @returns {void}
   */ chrome.runtime.onMessage.addListener((request) => {
    if (request.action === "ENABLE") {
      startObserver();
    } else if (request.action === "DISABLE") {
      stopObserver();
    }
  });
})();
