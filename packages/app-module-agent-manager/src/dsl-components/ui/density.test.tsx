import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AUTO_L_FROM_PX,
  AUTO_ML_FROM_PX,
  DEFAULT_SETTING,
  DENSITY_STORAGE_KEY,
  readSetting,
  resetDensityCache,
  resolveAuto,
  resolveDensity,
  setDensity,
} from './density.js';
import { DEFAULT_VIEW_OPTIONS } from '../logic/viewOptions.js';
import { TrailSlot } from './TrailSlot.js';
import { DensityControl } from './DensityControl.js';
import { autoHint, densityHint } from './densityScale.js';
import { useDensityVars } from './useDensityVars.js';
import { densityVariables } from '@/commons/amVars.js';
import type { Density } from '@/commons/densityScale.js';
import type { ReactNode } from 'react';

const REAL_WIDTH = window.innerWidth;

function setWindowWidth(width: number): void {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
}

beforeEach(() => {
  window.localStorage.clear();
  resetDensityCache();
});
afterEach(() => {
  setWindowWidth(REAL_WIDTH);
  window.localStorage.clear();
  resetDensityCache();
});

/** A page of the module: it holds the density variables on the document element while it is mounted. */
function Page({ children }: { children?: ReactNode }) {
  useDensityVars();
  return <>{children}</>;
}

/** Every variable of a density is set inline on the document element (where a portal, the shell header and the page all read it), and nothing is left of another density. */
function expectDensity(density: Density): void {
  const style = document.documentElement.style;
  for (const [name, value] of Object.entries(densityVariables(density))) {
    expect(style.getPropertyValue(name), `${density} ${name}`).toBe(value);
  }
}

describe('density variables', () => {
  it('the stylesheet default is back once the last page of the module is unmounted, and two pages share the variables', () => {
    const first = render(<Page>a</Page>);
    const second = render(<Page>b</Page>);
    expectDensity('m');
    first.unmount();
    expectDensity('m');
    second.unmount();
    expect(document.documentElement.getAttribute('style') ?? '').not.toContain('--am-');
  });

  it('sets nothing but --am- custom properties on the document element, and no attribute', () => {
    render(<Page>a</Page>);
    const style = document.documentElement.style;
    expect([...Array.from({ length: style.length }, (_, i) => style.item(i))].every((name) => name.startsWith('--am-'))).toBe(true);
    expect(document.documentElement.getAttributeNames().sort()).toEqual(['style']);
  });
});

describe('density setting', () => {
  it('defaults to auto, and an invalid saved value counts as nothing saved', () => {
    expect(DEFAULT_SETTING).toBe('auto');
    expect(readSetting()).toBe('auto');
    window.localStorage.setItem(DENSITY_STORAGE_KEY, 'huge');
    expect(readSetting()).toBe('auto');
  });

  it('auto picks M below 1700 px, M plus from 1700 px, L from 2200 px; a chosen scale ignores the width', () => {
    expect(resolveAuto(AUTO_ML_FROM_PX - 1)).toBe('m');
    expect(resolveAuto(AUTO_ML_FROM_PX)).toBe('ml');
    expect(resolveAuto(AUTO_L_FROM_PX - 1)).toBe('ml');
    expect(resolveAuto(AUTO_L_FROM_PX)).toBe('l');
    expect(resolveDensity('s', 2560)).toBe('s');
    expect(resolveDensity('m', 2560)).toBe('m');
    expect(resolveDensity('auto', 2560)).toBe('l');
  });

  it('is applied as variables on the document element and saved', () => {
    render(
      <Page>
        <p>content</p>
      </Page>,
    );
    expectDensity('m');
    act(() => setDensity('l'));
    expectDensity('l');
    expect(window.localStorage.getItem(DENSITY_STORAGE_KEY)).toBe('l');
  });

  it('is computed from the window width on the very first render (no flash), and follows a resize', () => {
    setWindowWidth(2560);
    render(<Page>x</Page>);
    expectDensity('l');
    act(() => {
      setWindowWidth(1900);
      window.dispatchEvent(new Event('resize'));
    });
    expectDensity('ml');
    act(() => {
      setWindowWidth(1440);
      window.dispatchEvent(new Event('resize'));
    });
    expectDensity('m');
  });

  it('a stored S, M or L wins over the width', () => {
    setWindowWidth(2560);
    window.localStorage.setItem(DENSITY_STORAGE_KEY, 's');
    resetDensityCache();
    render(<Page>x</Page>);
    expectDensity('s');
    act(() => {
      setWindowWidth(1200);
      window.dispatchEvent(new Event('resize'));
    });
    expectDensity('s');
  });

  it('is changed from the keyboard in the popover of the toolbar button, and Escape gives the focus back', async () => {
    render(
      <Page>
        <DensityControl />
      </Page>,
    );
    const button = screen.getByRole('button', { name: 'Text size' });
    expect(button).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(button);
    const radios = screen.getAllByRole('radio');
    expect(radios.map((radio) => radio.getAttribute('aria-checked'))).toEqual(['true', 'false', 'false', 'false']);
    // The checked one (Auto, the default) holds the focus and the tab stop.
    expect(document.activeElement).toBe(radios[0]);
    fireEvent.keyDown(radios[0] as HTMLElement, { key: 'ArrowDown' });
    // RadioGroup fires onChange on arrow key; use act to wrap state update
    await waitFor(() => {
      expect(window.localStorage.getItem(DENSITY_STORAGE_KEY)).toBe('s');
    });
    expectDensity('s');
    fireEvent.keyDown(screen.getAllByRole('radio')[1] as HTMLElement, { key: 'ArrowDown' });
    fireEvent.keyDown(screen.getAllByRole('radio')[2] as HTMLElement, { key: 'ArrowDown' });
    await waitFor(() => {
      expectDensity('l');
    });
    // Around the end: back to Auto.
    fireEvent.keyDown(screen.getAllByRole('radio')[3] as HTMLElement, { key: 'ArrowDown' });
    await waitFor(() => {
      expect(window.localStorage.getItem(DENSITY_STORAGE_KEY)).toBe('auto');
    });
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('radiogroup')).toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(button));
  });

  it('the popover says what Auto currently is', async () => {
    setWindowWidth(2560);
    render(
      <Page>
        <DensityControl />
      </Page>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Text size' }));
    // Auto radio label shows current density, description is a hint about the auto behavior
    const autoRadio = screen.getByRole('radio', { name: /Auto/ });
    expect(autoRadio).toBeInTheDocument();
    expect(autoRadio).toHaveAccessibleName(/Auto.*currently.*Large/);
    expect(autoRadio).toHaveAccessibleDescription('Follows the window: Medium plus from 1700 px wide, Large from 2200 px');
    act(() => {
      setWindowWidth(1800);
      window.dispatchEvent(new Event('resize'));
    });
    await waitFor(() => {
      expect(screen.getByRole('radio', { name: /Auto.*currently.*Medium plus/ })).toBeInTheDocument();
    });
  });
});

