/*!
 * Daggerheart: Adversary Manager
 * 2025 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;
import { MODULE_ID, MODULE_PATH, SKULL_IMAGE_PATH } from "./constants.js";

/** Display keys for rollType values: 1 advantage, 0 normal, -1 disadvantage. */
const ROLL_TYPE_LABELS = {
    "1": "DH_ADVMANAGER.DICE.rollType.advantage",
    "0": "DH_ADVMANAGER.DICE.rollType.normal",
    "-1": "DH_ADVMANAGER.DICE.rollType.disadvantage"
};

export class DiceProbability extends HandlebarsApplicationMixin(ApplicationV2) {

    constructor(options = {}) {
        super(options);

        // Mode: "duality" or "d20"
        this.mode = "duality";

        // Default Data for Duality Dice
        this.formData = {
            die1: 12,
            die2: 12,
            rollType: 0, // 0: Normal, 1: Advantage, -1: Disadvantage
            difficulty: 10,
            modifier: 0,
            advDie: 6 // Default d6
        };

        // Default Data for D20 mode
        this.d20Data = {
            rollType: 0, // 0: Normal, 1: Advantage, -1: Disadvantage
            difficulty: 10,
            modifier: 0,
            criticalThreshold: 20
        };

        // Requirement: Check for selected Adversary Token for Difficulty
        const tokens = canvas.tokens.controlled;
        if (tokens.length === 1) {
            const actor = tokens[0].actor;
            if (actor && actor.type === "adversary") {
                const diff = Number(actor.system.difficulty);
                if (!isNaN(diff)) {
                    this.formData.difficulty = diff;
                    this.d20Data.difficulty = diff;
                }
            }
        }
    }

    /**
     * Builds the human-readable dice notation string for the current mode and settings.
     * Shared between _prepareContext and _onSendToChat to avoid duplication.
     * @returns {string} Dice expression string (e.g. "1d12 + 1d12 + 3").
     */
    _buildDiceNotation() {
        if (this.mode === "duality") {
            let n = `1d${this.formData.die1} + 1d${this.formData.die2}`;
            if (this.formData.rollType === 1) n += ` + 1d${this.formData.advDie}`;
            else if (this.formData.rollType === -1) n += ` - 1d${this.formData.advDie}`;
            if (this.formData.modifier !== 0) {
                const sign = this.formData.modifier > 0 ? "+" : "-";
                n += ` ${sign} ${Math.abs(this.formData.modifier)}`;
            }
            return n;
        }
        // D20 mode
        let n = this.d20Data.rollType === 1 ? "2d20kh1" : (this.d20Data.rollType === -1 ? "2d20kl1" : "1d20");
        if (this.d20Data.modifier !== 0) {
            const sign = this.d20Data.modifier > 0 ? "+" : "-";
            n += ` ${sign} ${Math.abs(this.d20Data.modifier)}`;
        }
        return n;
    }

    static DEFAULT_OPTIONS = {
        id: "daggerheart-dice-prob",
        classes: [MODULE_ID],
        tag: "form",
        window: {
            title: "DH_ADVMANAGER.DICE.title",
            icon: "fas fa-dice-d20",
            resizable: false,
            width: 460,
            height: "auto"
        },
        position: { width: 460, height: "auto" },
        actions: {
            setMode: DiceProbability.prototype._onSetMode,
            setRollType: DiceProbability.prototype._onSetRollType,
            setDie1: DiceProbability.prototype._onSetDie1,
            setDie2: DiceProbability.prototype._onSetDie2,
            setAdvDie: DiceProbability.prototype._onSetAdvDie,
            sendToChat: DiceProbability.prototype._onSendToChat
        },
        form: {
            handler: DiceProbability.prototype._onSubmit,
            submitOnChange: false,
            closeOnSubmit: false
        }
    };

    static PARTS = {
        form: {
            template: `${MODULE_PATH}/templates/dice-probability.hbs`
        }
    };

