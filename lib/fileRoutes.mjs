/**
 * Pages served at an exact .html file instead of the folder URL that
 * `trailingSlash: true` gives every other page. An outside listing fixed the
 * URL: Capitol Hunt's App Store entry links to /capitol/privacy.html.
 *
 * scripts/export_file_routes.mjs moves each exported page into place after
 * `next build`, and the sitemap lists the file URL. Key: the page route.
 */
export const FILE_ROUTES = {
  '/capitol/privacy': '/capitol/privacy.html',
};
