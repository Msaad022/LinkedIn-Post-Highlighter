/** Suffix to identify LinkedIn activity pages */
const ACTIVITY_SUFFIX = "/recent-activity/all/";

/** Tracks per-tab enabled/disabled state */
const tabStates = new Map();

/**
 * Auto-disable picker if tab navigates away from activity page
 */
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  const isEnabled = tabStates.get(tabId);
  if (!isEnabled || !changeInfo.url) return;

  const isActivityPage = changeInfo.url?.endsWith(ACTIVITY_SUFFIX) ?? false;
  if (!isActivityPage) {
    tabStates.set(tabId, false);
    chrome.action.setBadgeText({ text: "", tabId });

    // Remove CSS and disable content
    chrome.scripting.removeCSS({ target: { tabId }, files: ["styles.css"] });
    chrome.tabs.sendMessage(tabId, { action: "DISABLE" });

    console.log("[LinkedIn Picker BG] auto-disabled (page changed)");
  }
});

/**
 * Handles extension icon click to enable/disable picker per tab
 */
chrome.action.onClicked.addListener(async (tab) => {
  if (!tab.id) return;

  const isActivityPage = tab.url?.endsWith(ACTIVITY_SUFFIX) ?? false;
  if (!isActivityPage) {
    console.log("[LinkedIn Picker BG] Not activity page — ignore click");
    return;
  }

  const isEnabled = tabStates.get(tab.id) ?? false;
  const newState = !isEnabled;
  tabStates.set(tab.id, newState);

  if (newState) {
    // Enable: inject CSS + content.js + send ENABLE message
    await chrome.scripting.insertCSS({
      target: { tabId: tab.id },
      files: ["styles.css"],
    });
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ["content.js"],
    });
    chrome.tabs.sendMessage(tab.id, { action: "ENABLE" });

    chrome.action.setBadgeText({ text: "ON", tabId: tab.id });
    chrome.action.setBadgeBackgroundColor({ color: "#0073b1", tabId: tab.id });
  } else {
    // Disable: remove CSS + send DISABLE message
    await chrome.scripting.removeCSS({
      target: { tabId: tab.id },
      files: ["styles.css"],
    });
    chrome.tabs.sendMessage(tab.id, { action: "DISABLE" });

    chrome.action.setBadgeText({ text: "", tabId: tab.id });
  }
});

/** Clean up state when a tab is closed */
chrome.tabs.onRemoved.addListener((tabId) => {
  tabStates.delete(tabId);
});
