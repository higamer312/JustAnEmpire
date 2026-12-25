// Minimal Manifest V3 service worker.
// The side panel does the API work itself; this worker only makes the toolbar
// icon open the panel and keeps that behavior set after install/update.

function enableActionSidePanel() {
  if (!chrome.sidePanel?.setPanelBehavior) return
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch((error) => {
    console.error('JustAnEmpire: could not set side panel behavior', error)
  })
}

enableActionSidePanel()
chrome.runtime.onInstalled.addListener(enableActionSidePanel)
