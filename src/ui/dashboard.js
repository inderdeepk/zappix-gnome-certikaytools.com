// dashboard.js — the complete content of the dropdown.
//
// Composition, top to bottom:
//
//   [Z] ● Production      4 hosts · 2 problems      ⟳  ⚙
//   ( Prod ) ( Staging )                            ⟳      switcher only when >1
//   ● web-01  10.0.0.4:10050                               host row only when >1
//   …tiles…
//   ▲ disaster  Disk /var is 94% full   14:02
//   Updated 12s ago              Open Zabbix
//
// The header is the only place a server is named: the brand mark, status dot,
// server label and summary share one row. A server with a single host folds
// that host's name, interface and state into the subtitle, so the common
// one-server, one-host setup reads as one header instead of three stacked
// name rows.
//
// The dashboard is a plain St container added to a PopupMenu's box rather than
// a series of PopupMenuItems. That is a deliberate choice: menu items bring
// arrow-key navigation and a theme-provided hover highlight, neither of which
// suit a dense grid of tiles, and the grid is where the value is.
//
// Shell-side module (St/Clutter).

import GObject from 'gi://GObject';
import St from 'gi://St';
import Clutter from 'gi://Clutter';
import Pango from 'gi://Pango';

import { ServerCard } from './serverCard.js';
import { StatusDot } from './widgets/statusDot.js';
import { hostStatusLabel } from './hostStatus.js';
import { SEVERITY, worstSeverity } from '../model/severity.js';
import { describeServer, hostHealth, SERVER_STATUS } from '../monitor/snapshotStore.js';
import { zabbixLogoIcon } from '../shared/brand.js';
import { gettext as _, ngettext } from '../shared/i18n.js';

