// hostStatus.js — localised wording for host-level health.
//
// The state itself comes from `hostHealth()` in the pure snapshot layer; this
// module keeps the translations in the UI layer, where i18n is initialised.

import { HOST_STATUS } from '../monitor/snapshotStore.js';
import { gettext as _ } from '../shared/i18n.js';

/**
 * @param {string} status one of HOST_STATUS, or ''
 * @returns {string} translated label, or '' for a host with no special state
 */
export function hostStatusLabel(status) {
    switch (status) {
        case HOST_STATUS.MAINTENANCE:
            return _('In maintenance');
        case HOST_STATUS.UNREACHABLE:
            return _('Agent unreachable');
        case HOST_STATUS.STALE:
            return _('No new data');
        default:
            return '';
    }
}
