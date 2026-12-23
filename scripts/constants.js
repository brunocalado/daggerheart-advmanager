/*!
 * Daggerheart: Adversary Manager
 * 2025 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

// =========================================
// SHARED MODULE CONSTANTS
//
// Dependency-free leaf: this file imports nothing from the rest of the module, so it can be
// imported anywhere without circular-import risk. MODULE_ID and MODULE_PATH are read while the
// application classes are being defined (static DEFAULT_OPTIONS and PARTS), so in a file that takes
// part in an import cycle they could still be in the temporal dead zone.
// =========================================

/** @type {string} The module id — single source of truth, mirrors module.json "id". */
export const MODULE_ID = "daggerheart-advmanager";
export const MODULE_PATH = `modules/${MODULE_ID}`;
export const SKULL_IMAGE_PATH = `${MODULE_PATH}/assets/images/skull.webp`;

// --- Compendium ids ---
export const SYSTEM_ADVERSARY_PACK = "daggerheart.adversaries";
export const ALL_FEATURES_PACK = `${MODULE_ID}.all-features`;
export const CUSTOM_FEATURES_PACK = `${MODULE_ID}.custom-features`;

// --- Setting keys ---
export const SETTING_CHAT_LOG = "enableChatLog";
export const SETTING_UPDATE_EXP = "autoUpdateExperiences";
// Setting key kept as-is so worlds don't lose the value they already saved.
export const SETTING_SUGGEST_FEATURES = "enableFeatureSuggestions";
export const SETTING_IMPORT_FOLDER = "importFolderName";
export const SETTING_ENCOUNTER_FOLDER = "encounterFolderName";
export const SETTING_EXTRA_COMPENDIUMS = "extraCompendiums";
export const SETTING_FEATURE_COMPENDIUMS = "featureCompendiums";
export const SETTING_STATS_COMPENDIUMS = "statsCompendiums";

// Settings for Persistence (Client Side - Per User)
export const SETTING_LAST_SOURCE = "lastSource";
export const SETTING_LAST_FILTER_TIER = "lastFilterTier";
export const SETTING_OPEN_SHEET_AFTER_APPLY = "openSheetAfterApply";
// The stored key keeps its first name, so nobody loses the choice they saved. True means copy.
export const SETTING_COPY_WORLD_ACTOR = "overwriteWorldActor";