export const Dashboard = GObject.registerClass(
    {
        GTypeName: 'ZappixDashboard',
    },
    class Dashboard extends St.BoxLayout {
        /**
         * @param {object} params
         * @param {object} [params.callbacks] handler bag
         */
        constructor(params = {}) {
            // Split our own options out before calling super: passing an unknown
            // property to an St constructor is a hard error in GObject.
            const { callbacks, ...stParams } = params;

            super({
                style_class: 'zappix-dashboard',
                vertical: true,
                x_expand: true,
                ...stParams,
            });

            this._callbacks = callbacks ?? {};
            this._activeServerId = '';
            this._snapshots = [];

            this._buildHeader();
            this._buildSwitcher();
            this._buildCard();
            this._buildEmptyState();

            this.update({ snapshots: [] });
        }

        // ── construction ────────────────────────────────────────────────────

        _buildHeader() {
            const header = new St.BoxLayout({
                style_class: 'zappix-header',
                vertical: false,
                x_expand: true,
            });
            this.add_child(header);

            header.add_child(
                new St.Icon({
                    gicon: zabbixLogoIcon(),
                    style_class: 'zappix-brand-icon',
                    y_align: Clutter.ActorAlign.CENTER,
                    accessible_name: _('Zappix'),
                }),
            );

            this._dot = new StatusDot();
            header.add_child(this._dot);

            const titles = new St.BoxLayout({
                style_class: 'zappix-header-titles',
                vertical: true,
                x_expand: true,
                y_align: Clutter.ActorAlign.CENTER,
            });
            header.add_child(titles);

            this._title = new St.Label({
                style_class: 'zappix-header-title',
                text: '',
            });
            this._title.clutter_text.ellipsize = Pango.EllipsizeMode.END;
            titles.add_child(this._title);

            this._subtitle = new St.Label({
                style_class: 'zappix-header-subtitle',
                text: '',
                visible: false,
            });
            this._subtitle.clutter_text.ellipsize = Pango.EllipsizeMode.END;
            titles.add_child(this._subtitle);

            this._refreshButton = this._iconButton('view-refresh-symbolic', _('Refresh now'), () =>
                this._invoke('onRefresh', this._activeServerId),
            );
            header.add_child(this._refreshButton);

            this._settingsButton = this._iconButton(
                'emblem-system-symbolic',
                _('Zappix preferences'),
                () => this._invoke('onOpenPreferences'),
            );
            header.add_child(this._settingsButton);
        }

        _buildSwitcher() {
            this._switcher = new St.BoxLayout({
                style_class: 'zappix-switcher',
                vertical: false,
                x_expand: true,
                visible: false,
            });
            this.add_child(this._switcher);

            // One dot for the worst state across every server: the header dot
            // above describes only the server that is currently shown.
            this._switcherDot = new StatusDot({ style_class: 'zappix-dot zappix-dot-small' });
            this._switcher.add_child(this._switcherDot);

            this._switcherPills = new St.BoxLayout({
                style_class: 'zappix-switcher-pills',
                vertical: false,
                x_expand: true,
            });
            this._switcher.add_child(this._switcherPills);

            // Lives beside the pills, not in the header: two identical refresh
            // icons side by side would not say which one refreshes what.
            this._refreshAllButton = this._iconButton(
                'view-refresh-symbolic',
                _('Refresh all servers'),
                () => this._invoke('onRefreshAll'),
            );
            this._switcher.add_child(this._refreshAllButton);
        }

        _buildCard() {
            this._card = new ServerCard({
                onOpenFrontend: () => this._invoke('onOpenFrontend', this._activeServerId),
                visible: false,
            });
            this.add_child(this._card);
        }

        _buildEmptyState() {
            this._emptyState = new St.BoxLayout({
                style_class: 'zappix-empty',
                vertical: true,
                x_expand: true,
                visible: false,
            });
            this.add_child(this._emptyState);

            this._emptyState.add_child(
                new St.Icon({
                    gicon: zabbixLogoIcon(),
                    style_class: 'zappix-empty-icon',
                    x_align: Clutter.ActorAlign.CENTER,
                }),
            );

            this._emptyState.add_child(
                new St.Label({
                    style_class: 'zappix-empty-title',
                    text: _('No servers yet'),
                    x_align: Clutter.ActorAlign.CENTER,
                }),
            );

            this._emptyState.add_child(
                new St.Label({
                    style_class: 'zappix-empty-body',
                    text: _('Add a Zabbix server and its API token to start monitoring.'),
                    x_align: Clutter.ActorAlign.CENTER,
                }),
            );

            const addButton = new St.Button({
                style_class: 'zappix-primary-button',
                child: new St.Label({
                    style_class: 'zappix-primary-button-label',
                    text: _('Add a server'),
                }),
                x_align: Clutter.ActorAlign.CENTER,
                can_focus: true,
                reactive: true,
            });
            addButton.connect('clicked', () => this._invoke('onOpenPreferences'));
            this._emptyState.add_child(addButton);
        }

        // ── update ──────────────────────────────────────────────────────────

        /**
         * Render a full refresh.
         *
         * @param {object} options
         * @param {object[]} [options.snapshots]
         * @param {string} [options.activeServerId]
         * @param {string} [options.density]
         * @param {boolean} [options.reduceMotion]
         * @param {number} [options.nowSeconds]
         */
        update({
            snapshots = [],
            activeServerId = '',
            density = 'comfortable',
            reduceMotion = false,
            nowSeconds = Date.now() / 1000,
        } = {}) {
            this._snapshots = snapshots;
            this._activeServerId = activeServerId;
            this._density = density;
            this._reduceMotion = reduceMotion;

            const hasServers = snapshots.length > 0;
            const multiServer = snapshots.length > 1;
            this._emptyState.visible = !hasServers;
            this._card.visible = hasServers;
            this._switcher.visible = multiServer;

            if (!hasServers) {
                this._renderIdleHeader();
                return;
            }

            const active = this._resolveActive(snapshots, activeServerId);
            if (!active) {
                this._renderIdleHeader();
                return;
            }

            this._renderHeader(active);

            if (multiServer) {
                this._renderSwitcherDot();
                this._renderSwitcher(snapshots);
            }

            this._card.update(active, { density, reduceMotion, nowSeconds });
        }

        /**
         * Cheap path for the per-second relative-time tick: only the footer
         * text changes, so the card is not rebuilt.
         *
         * @param {number} nowSeconds
         */
        tickClock(nowSeconds) {
            const snapshot = this._activeSnapshot();
            if (!snapshot || !snapshot.fetchedAt) return;

            this._card.update(snapshot, {
                density: this._density,
                reduceMotion: this._reduceMotion,
                nowSeconds,
            });
        }

        // ── internals ───────────────────────────────────────────────────────

        /** @returns {object|null} */
        _activeSnapshot() {
            if (this._snapshots.length === 0) return null;
            return (
                this._snapshots.find((snapshot) => snapshot.serverId === this._activeServerId) ??
                this._snapshots[0]
            );
        }

        /**
         * Pick the snapshot to display, honouring a stale active id.
         *
         * @param {object[]} snapshots
         * @param {string} activeServerId
         * @returns {object|null}
         */
        _resolveActive(snapshots, activeServerId) {
            return (
                snapshots.find((snapshot) => snapshot.serverId === activeServerId) ?? snapshots[0]
            );
        }

        /**
         * One header row for the active server: dot, name, summary and actions.
         *
         * @param {object} snapshot
         */
        _renderHeader(snapshot) {
            this._dot.visible = true;
            this._refreshButton.visible = true;
            this._title.text = snapshot.label || _('Zabbix');

            this._applyHeaderState(snapshot);

            const subtitle = this._headerSubtitle(snapshot);
            this._subtitle.text = subtitle.text;
            this._subtitle.visible = subtitle.text !== '';
            if (subtitle.critical) this._subtitle.add_style_class_name('zappix-text-crit');
            else this._subtitle.remove_style_class_name('zappix-text-crit');
        }

        /** Header for "no servers yet": brand and settings, no server state. */
        _renderIdleHeader() {
            this._dot.visible = false;
            this._refreshButton.visible = false;
            this._title.text = _('Zappix');
            this._subtitle.text = '';
            this._subtitle.visible = false;
            this._subtitle.remove_style_class_name('zappix-text-crit');
        }

        /**
         * Header subtitle for the active server.
         *
         * A single host replaces the generic "1 host" count with its own name
         * and state (or its endpoint when the host and server names coincide).
         * That keeps one name line in the common setup and loses nothing: the
         * host row is only meaningful when there is more than one host to tell
         * apart.
         *
         * @param {object} snapshot
         * @returns {{text: string, critical: boolean}}
         */
        _headerSubtitle(snapshot) {
            const host = snapshot.hosts?.length === 1 ? snapshot.hosts[0] : null;
            const summary = describeServer(snapshot, ngettext);
            const failed = snapshot.status === SERVER_STATUS.ERROR;
            const failure = snapshot.error || _('Unreachable');

            const serverName = String(snapshot.label ?? '')
                .trim()
                .toLowerCase();
            const hostName = String(host?.name ?? '').trim();
            const name = hostName && hostName.toLowerCase() !== serverName ? hostName : '';

            if (failed) {
                // The error is the one thing a stale card must say.
                return { text: [name, failure].filter(Boolean).join(' · '), critical: true };
            }

            if (!host) return { text: summary, critical: false };

            const parts = [];
            if (name) parts.push(name);

            if (snapshot.status === SERVER_STATUS.OK) {
                // Without a distinct host name the endpoint is the identity;
                // with one it is secondary and yields to a state or problem.
                if (!name && host.endpoint) parts.push(host.endpoint);

                const status = hostStatusLabel(hostHealth(host).status);
                if (status) parts.push(status);

                const problems = snapshot.problems?.total ?? 0;
                if (problems > 0) {
                    parts.push(`${problems} ${ngettext('problem', 'problems', problems)}`);
                }

                if (name && !status && problems === 0 && host.endpoint) {
                    parts.push(host.endpoint);
                }
            } else {
                // Connecting or waiting for credentials: keep the host name
                // and add the reason instead of replacing everything with it.
                parts.push(summary);
            }

            return { text: parts.filter(Boolean).join(' · ') || summary, critical: false };
        }

        /**
         * Severity and busy state of the server currently shown.
         *
         * @param {object} snapshot
         */
        _applyHeaderState(snapshot) {
            const host = snapshot.hosts?.length === 1 ? snapshot.hosts[0] : null;
            let severity = snapshot.worstSeverity ?? SEVERITY.OK;

            if (host) {
                const health = hostHealth(host);
                // Maintenance is calm, so it must not be folded through
                // `worstSeverity` (where it ties with OK). A real alarm still
                // outranks it: maintenance suppresses the host's metrics, not
                // an open problem on the server.
                if (health.severity === SEVERITY.MAINTENANCE) {
                    if (rank(severity) === 0) severity = SEVERITY.MAINTENANCE;
                } else {
                    severity = worstSeverity([severity, health.severity]);
                }
            }

            if (snapshot.status === SERVER_STATUS.ERROR) severity = SEVERITY.CRIT;

            this._dot.setSeverity(severity);
            this._dot.setPulsing(snapshot.status === SERVER_STATUS.LOADING, this._reduceMotion);

            const busy =
                snapshot.status === SERVER_STATUS.LOADING && snapshot.errorKind !== 'credentials';
            this._refreshButton.reactive = !busy;
            this._refreshButton.opacity = busy ? 120 : 255;
        }

        /**
         * Worst state across every server, shown beside the switcher because
         * the header dot only describes the server currently on screen.
         */
        _renderSwitcherDot() {
            const worst = this._snapshots.reduce((current, snapshot) => {
                if (snapshot.status === SERVER_STATUS.ERROR) return SEVERITY.CRIT;
                return rank(snapshot.worstSeverity) > rank(current)
                    ? snapshot.worstSeverity
                    : current;
            }, SEVERITY.OK);

            this._switcherDot.setSeverity(this._snapshots.length === 0 ? SEVERITY.UNKNOWN : worst);
            this._switcherDot.setPulsing(
                this._snapshots.some((snapshot) => snapshot.status === SERVER_STATUS.LOADING),
                this._reduceMotion,
            );
        }

        /**
         * @param {object[]} snapshots
         */
        _renderSwitcher(snapshots) {
            this._switcherPills.destroy_all_children();

            for (const snapshot of snapshots) {
                const button = new St.Button({
                    style_class: 'zappix-switcher-pill',
                    can_focus: true,
                    reactive: true,
                    x_expand: false,
                    child: buildPillContent(snapshot),
                });

                if (snapshot.serverId === this._activeServerId) {
                    button.add_style_class_name('zappix-switcher-pill-active');
                }

                button.connect('clicked', () => this._invoke('onSelectServer', snapshot.serverId));
                this._switcherPills.add_child(button);
            }
        }

        /**
         * @param {string} iconName
         * @param {string} accessibleName
         * @param {() => void} handler
         * @returns {St.Button}
         */
        _iconButton(iconName, accessibleName, handler) {
            const button = new St.Button({
                style_class: 'zappix-icon-button',
                child: new St.Icon({
                    icon_name: iconName,
                    style_class: 'zappix-icon-button-icon',
                }),
                can_focus: true,
                accessible_name: accessibleName,
                reactive: true,
            });
            button.connect('clicked', handler);
            return button;
        }

        /**
         * @param {string} name
         * @param {...unknown} args
         */
        _invoke(name, ...args) {
            const handler = this._callbacks[name];
            if (typeof handler === 'function') handler(...args);
        }
    },
);