    async _prepareContext(_options) {
        // Difficulty options 5-30
        const diffOptions = [];
        for (let i = 5; i <= 30; i++) {
            diffOptions.push({ value: i, label: String(i) });
        }
        const prepareOptions = (opts, current) => opts.map(o => ({ ...o, selected: o.value == current }));

        // Critical Threshold options 1-20 (for D20 mode)
        const critOptions = [];
        for (let i = 1; i <= 20; i++) {
            critOptions.push({ value: i, label: String(i) });
        }

        // Button Generators
        const makeDieButtons = (sizes, current) => sizes.map(s => ({
            value: s,
            label: `d${s}`,
            cssClass: s === current ? "active" : ""
        }));

        const dieSizes = [4, 6, 8, 10, 12, 20];
        const advSizes = [4, 6, 8, 10];

        // Mode flags
        const isDualityMode = this.mode === "duality";
        const isD20Mode = this.mode === "d20";

        let results;
        let diceNotation;

        if (isDualityMode) {
            // --- Duality Dice Calculation ---
            const stats = this.calculateDualityProbabilities(
                this.formData.die1,
                this.formData.die2,
                this.formData.rollType,
                this.formData.difficulty,
                this.formData.modifier,
                this.formData.advDie
            );

            diceNotation = this._buildDiceNotation();

            results = {
                ...stats,
                diceNotation,
                difficulty: this.formData.difficulty,
                rollTypeLabel: game.i18n.localize(ROLL_TYPE_LABELS[this.formData.rollType])
            };
        } else {
            // --- D20 Calculation ---
            const stats = this.calculateD20Probabilities(
                this.d20Data.rollType,
                this.d20Data.difficulty,
                this.d20Data.modifier,
                this.d20Data.criticalThreshold
            );

            diceNotation = this._buildDiceNotation();

            results = {
                ...stats,
                diceNotation,
                difficulty: this.d20Data.difficulty,
                rollTypeLabel: game.i18n.localize(ROLL_TYPE_LABELS[this.d20Data.rollType]),
                criticalThreshold: this.d20Data.criticalThreshold
            };
        }

        // Determine dynamic label for the modifier die row (Duality mode only)
        const advLabel = game.i18n.localize(this.formData.rollType === -1
            ? "DH_ADVMANAGER.DICE.disDie"
            : "DH_ADVMANAGER.DICE.advDie");

        // Current data based on mode
        const currentData = isDualityMode ? this.formData : this.d20Data;

        return {
            // Mode
            isDualityMode,
            isD20Mode,

            // Duality Dice specific
            die1Buttons: makeDieButtons(dieSizes, this.formData.die1),
            die2Buttons: makeDieButtons(dieSizes, this.formData.die2),
            advButtons: makeDieButtons(advSizes, this.formData.advDie),
            showAdvDie: this.formData.rollType !== 0,
            advLabel: advLabel,

            // D20 specific
            critOptions: prepareOptions(critOptions, this.d20Data.criticalThreshold),

            // Shared
            diffOptions: prepareOptions(diffOptions, currentData.difficulty),
            currentModifier: currentData.modifier,
            rollType: currentData.rollType,

            // Helper booleans for roll type buttons
            isAdvantage: currentData.rollType === 1,
            isNormal: currentData.rollType === 0,
            isDisadvantage: currentData.rollType === -1,

            results: results,
            hasResults: true
        };
    }

    _onRender(context, options) {
        super._onRender(context, options);

        // Bind change events to inputs (text/select)
        this.element.querySelectorAll('select, input').forEach(input => {
            input.addEventListener('change', (e) => {
                const field = e.target.name;
                const value = Number(e.target.value);

                if (!isNaN(value)) {
                    if (this.mode === "duality") {
                        this.formData[field] = value;
                    } else {
                        this.d20Data[field] = value;
                    }
                    this.render();
                }
            });
        });
    }

    _onSubmit(event, form, formData) {}

    // --- Button Actions ---

    async _onSetMode(event, target) {
        this.mode = target.dataset.value;
        this.render();
    }

    async _onSetDie1(event, target) {
        this.formData.die1 = Number(target.dataset.value);
        this.render();
    }

    async _onSetDie2(event, target) {
        this.formData.die2 = Number(target.dataset.value);
        this.render();
    }

    async _onSetAdvDie(event, target) {
        this.formData.advDie = Number(target.dataset.value);
        this.render();
    }

    async _onSetRollType(event, target) {
        const value = Number(target.dataset.value);
        if (this.mode === "duality") {
            this.formData.rollType = value;
        } else {
            this.d20Data.rollType = value;
        }
        this.render();
    }

