import { DOCUMENT } from '@angular/common';
import {
  Component,
  ComponentFactoryResolver,
  inject,
  Injector,
  OnDestroy,
  OnInit,
  ViewContainerRef,
} from '@angular/core';
import {
  ActivatedRoute, NavigationEnd, NavigationStart, Router,
} from '@angular/router';

import { Overlay, ScrollStrategy } from '@angular/cdk/overlay';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';

import { getPathToRouteParent } from '@firestitch/core';

import { merge, Subject } from 'rxjs';
import { filter, takeUntil } from 'rxjs/operators';


import { IFsDialogRouteConfig } from '../../interfaces/route-data.interface';
import { FsDialogHistory } from '../../serivces/fs-dialog-history';
import { FsDialogRouter } from '../../serivces/fs-dialog-router';


@Component({
  standalone: true,
  template: '',
})
export class FsDialogRouteComponent implements OnInit, OnDestroy {

  private _route = inject(ActivatedRoute);
  private _router = inject(Router);
  private _dialogRouter = inject(FsDialogRouter);
  private _dialogHistory = inject(FsDialogHistory);
  private _componentFactory = inject(ComponentFactoryResolver);
  private _viewContainerRef = inject(ViewContainerRef);
  private _injector = inject(Injector);
  private _dialogRef: MatDialogRef<unknown, unknown>;
  private _hasActiveNavigation = false;
  private _destroy$ = new Subject<void>();
  private _dialog = inject(MatDialog);
  private _document = inject(DOCUMENT);
  private _overlay = inject(Overlay);
  private _scrollStrategy: ScrollStrategy | undefined;

  private _resizeObserver: ResizeObserver;

  constructor() {
    // Here rather than in ngOnInit: the router outlet creates this component during the
    // navigation, and the history entry it lands on must already count as a dialog's
    this._dialogHistory.dialogOpened();
  }

  public ngOnInit(): void {
    this._listenNavigationEvents();
    this._listenBodyResize();
    this.openDialog();
  }

  public ngOnDestroy(): void {
    this._destroy$.next(null);
    this._destroy$.complete();
    this._dialogRef.close();
    this._dialogHistory.dialogClosed();

    this._resizeObserver?.disconnect();
    this._enableBodyScroll();
    this._scrollStrategy?.disable();
  }

  public async openDialog(): Promise<void> {
    const dialogConfig: IFsDialogRouteConfig = {
      ...this._route.snapshot.data?.fsDialog,
    };

    if (dialogConfig?.component) {
      this._dialogRef = dialogConfig.component instanceof Promise ?
        (await this._openLazyDialog(dialogConfig)) :
        this._openDialog(dialogConfig);

      this._listenDialogClose();
    }
  }

  private _listenNavigationEvents(): void {
    this._router.events
      .pipe(
        filter((event) => {
          return event instanceof NavigationStart;
        }),
        takeUntil(this._destroy$),
      )
      .subscribe(() => {
        this._hasActiveNavigation = true;
      });

    this._router.events
      .pipe(
        filter((event) => {
          return event instanceof NavigationEnd;
        }),
        takeUntil(this._destroy$),
      )
      .subscribe(() => {
        this._hasActiveNavigation = false;
      });
  }

  private _listenDialogClose(): void {
    merge(
      this._dialogRef.afterClosed(),
    )
      .pipe(
        filter(() => !this._hasActiveNavigation),
        takeUntil(this._destroy$),
      )
      .subscribe(() => {
        this._navigateOutFromDialog();
      });
  }

  // CC-T2746
  // we need to listen to body resize event for cases
  // when dialog opened directly by using direct link like /client/123
  // in that case dialog & overlay will be created before page content loaded
  // and body scroll won't be disabled, because it does not have content yet and does not go beyond the viewport
  // so we are listening body resize event and manually enabling blocked scroll strategy
  private _listenBodyResize(): void {
    this._initializeScrollStrategy();

    this._resizeObserver = new ResizeObserver(() => {
      this._disableBodyScroll();
    });

    this._resizeObserver.observe(this._document.body);
  }

  private _disableBodyScroll(): void {
    this._scrollStrategy?.enable();
  }

  private _enableBodyScroll(): void {
    this._scrollStrategy?.disable();
  }

  private _initializeScrollStrategy(): void {
    if (this._scrollStrategy) {
      return;
    }

    this._scrollStrategy = this._overlay.scrollStrategies.block();
  }

  private _navigateOutFromDialog(): void {
    this._dialogHistory.goBackTo(this._router.createUrlTree(
      [getPathToRouteParent(this._route)],
      { relativeTo: this._route, queryParamsHandling: 'merge' },
    ));
  }

  private async _openLazyDialog(
    dialogConfig: IFsDialogRouteConfig,
  ): Promise<MatDialogRef<unknown, unknown>> {
    const loadedComponent = await dialogConfig.component;
    const componentName = Object.keys(loadedComponent)[0];

    if (!componentName) {
      throw Error('Lazy loading dialog component error! Component not found!');
    }

    const factory = this._componentFactory.resolveComponentFactory(loadedComponent[componentName]);
    dialogConfig.component = factory.componentType;

    return this._openDialog(dialogConfig);
  }

  private _openDialog(routeDialogConfig: IFsDialogRouteConfig): MatDialogRef<unknown, unknown> {
    const dialogComponent = routeDialogConfig.component;
    const dialogConfig = routeDialogConfig.config || {};

    // We dont want to close dialog when navigation happens,
    // because we want to have full control
    dialogConfig.closeOnNavigation = false;
    dialogConfig.viewContainerRef = this._viewContainerRef;
    dialogConfig.injector = this._injector;

    const dialogRef = this._dialog.open(dialogComponent, dialogConfig);

    this._dialogRouter.registerDialog(dialogComponent, dialogRef);

    return dialogRef;
  }

}
