import { Directive } from '@angular/core';

import { FsScrollEdgesDirective } from '@firestitch/style';


/**
 * Every dialog's content shades the edges it has more rows past (@firestitch/style's
 * FsScrollEdgesDirective), in each form Material takes it, so no dialog needs it written. A
 * box that scrolls inside the content instead, such as a result list under a search bar that
 * stays put, takes `fsScrollEdges` itself.
 */
@Directive({
  selector: 'mat-dialog-content,[mat-dialog-content],[matDialogContent]',
  standalone: true,
  hostDirectives: [FsScrollEdgesDirective],
})
export class FsDialogScrollEdgesDirective {

}
