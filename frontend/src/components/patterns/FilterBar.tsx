import { useId, type FormEvent, type ReactNode, type Ref } from 'react';
import { Search } from 'lucide-react';
import { Icon } from '../Icon';
// r405 W1: the 44px hit floor for the filter pills this pattern hosts
// (styles/shell/system-chips.css — imported here, never from main.tsx).
import '../../styles/shell/system-chips.css';

/**
 * FilterBar — شريط التصفية (عقد Agent S — r210).
 *
 * One calm control row above a list: search (pill input, Lucide glass),
 * filter controls (consumer passes Pill/Tabs/selects), sort, trailing
 * actions. `sticky` pins it to the top of the app's scroll container
 * (.content — the ONLY scroll container in the app) with an opaque
 * background; body never scrolls so plain `position: sticky` is enough.
 */
type FilterBarSearch = {
  value: string;
  onChange(v: string): void;
  placeholder?: string;
  inputRef?: Ref<HTMLInputElement>;
  /** Move the same search instruction out of the placeholder into a visible label. */
  showInstruction?: boolean;
};

export function FilterBar({
  search,
  filters,
  sort,
  trailing,
  sticky = false,
}: {
  search?: FilterBarSearch;
  filters?: ReactNode;
  sort?: ReactNode;
  trailing?: ReactNode;
  sticky?: boolean;
}) {
  const searchId = useId();
  if (search === undefined && filters === undefined && sort === undefined && trailing === undefined) {
    return null;
  }
  const onSearchSubmit = (e: FormEvent) => e.preventDefault();
  const showInstruction = search?.showInstruction === true;
  const instruction = search?.placeholder ?? 'بحث';
  const field = search && (
    <>
      <span className="pf-filterbar-search-icon" aria-hidden="true">
        <Icon icon={Search} size={16} />
      </span>
      <input
        ref={search.inputRef}
        id={showInstruction ? searchId : undefined}
        type="search"
        value={search.value}
        onChange={(e) => search.onChange(e.target.value)}
        placeholder={showInstruction ? undefined : (search.placeholder ?? 'بحث…')}
        aria-label={showInstruction ? undefined : instruction}
        /* r438 C3 touch matrix: the search keyboard — the mobile
           keyboard shows the magnifier key and skips the password
           autofill ghost (all FilterBar surfaces share this input). */
        inputMode="search"
        enterKeyHint="search"
        autoComplete="off"
      />
    </>
  );
  return (
    <div className={`pf-filterbar${sticky ? ' sticky' : ''}`}>
      {search !== undefined && (
        <form className="pf-filterbar-search" role="search" onSubmit={onSearchSubmit}>
          {showInstruction ? (
            <div className="pf-filterbar-search-stack">
              <label className="pf-filterbar-search-label" htmlFor={searchId}>{instruction}</label>
              <div className="pf-filterbar-search-field">{field}</div>
            </div>
          ) : field}
        </form>
      )}
      {filters !== undefined && <div className="pf-filterbar-filters">{filters}</div>}
      {sort !== undefined && <div className="pf-filterbar-sort">{sort}</div>}
      {trailing !== undefined && <div className="pf-filterbar-trailing">{trailing}</div>}
    </div>
  );
}
