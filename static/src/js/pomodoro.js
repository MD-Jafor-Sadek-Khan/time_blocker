/** @odoo-module */
import { registry } from "@web/core/registry";
import { FormController } from "@web/views/form/form_controller";
import { patch } from "@web/core/utils/patch";
import { session } from "@web/session";
import { _t } from "@web/core/l10n/translation";

class PomodoroPanel {
    constructor(parent, options) {
        this.parent = parent;
        this.context = options.context || {};
        this.timer = null;
        this.currentCycle = 0;
        this.isRunning = false;
        this.activeSessionId = null;
        this.config = {
            interval_minutes: 25,
            break_minutes: 5,
            cycles: 4
        };
        this.startBtn = null;
        this.stopBtn = null;
        this.configInputs = null;
    }

    setupUI(container) {
        this.startBtn = document.createElement('button');
        this.startBtn.className = 'btn btn-primary';
        this.startBtn.textContent = _t('Start Pomodoro');

        this.stopBtn = document.createElement('button');
        this.stopBtn.className = 'btn btn-secondary';
        this.stopBtn.textContent = _t('Stop');
        this.stopBtn.disabled = true;

        const cfgDiv = document.createElement('div');
        cfgDiv.style.cssText = 'margin-top:8px; display:flex; gap:10px; align-items:center; flex-wrap:wrap; font-size:0.9em;';
        cfgDiv.innerHTML = `
            <span>${_t("Work:")} <input class="pom-interval" type="number" value="25" min="1" max="60" style="width:50px;"/></span>
            <span>${_t("Break:")} <input class="pom-break" type="number" value="5" min="1" max="30" style="width:50px;"/></span>
            <span>${_t("Cycles:")} <input class="pom-cycles" type="number" value="4" min="1" max="10" style="width:50px;"/></span>
        `;

        this.configInputs = {
            interval: cfgDiv.querySelector('.pom-interval'),
            break: cfgDiv.querySelector('.pom-break'),
            cycles: cfgDiv.querySelector('.pom-cycles')
        };

        container.append(cfgDiv, this.startBtn, document.createTextNode(' '), this.stopBtn);

        this.startBtn.addEventListener('click', () => this.onStart());
        this.stopBtn.addEventListener('click', () => this.onStop());
    }

    onStart() {
        if (this.isRunning) return;

        const cfg = {
            interval_minutes: parseInt(this.configInputs.interval.value) || 25,
            break_minutes: parseInt(this.configInputs.break.value) || 5,
            cycles: parseInt(this.configInputs.cycles.value) || 4
        };

        if (cfg.interval_minutes <= 0 || cfg.break_minutes <= 0 || cfg.cycles <= 0) {
            this._notify(_t("Please enter valid positive numbers."));
            return;
        }

        this.config = cfg;
        this.isRunning = true;
        this.currentCycle = 0;
        this._updateButtons();
        this._runNext();
    }

    onStop() {
        this.isRunning = false;
        if (this.timer) {
            clearTimeout(this.timer);
            this.timer = null;
        }
        if (this.activeSessionId) {
            this._finalizeSession(this.activeSessionId, null, 'cancelled');
            this.activeSessionId = null;
        }
        this._updateButtons();
        this._notify(_t("Pomodoro stopped."));
    }

    _updateButtons() {
        this.startBtn.disabled = this.isRunning;
        this.stopBtn.disabled = !this.isRunning;
        if (this.configInputs) {
            this.configInputs.interval.disabled = this.isRunning;
            this.configInputs.break.disabled = this.isRunning;
            this.configInputs.cycles.disabled = this.isRunning;
        }
    }

    _runNext() {
        if (!this.isRunning) return;

        const isBreak = (this.currentCycle % 2) === 1;
        const mins = isBreak ? this.config.break_minutes : this.config.interval_minutes;
        const ms = mins * 60 * 1000;
        const label = isBreak ? _t('Break') : _t('Focus');

        this._notify(_t("Pomodoro: %s for %s minutes", label, mins));

        // Create session with state='running'
        this._rpc({
            model: 'pomodoro.session',
            method: 'create',
            args: [{
                name: label,
                start_time: new Date().toISOString(),
                time_block_id: this.context.active_id || false,
                is_break: isBreak,
                state: 'running'
            }]
        }).then(session_id => {
            this.activeSessionId = session_id;

            this.timer = setTimeout(() => {
                this._finalizeSession(session_id, ms / 60000.0, 'done').then(() => {
                    this._notify(_t("Pomodoro: %s finished", label));
                    this.currentCycle += 1;

                    if (this.currentCycle < this.config.cycles * 2) {
                        this._runNext();
                    } else {
                        this.isRunning = false;
                        this.activeSessionId = null;
                        this._updateButtons();
                        this._notify(_t("Pomodoro sequence complete!"));
                    }
                });
            }, ms);
        }).catch(error => {
            console.error("Failed to start Pomodoro session:", error);
            this._notify(_t("Error: Could not start Pomodoro session."));
            this.isRunning = false;
            this._updateButtons();
        });
    }

    _finalizeSession(session_id, duration, state) {
        const data = {
            end_time: new Date().toISOString(),
            state: state
        };
        if (duration !== null) {
            data.duration = duration;
        }
        return this._rpc({
            model: 'pomodoro.session',
            method: 'write',
            args: [[session_id], data]
        }).catch(error => {
            console.error("Failed to finalize Pomodoro session:", error);
        });
    }

    _notify(message) {
        registry.category("notification").add(message, {
            title: _t("Pomodoro"),
            type: "info",
            sticky: false,
        });
    }

    _rpc(params) {
        return session.rpc('/web/dataset/call_kw', {
            model: params.model,
            method: params.method,
            args: params.args,
            kwargs: params.kwargs || {},
        });
    }
}

patch(FormController.prototype, {
    async _renderView() {
        const result = await this._super(...arguments);
        try {
            const recordId = this.model.root.resId;
            if (!recordId) return result;

            this.el.querySelectorAll('.o_pomodoro_panel').forEach(cont => {
                if (cont.dataset.bound) return;
                cont.dataset.bound = 'true';

                const panel = new PomodoroPanel(this, { context: { active_id: recordId } });
                panel.setupUI(cont);
            });
        } catch (e) {
            console.error("Pomodoro panel injection failed:", e);
        }
        return result;
    }
});