    async _onSendToChat(event, target) {
        let stats, diceNotation, content;
        const MESSAGE_TITLE = game.i18n.localize("DH_ADVMANAGER.DICE.chat.title");
        const BACKGROUND_IMAGE = SKULL_IMAGE_PATH;
        const MIN_HEIGHT = "150px";

        if (this.mode === "duality") {
            stats = this.calculateDualityProbabilities(
                this.formData.die1,
                this.formData.die2,
                this.formData.rollType,
                this.formData.difficulty,
                this.formData.modifier,
                this.formData.advDie
            );

            diceNotation = this._buildDiceNotation();

            const { success, fail, crit } = stats;
            const commandContent = `
                <div style="text-align: left; padding: 5px;">
                    <p><strong>${game.i18n.localize("DH_ADVMANAGER.DICE.chat.dice")}</strong> ${diceNotation}</p>
                    <p><strong>${game.i18n.localize("DH_ADVMANAGER.DICE.chat.difficulty")}</strong> ${this.formData.difficulty}</p>
                    <hr style="border-color: #C9A060; opacity: 0.5;">
                    <p style="color: #98fb98;"><strong>${game.i18n.localize("DH_ADVMANAGER.DICE.chat.success")}</strong> ${success}%</p>
                    <p style="color: #ff6b6b;"><strong>${game.i18n.localize("DH_ADVMANAGER.DICE.chat.failure")}</strong> ${fail}%</p>
                    <p style="color: #ea80fc;"><strong>${game.i18n.localize("DH_ADVMANAGER.DICE.chat.critDoubles")}</strong> ${crit}%</p>
                </div>
            `;

            content = `
            <div class="chat-card" style="border: 2px solid #C9A060; border-radius: 8px; overflow: hidden;">
                <header class="card-header flexrow" style="background: #191919 !important; padding: 8px; border-bottom: 2px solid #C9A060;">
                    <h3 class="noborder" style="margin: 0; font-weight: bold; color: #C9A060 !important; font-family: 'Aleo', serif; text-align: center; text-transform: uppercase; letter-spacing: 1px; width: 100%;">
                        ${MESSAGE_TITLE}
                    </h3>
                </header>
                <div class="card-content" style="background-image: url('${BACKGROUND_IMAGE}'); background-repeat: no-repeat; background-position: center; background-size: cover; padding: 20px; min-height: ${MIN_HEIGHT}; display: flex; align-items: center; justify-content: center; text-align: center; position: relative;">
                    <div style="position: absolute; top: 0; left: 0; right: 0; bottom: 0; background: rgba(0, 0, 0, 0.75); z-index: 0;"></div>
                    <span style="color: #ffffff !important; font-size: 1.1em; font-weight: bold; text-shadow: 0px 0px 8px #000000; position: relative; z-index: 1; font-family: 'Lato', sans-serif; line-height: 1.4; width: 100%;">
                        ${commandContent}
                    </span>
                </div>
            </div>
            `;
        } else {
            // D20 Mode
            stats = this.calculateD20Probabilities(
                this.d20Data.rollType,
                this.d20Data.difficulty,
                this.d20Data.modifier,
                this.d20Data.criticalThreshold
            );

            diceNotation = this._buildDiceNotation();

            const rollTypeLabel = game.i18n.localize(ROLL_TYPE_LABELS[this.d20Data.rollType]);
            const { success, fail, crit } = stats;

            const commandContent = `
                <div style="text-align: left; padding: 5px;">
                    <p><strong>${game.i18n.localize("DH_ADVMANAGER.DICE.chat.dice")}</strong> ${diceNotation} (${rollTypeLabel})</p>
                    <p><strong>${game.i18n.localize("DH_ADVMANAGER.DICE.chat.difficulty")}</strong> ${this.d20Data.difficulty}</p>
                    <p><strong>${game.i18n.localize("DH_ADVMANAGER.DICE.chat.critThreshold")}</strong> ${this.d20Data.criticalThreshold}+</p>
                    <hr style="border-color: #C9A060; opacity: 0.5;">
                    <p style="color: #98fb98;"><strong>${game.i18n.localize("DH_ADVMANAGER.DICE.chat.success")}</strong> ${success}%</p>
                    <p style="color: #ff6b6b;"><strong>${game.i18n.localize("DH_ADVMANAGER.DICE.chat.failure")}</strong> ${fail}%</p>
                    <p style="color: #ea80fc;"><strong>${game.i18n.localize("DH_ADVMANAGER.DICE.chat.critThresholdResult", { n: this.d20Data.criticalThreshold })}</strong> ${crit}%</p>
                </div>
            `;

            content = `
            <div class="chat-card" style="border: 2px solid #C9A060; border-radius: 8px; overflow: hidden;">
                <header class="card-header flexrow" style="background: #191919 !important; padding: 8px; border-bottom: 2px solid #C9A060;">
                    <h3 class="noborder" style="margin: 0; font-weight: bold; color: #C9A060 !important; font-family: 'Aleo', serif; text-align: center; text-transform: uppercase; letter-spacing: 1px; width: 100%;">
                        ${game.i18n.localize("DH_ADVMANAGER.DICE.chat.titleD20")}
                    </h3>
                </header>
                <div class="card-content" style="background-image: url('${BACKGROUND_IMAGE}'); background-repeat: no-repeat; background-position: center; background-size: cover; padding: 20px; min-height: ${MIN_HEIGHT}; display: flex; align-items: center; justify-content: center; text-align: center; position: relative;">
                    <div style="position: absolute; top: 0; left: 0; right: 0; bottom: 0; background: rgba(0, 0, 0, 0.75); z-index: 0;"></div>
                    <span style="color: #ffffff !important; font-size: 1.1em; font-weight: bold; text-shadow: 0px 0px 8px #000000; position: relative; z-index: 1; font-family: 'Lato', sans-serif; line-height: 1.4; width: 100%;">
                        ${commandContent}
                    </span>
                </div>
            </div>
            `;
        }

        ChatMessage.create({
            user: game.user.id,
            speaker: ChatMessage.getSpeaker(),
            content: content
        });
    }

