/* A persistent options tab, explicitly activated together with its window. */
const SettingsNavigation = (() => {
  const pageUrl = chrome.runtime.getURL('src/settings.html');
  let opening;
  async function focus(tab) {
    await chrome.tabs.update(tab.id, {active:true});
    const window = await chrome.windows.get(tab.windowId);
    await chrome.windows.update(tab.windowId, window.state === 'minimized'
      ? {state:'normal',focused:true} : {focused:true});
    return {ok:true,tabId:tab.id};
  }
  async function sourceTab(id) {
    if (!Number.isInteger(id) || id < 0) return null;
    try {
      const tab = await chrome.tabs.get(id);
      return /^https:\/\/www\.youtube\.com\//.test(tab.url || '') ? tab : null;
    } catch { return null; }
  }
  async function openTab(returnTabId) {
    const source = await sourceTab(returnTabId);
    const url = pageUrl + (source ? '?returnTabId=' + source.id : '');
    const contexts = await chrome.runtime.getContexts({contextTypes:['TAB']});
    for (const context of contexts) {
      if (context.documentUrl?.split('?')[0] !== pageUrl || context.tabId < 0) continue;
      let tab;
      try { tab = await chrome.tabs.get(context.tabId); } catch { continue; }
      // tabs.get omits URL without the broad tabs permission, even for our options
      // page. Extension contexts provide its URL without access to browsing history.
      const current = (await chrome.runtime.getContexts({contextTypes:['TAB'],tabIds:[tab.id]}))
        .find(c => c.documentUrl?.split('?')[0] === pageUrl);
      if (!current) continue;
      if (source && current.documentUrl !== url) tab = await chrome.tabs.update(tab.id, {url});
      return focus(tab);
    }
    const tab = await chrome.tabs.create({url,active:true,...(source ? {windowId:source.windowId} : {})});
    return focus(tab);
  }
  return {
    open(id) {
      if (!opening) opening = openTab(id).finally(() => { opening = null; });
      return opening;
    },
    async back(id) {
      const source = await sourceTab(id);
      if (!source) throw Error('Původní karta YouTube už není dostupná. Vyberte kartu s videem v horní liště Chromu.');
      return focus(source);
    }
  };
})();

chrome.runtime.onMessage.addListener((msg, sender, send) => {
  if (!['OPEN_SETTINGS','FOCUS_SOURCE_TAB'].includes(msg?.type)) return;
  const pages = ['src/popup.html','src/settings.html'].map(path => chrome.runtime.getURL(path));
  if (sender.id !== chrome.runtime.id || !pages.includes(sender.url?.split('?')[0])) return;
  const request = msg.type === 'OPEN_SETTINGS' ? SettingsNavigation.open(msg.returnTabId) : SettingsNavigation.back(msg.returnTabId);
  request.then(send).catch(e => send({error:e.message}));
  return true;
});
