import {defineConfig} from 'astro/config';
export default defineConfig({
  site: process.env.PICTURE_SITE || 'https://picspin.github.io',
  base: process.env.PICTURE_BASE ?? '/',
  trailingSlash: 'always'
});
