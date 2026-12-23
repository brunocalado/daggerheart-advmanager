/*!
 * Daggerheart: Adversary Manager
 * 2025 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { ADVERSARY_BENCHMARKS } from "./rules.js";
import { MODULE_ID, MODULE_PATH } from "./constants.js";
import { adversaryTypeLabel } from "./helpers.js";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

/**
 * Application to drag & drop a feature and update its 'importedFrom' flags manually.
 */
export class FeatureUpdater extends HandlebarsApplicationMixin(ApplicationV2) {
    
    constructor(options = {}) {
        super(options);
        this.selectedItemUuid = null;
        this.selectedItem = null;
        
        this.formState = {
            tier: 1,
            type: "Bruiser",
            customTag: "Homebrew"
        };
    }

    static DEFAULT_OPTIONS = {
        id: "daggerheart-feature-updater",
        classes: [MODULE_ID],
        tag: "form",
        window: {
            title: "DH_ADVMANAGER.FEATURE_UPDATER.title",
            icon: "fas fa-tags",
            resizable: false,
            width: 400,
            height: "auto"
        },
        position: { width: 400, height: "auto" },
        form: {
            handler: FeatureUpdater.prototype._onSubmit,
            closeOnSubmit: false
        }
    };

    static PARTS = {
        form: {
            template: `${MODULE_PATH}/templates/feature-updater.hbs`
        }
    };

    async _prepareContext(_options) {
        // Prepare Tier Options
        const tiers = [1, 2, 3, 4].map(t => ({
            value: t,
            label: game.i18n.localize("DH_ADVMANAGER.COMMON.tier", { n: t }),
            selected: t === this.formState.tier
        }));

        // Prepare Type Options from Rules. The value is the capitalized key because that is what
        // the importedFrom flag stores; only the label is translated.
        const typeKeys = Object.keys(ADVERSARY_BENCHMARKS);
        const types = typeKeys.map(k => {
            const capitalizedKey = k.charAt(0).toUpperCase() + k.slice(1);
            // Case-insensitive comparison to mark the selected type
            const isSelected = capitalizedKey.toLowerCase() === (this.formState.type || "").toLowerCase();
            return {
                value: capitalizedKey,
                label: adversaryTypeLabel(k),
                selected: isSelected
            };
        });
        game.i18n.sortObjects(types, "label");

        // If the current type isn't in the list (e.g., custom), fallback may be needed — default Bruiser covers init

        return {
            item: this.selectedItem ? { name: this.selectedItem.name, img: this.selectedItem.img } : null,
            tierOptions: tiers,
            typeOptions: types,
            customTagValue: this.formState.customTag
        };
    }

    _onRender(context, options) {
        super._onRender(context, options);
        
        // Setup Drag & Drop listeners on the drop zone
        const dropZone = this.element.querySelector(".drop-zone");
        if (dropZone) {
            dropZone.addEventListener("dragover", this._onDragOver.bind(this));
            dropZone.addEventListener("dragleave", this._onDragLeave.bind(this));
            dropZone.addEventListener("drop", this._onDrop.bind(this));
        }
    }

    _onDragOver(event) {
        event.preventDefault();
        event.currentTarget.classList.add("drag-over");
    }

    _onDragLeave(event) {
        event.preventDefault();
        event.currentTarget.classList.remove("drag-over");
    }

    async _onDrop(event) {
        event.preventDefault();
        event.currentTarget.classList.remove("drag-over");

        try {
            const data = JSON.parse(event.dataTransfer.getData("text/plain"));
            
            if (data.type !== "Item") {
                ui.notifications.warn(game.i18n.localize("DH_ADVMANAGER.FEATURE_UPDATER.dropItem"));
                return;
            }

            const item = await foundry.utils.fromUuid(data.uuid);
            if (!item) {
                ui.notifications.error(game.i18n.localize("DH_ADVMANAGER.FEATURE_UPDATER.unresolved"));
                return;
            }

            const flags = item.flags?.importedFrom || {};

            this.selectedItem = item;
            this.selectedItemUuid = data.uuid;
            
            // Reset to defaults, then apply flag values if present
            this.formState.tier = flags.tier ? Number(flags.tier) : 1;
            this.formState.type = flags.type || "Bruiser";
            this.formState.customTag = flags.customTag || "Homebrew";

            this.render();

        } catch (e) {
            console.error(e);
            ui.notifications.error(game.i18n.localize("DH_ADVMANAGER.FEATURE_UPDATER.invalidDrop"));
        }
    }

    async _onSubmit(event, form, formData) {
        if (!this.selectedItemUuid) {
            ui.notifications.warn(game.i18n.localize("DH_ADVMANAGER.FEATURE_UPDATER.noItem"));
            return;
        }

        const item = await foundry.utils.fromUuid(this.selectedItemUuid);
        if (!item) {
            ui.notifications.error(game.i18n.localize("DH_ADVMANAGER.FEATURE_UPDATER.itemGone"));
            this.selectedItem = null;
            this.selectedItemUuid = null;
            this.render();
            return;
        }

        const tier = Number(formData.object.tier);
        const advType = formData.object.type; 
        const customTag = formData.object.customTag || "";

        const currentFlags = item.flags.importedFrom || {};

        const newFlags = {
            ...currentFlags,
            tier: tier,
            type: advType,
            customTag: customTag
        };

        // Ensure keys exist
        if (!newFlags.compendium) newFlags.compendium = "";
        if (!newFlags.adversary) newFlags.adversary = "";
        if (!newFlags.originalId) newFlags.originalId = "";

        try {
            await item.update({
                "flags.importedFrom": newFlags
            });

            console.log(`Adversary Manager | Updated flags for "${item.name}".`);
            
            // The next drop starts from the values just saved
            this.formState.tier = tier;
            this.formState.type = advType;
            this.formState.customTag = customTag;

            this.selectedItem = null;
            this.selectedItemUuid = null;
            this.render();

        } catch (err) {
            console.error(err);
            ui.notifications.error(game.i18n.localize("DH_ADVMANAGER.FEATURE_UPDATER.updateFailed"));
        }
    }
}