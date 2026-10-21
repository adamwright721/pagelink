import { withCacheBust, loadWithCache } from "./cache.js";
import { buildPageModel } from "./model.js";
import { fetchCsv } from "./sheets.js";

export async function loadSheetPair({ linksUrl, settingsUrl, cacheKey, now, fetchImpl, store }) {
  return loadWithCache({
    key: cacheKey,
    now,
    store,
    fetcher: async () => {
      const [linksText, settingsText] = await Promise.all([
        fetchCsv(fetchImpl, withCacheBust(linksUrl, now)),
        fetchCsv(fetchImpl, withCacheBust(settingsUrl, now)),
      ]);
      const probe = buildPageModel(settingsText, linksText, { now });
      if (probe.fatal) {
        const error = new Error(probe.fatal);
        error.code = "fatal";
        throw error;
      }
      return { linksText, settingsText };
    },
  });
}
