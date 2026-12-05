import { defineBoot } from '#q-app/wrappers';
import { shouldShowNotify } from 'src/utils/notifyFilter';

// HIDS shows no success/info toasts (deliberate design). Errors and blocking warnings
// ARE shown: with every toast muted, failed saves/deletes/approvals and "fill this first"
// validation were invisible and users believed the action had worked.
// The Notify plugin stays installed in quasar.config.ts; $q.notify is wrapped so only
// type/color 'negative' or 'warning' reach the original. Overriding Notify.create would
// NOT work: install() binds $q.notify to the original function.
export default defineBoot(({ app }) => {
  const $q = app.config.globalProperties.$q;
  const original = $q.notify.bind($q);
  const noop = () => {};
  $q.notify = (opts: Parameters<typeof original>[0]) =>
    shouldShowNotify(opts) ? original(opts) : noop;
});