    // Renamed from calculateProbabilities to be more specific
    calculateDualityProbabilities(die1, die2, modifierType, difficulty, flatModifier, advDieSize = 6) {
        let totalOutcomes = 0;
        let successCount = 0;
        let failCount = 0;
        let critCount = 0;

        // Calculate modifier die outcomes (Adv/Dis) based on selected size
        let modOutcomes = {};
        if (modifierType === 0) {
            modOutcomes[0] = 1;
        } else if (modifierType > 0) {
            // Advantage: +1dX
            for (let m = 1; m <= advDieSize; m++) {
                modOutcomes[m] = 1;
            }
        } else {
            // Disadvantage: -1dX
            for (let m = -advDieSize; m <= -1; m++) {
                modOutcomes[m] = 1;
            }
        }

        // Iterate through all possible outcomes
        for (let d1 = 1; d1 <= die1; d1++) {
            for (let d2 = 1; d2 <= die2; d2++) {
                for (let mod in modOutcomes) {
                    totalOutcomes++;
                    // Formula: d1 + d2 + (Adv/Dis) + Flat Modifier
                    let total = d1 + d2 + parseInt(mod) + flatModifier;
                    let isCrit = (d1 === d2);

                    if (total >= difficulty || isCrit) {
                        successCount++;
                    }
                    if (total < difficulty && !isCrit) {
                        failCount++;
                    }
                    if (isCrit) {
                        critCount++;
                    }
                }
            }
        }

        return {
            success: ((successCount / totalOutcomes) * 100).toFixed(2),
            fail: ((failCount / totalOutcomes) * 100).toFixed(2),
            crit: ((critCount / totalOutcomes) * 100).toFixed(2),
            totalOutcomes: totalOutcomes
        };
    }

    calculateD20Probabilities(rollType, difficulty, modifier, criticalThreshold) {
        let totalOutcomes = 0;
        let successCount = 0;
        let failCount = 0;
        let critCount = 0;

        if (rollType === 0) {
            // Normal: 1d20
            for (let d = 1; d <= 20; d++) {
                totalOutcomes++;
                const total = d + modifier;
                const isCrit = d >= criticalThreshold;

                if (total >= difficulty) {
                    successCount++;
                } else {
                    failCount++;
                }
                if (isCrit) {
                    critCount++;
                }
            }
        } else if (rollType === 1) {
            // Advantage: 2d20, keep highest
            for (let d1 = 1; d1 <= 20; d1++) {
                for (let d2 = 1; d2 <= 20; d2++) {
                    totalOutcomes++;
                    const kept = Math.max(d1, d2);
                    const total = kept + modifier;
                    const isCrit = kept >= criticalThreshold;

                    if (total >= difficulty) {
                        successCount++;
                    } else {
                        failCount++;
                    }
                    if (isCrit) {
                        critCount++;
                    }
                }
            }
        } else {
            // Disadvantage: 2d20, keep lowest
            for (let d1 = 1; d1 <= 20; d1++) {
                for (let d2 = 1; d2 <= 20; d2++) {
                    totalOutcomes++;
                    const kept = Math.min(d1, d2);
                    const total = kept + modifier;
                    const isCrit = kept >= criticalThreshold;

                    if (total >= difficulty) {
                        successCount++;
                    } else {
                        failCount++;
                    }
                    if (isCrit) {
                        critCount++;
                    }
                }
            }
        }

        return {
            success: ((successCount / totalOutcomes) * 100).toFixed(2),
            fail: ((failCount / totalOutcomes) * 100).toFixed(2),
            crit: ((critCount / totalOutcomes) * 100).toFixed(2),
            totalOutcomes: totalOutcomes
        };
    }
}
