/**
 * CITN Christmas Special – Seasonal Experience Configuration
 *
 * Flip `ENABLE_CHRISTMAS` to `false` after the holiday season to restore
 * the original CITN website appearance immediately with zero layout or
 * business-logic side effects.
 *
 * Each sub-feature can also be toggled independently while `ENABLE_CHRISTMAS`
 * is `true`.
 */

export interface ChristmasConfig {
  /** Master seasonal switch — setting to false disables ALL Christmas visuals */
  ENABLE_CHRISTMAS: boolean;
  /** Full-viewport animated snowfall canvas (`react-snowfall`) */
  ENABLE_SNOWFALL: boolean;
  /** Interactive snowman builder playground on the homepage */
  ENABLE_SNOWMAN: boolean;
  /** Navbar, section, and footer festive decorations & color theme */
  ENABLE_DECORATIONS: boolean;
  /** Christmas hero slides prepended to the homepage banner carousel */
  ENABLE_CHRISTMAS_BANNERS: boolean;
  /** Snowflake count on desktop viewports (>= 1024px) */
  SNOWFLAKE_COUNT_DESKTOP: number;
  /** Snowflake count on tablet viewports (768px – 1023px) */
  SNOWFLAKE_COUNT_TABLET: number;
  /** Snowflake count on mobile viewports (< 768px) */
  SNOWFLAKE_COUNT_MOBILE: number;
}

export const CHRISTMAS_CONFIG: ChristmasConfig = {
  ENABLE_CHRISTMAS: true,
  ENABLE_SNOWFALL: true,
  ENABLE_SNOWMAN: true,
  ENABLE_DECORATIONS: true,
  ENABLE_CHRISTMAS_BANNERS: true,
  SNOWFLAKE_COUNT_DESKTOP: 105,
  SNOWFLAKE_COUNT_TABLET: 70,
  SNOWFLAKE_COUNT_MOBILE: 38,
};

export const isChristmasActive = () => CHRISTMAS_CONFIG.ENABLE_CHRISTMAS;

export const isSnowfallActive = () =>
  CHRISTMAS_CONFIG.ENABLE_CHRISTMAS && CHRISTMAS_CONFIG.ENABLE_SNOWFALL;

export const isSnowmanActive = () =>
  CHRISTMAS_CONFIG.ENABLE_CHRISTMAS && CHRISTMAS_CONFIG.ENABLE_SNOWMAN;

export const isDecorationsActive = () =>
  CHRISTMAS_CONFIG.ENABLE_CHRISTMAS && CHRISTMAS_CONFIG.ENABLE_DECORATIONS;

export const isChristmasBannersActive = () =>
  CHRISTMAS_CONFIG.ENABLE_CHRISTMAS && CHRISTMAS_CONFIG.ENABLE_CHRISTMAS_BANNERS;
