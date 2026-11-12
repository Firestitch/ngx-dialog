import { Location } from '@angular/common';
import { DestroyRef, inject, Injectable } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, ROUTER_CONFIGURATION, UrlTree } from '@angular/router';

import { filter, tap } from 'rxjs/operators';


interface HistoryEntry {
  /** The URL without its query string or fragment */
  path: string;
  /** A routed dialog was open on it */
  dialog: boolean;
}

/**
 * Where the app is in the browser's history, so a routed dialog can close by going back to
 * the page it opened over. Navigating to that page instead pushes it again and leaves the
 * dialog one Back press behind it, so Back reopens the dialog.
 *
 * Each entry is known by the page id the router stamps on it, which it only does when the
 * app sets `canceledNavigationResolution: 'computed'`. Without that, nothing is tracked and
 * a dialog closes by navigating to its parent route, as it always has.
 *
 * fs-list and fs-filter replace the URL's query with an empty history state, which drops
 * the stamp; the entry then has the last page id the router settled on, as the router
 * itself assumes when it numbers the next entry.
 */
@Injectable({
  providedIn: 'root',
})
export class FsDialogHistory {

  private _router = inject(Router);
  private _location = inject(Location);
  private _destroyRef = inject(DestroyRef);
  private _tracking = inject(ROUTER_CONFIGURATION, { optional: true })
    ?.canceledNavigationResolution === 'computed';

  private _entries = new Map<number, HistoryEntry>();
  private _openDialogs = 0;
  private _currentPageId = 0;

  constructor() {
    this._init();
  }

  public dialogOpened(): void {
    this._openDialogs++;
  }

  public dialogClosed(): void {
    this._openDialogs--;
  }

  /**
   * Leaves the open dialogs for the page at `url`, the one they opened over. When every
   * entry since that page is a dialog's (its tabs, or the dialog it replaced: create, then
   * the record it saved), goes back to it, so Back from there doesn't reopen them.
   * Otherwise, as when the dialog was opened from a link from outside the app, navigates
   * to it in place of the dialog's entry.
   */
  public goBackTo(url: UrlTree): void {
    const stepsBack = this._stepsBackTo(url);

    if (stepsBack) {
      this._location.historyGo(-stepsBack);

      return;
    }

    // Without page ids nothing is known, and the dialog leaves by pushing the page, as it always has
    this._router.navigateByUrl(url, { replaceUrl: this._tracking });
  }

  private _init(): void {
    if (!this._tracking) {
      return;
    }

    this._router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        tap((event: NavigationEnd) => this._record(event.urlAfterRedirects)),
        takeUntilDestroyed(this._destroyRef),
      )
      .subscribe();
  }

  /** How many entries back the page at `url` is, going back only through dialogs' entries */
  private _stepsBackTo(url: UrlTree): number | null {
    if (!this._tracking) {
      return null;
    }

    const current = this._pageId();
    const path = this._path(this._router.serializeUrl(url));

    for (let pageId = current - 1; pageId >= 0; pageId--) {
      const entry = this._entries.get(pageId);

      if (entry?.path === path) {
        return current - pageId;
      }

      if (!entry?.dialog) {
        return null;
      }
    }

    return null;
  }

  private _record(url: string): void {
    this._currentPageId = this._pageId();
    this._entries.set(this._currentPageId, {
      path: this._path(url),
      dialog: this._openDialogs > 0,
    });
  }

  private _pageId(): number {
    const state = this._location.getState() as { ɵrouterPageId?: number } | null;

    return state?.ɵrouterPageId ?? this._currentPageId;
  }

  private _path(url: string): string {
    return url.split(/[?#]/)[0];
  }

}