/**
 * Pill content: server colour dot + label + optional problem count.
 *
 * @param {object} snapshot
 * @returns {St.BoxLayout}
 */
function buildPillContent(snapshot) {
    const box = new St.BoxLayout({
        style_class: 'zappix-switcher-pill-content',
        vertical: false,
    });

    const dot = new St.Widget({
        style_class: 'zappix-switcher-dot',
        y_align: Clutter.ActorAlign.CENTER,
    });
    dot.set_style(`background-color: ${snapshot.colour ?? '#7aa2f7'};`);
    box.add_child(dot);

    box.add_child(
        new St.Label({
            style_class: 'zappix-switcher-label',
            text: snapshot.label,
            y_align: Clutter.ActorAlign.CENTER,
        }),
    );

    const problems = snapshot.problems?.unacknowledged ?? 0;
    if (problems > 0) {
        box.add_child(
            new St.Label({
                style_class: 'zappix-switcher-badge',
                text: String(problems),
                y_align: Clutter.ActorAlign.CENTER,
            }),
        );
    }

    return box;
}

/**
 * Sort rank for severities when folding several servers into one header dot.
 *
 * @param {string} severity
 * @returns {number}
 */
function rank(severity) {
    switch (severity) {
        case SEVERITY.CRIT:
            return 3;
        case SEVERITY.WARN:
            return 2;
        case SEVERITY.UNKNOWN:
            return 1;
        default:
            return 0;
    }
}
