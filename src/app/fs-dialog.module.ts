import { ENVIRONMENT_INITIALIZER, inject, ModuleWithProviders, NgModule } from '@angular/core';

import { MAT_DIALOG_DEFAULT_OPTIONS } from '@angular/material/dialog';


import { FsDialogComponent, FsDialogRouteComponent, FsDialogTitleComponent } from './components';
import {
  FsDialogSubtitleDirective, FsDialogSupertitleDirective, FsDialogTitleDirective, FsDialogScrollEdgesDirective,
} from './directives';
import { FsDialogHistory } from './serivces/fs-dialog-history';


@NgModule({
  imports: [
    FsDialogComponent,
    FsDialogRouteComponent,
    FsDialogTitleComponent,
    FsDialogSubtitleDirective,
    FsDialogSupertitleDirective,
    FsDialogTitleDirective,
    FsDialogScrollEdgesDirective,
  ],
  exports: [
    FsDialogComponent,
    FsDialogRouteComponent,
    FsDialogTitleComponent,
    FsDialogSubtitleDirective,
    FsDialogSupertitleDirective,
    FsDialogTitleDirective,
    FsDialogScrollEdgesDirective,
  ],
})
export class FsDialogModule {
  public static forRoot(): ModuleWithProviders<FsDialogModule> {
    return {
      ngModule: FsDialogModule,
      providers: [
        {
          provide: MAT_DIALOG_DEFAULT_OPTIONS,
          useValue: {
            panelClass: 'fs-dialog-overlay-pane',
            maxWidth: '95vw',
            disableClose: false,
            autoFocus: true,
            hasBackdrop: true,
          },
        },
        // From the first navigation, so a routed dialog knows the page it opened over
        {
          provide: ENVIRONMENT_INITIALIZER,
          multi: true,
          useValue: () => inject(FsDialogHistory),
        },
      ],
    };
  }
}