describe('toolbar', () => {
  it('holds the text size button and the shortcut help as icon buttons, inside the workspace box', async () => {
    const { Toolbar } = await import('../workspace/Toolbar.js');
    render(
      <TrailSlot>
      <Page>
        <Toolbar
          count={3}
          hiddenDead={0}
          show="alive"
          onShow={() => undefined}
          mode="tree"
          onMode={() => undefined}
          options={DEFAULT_VIEW_OPTIONS}
          onOptions={() => undefined}
          search={{ text: '', onText: () => undefined, shown: 3, total: 3, problems: [], onMove: () => undefined, onEnter: () => undefined }}
          helpOpen={false}
          onHelpOpenChange={() => undefined}
        />
      </Page>
      </TrailSlot>,
    );
    expect(screen.getByRole('button', { name: 'Text size' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Keyboard shortcuts' })).toBeInTheDocument();
    expect(screen.getByTestId('trail-slot')).toContainElement(screen.getByRole('heading', { name: 'Agents' }));
  });
});

describe('density across tabs', () => {
  it('follows a change made in another tab (storage event), and a cleared storage', () => {
    render(<Page>x</Page>);
    expectDensity('m');
    // Another tab wrote the key: the browser fires `storage` here with the new value already in the storage.
    window.localStorage.setItem(DENSITY_STORAGE_KEY, 'l');
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: DENSITY_STORAGE_KEY, newValue: 'l' }));
    });
    expectDensity('l');
    // An unrelated key changes nothing.
    window.localStorage.setItem(DENSITY_STORAGE_KEY, 's');
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: 'something-else' }));
    });
    expectDensity('l');
    window.localStorage.clear();
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: null }));
    });
    expectDensity('m');
  });
});

describe('popover hints', () => {
  it('are written from the table of sizes, the same three facts for every scale', () => {
    expect(densityHint('s')).toBe('14 px text, 18 px icons, 32 px buttons');
    expect(densityHint('m')).toBe('15 px text, 20 px icons, 36 px buttons');
    expect(densityHint('ml')).toBe('16 px text, 22 px icons, 38 px buttons');
    expect(densityHint('l')).toBe('17 px text, 24 px icons, 40 px buttons');
    expect(autoHint()).toBe('Follows the window: Medium plus from 1700 px wide, Large from 2200 px');
    render(
      <Page>
        <DensityControl />
      </Page>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Text size' }));
    // RadioGroup renders description via aria-describedby (not visible text)
    const smallRadio = screen.getByRole('radio', { name: /^Small/ });
    const smallDescId = smallRadio.getAttribute('aria-describedby');
    expect(smallDescId).toBeTruthy();
    expect(document.getElementById(smallDescId!)).toHaveTextContent(densityHint('s'));
    const autoRadio = screen.getByRole('radio', { name: /Auto/ });
    const autoDescId = autoRadio.getAttribute('aria-describedby');
    expect(autoDescId).toBeTruthy();
    expect(document.getElementById(autoDescId!)).toHaveTextContent(autoHint());
  });
});

describe('density storage problems are said, not swallowed', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
    resetDensityCache();
  });

  it('an unknown saved value gives Auto, a console warning and a note in the popover that can be dismissed', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    window.localStorage.setItem(DENSITY_STORAGE_KEY, 'huge');
    resetDensityCache();
    render(
      <Page>
        <DensityControl />
      </Page>,
    );
    const button = screen.getByRole('button', { name: /Text size/ });
    expect(button).toHaveAccessibleName('Text size (a note about the saved setting)');
    fireEvent.click(button);
    expect(screen.getByRole('alert')).toHaveTextContent('Your text size setting could not be read: the default (Auto) is used.');
    expect(warn).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss the note about the text size' }));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('a setting that cannot be saved is said, and still applies for the session', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    render(
      <Page>
        <DensityControl />
      </Page>,
    );
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    fireEvent.click(screen.getByRole('button', { name: 'Text size' }));
    fireEvent.click(screen.getByRole('radio', { name: /^Small/ }));
    expect(screen.getByRole('alert')).toHaveTextContent('could not be saved');
    expect(screen.getByRole('radio', { name: /^Small/ })).toHaveAttribute('aria-checked', 'true');
  });
});
