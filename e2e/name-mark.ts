// TYL-NAME-NOTRANSLATE: the mark of the name has ONE definition (R67 п.3), the one the product renders with. The specs read it from here.
import { MARK_OPEN } from '../src/app/shared/name-mark';

export { MARK_CLOSE, MARK_OPEN, MARK_RE, unmarkName } from '../src/app/shared/name-mark';

/** The value that closes an element to translation, read from the mark itself. */
export const OFF = /translate="([^"]*)"/.exec(MARK_OPEN)![1];
