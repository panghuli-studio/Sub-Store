# Production UI components

The approved prototype and review are pinned in `approved-baseline.json`. Do not change the approved files while implementing the application.

| Prototype | Production component | Base |
|---|---|---|
| IconButton | UiIconButton | Reka UI Primitive + Floating Vue tooltip |
| Sidebar/mobile navigation | StudioNavigation | Vue Router links |
| Search/management toolbar | StudioToolbar | Reka UI Input/Button + NutUI Popup |
| Subscription/file cards | ListCard + shared card actions | Reka UI buttons, dropdown menus and checkbox; existing API/store actions |
| Card "more" menu on phone widths (CardMenu) | card action menu | Reka UI DropdownMenu |
| Node list, persistent header batch speed test, and the card arrow | components/studio/NodePanel and the card toggle in CardActions | UiIconButton (Reka UI Primitive + Floating Vue tooltip); backend `/api/speed` |
| Subscription quota disclosure (subscription-dialog/ and QuotaFields) | components/studio/QuotaFields | Reka UI Collapsible + Label + existing UiInput/UiSelect |
| Subscription QR import (QrImport) | components/studio/QrImport | Reka UI Dialog/Button/Input, Floating Vue, ZXing browser scanner |
| Subscription QR (SubQrPanel) | components/studio/SubQrDialog | NutUI Popup + UiSelect/UiIconButton/UiInput, `qrcode` |
| Settings groups/details | shared group definitions, StudioNavigation, My.vue and existing forms | Vue Router, Reka UI buttons and existing NutUI forms |
| Editors | original Sub/File/Sync/Share editors | existing NutUI and CodeMirror |
| Previews | CompareTable/FilePreview | retained preview API and refresh/copy actions |

New native button/input/select/table/label/svg elements are rejected. The upstream counts are frozen in `web/eslint.design-baseline.json`; changes may reduce them, never increase them. New controls use NutUI or Reka UI, as listed above. Existing API clients, store mutations, editor processing and validators remain the functional implementation.

New buttons use the Vue primitive from Reka UI. The pinned NutUI 3.3.8 Button renders a nonsemantic `view` and does not provide native keyboard-button semantics. Existing NutUI forms and controls stay in place; Reka's primitive supplies the native button element for new icon buttons, card titles and settings cards, with approved styling and Floating Vue tooltips.

Active source/tag filters appear inside the existing search field as a conditional clear button, using UiButton (Reka UI Primitive) and the existing tooltip directive. No badge is rendered for the unfiltered state. The existing filter setter resets both reactive state and the saved preference; filtering capabilities remain available. File categories share one sortable list, distinguished by type icons; category filtering is inside management.

Default cards show one row with icon, name and actions. Type, remark and status description rows are omitted as approved; detailed resource information remains in editors, preview and management. Resource tags appear in management without changing the default card action layout. There is no settings page or theme/language switch. The application uses the approved dark design and Simplified Chinese. Resource editors omit the display-information tab while preserving existing metadata. About describes the retained subscription/file features and links this fork and upstream. Collapsed sections register restore actions with the shared toolbar; no status is rendered when all sections are expanded.

Tooltips mount outside card and draggable-list clipping containers using Floating Vue. Production mounts to `body`; the prototype mounts to the nearest native `dialog` when inside its top layer, otherwise `body`. Hover and keyboard focus retain the same labels and positioning.

The batch speed action stays visible in card headers on desktop and mobile, between QR/preview and delete. NodePanel loads lazily on expand or the first batch test; a collapsed card stays collapsed during testing. NodePanel exposes its existing batch operation and reports disabled state to the header action. Sortable excludes all controls, card actions and node panels while allowing noninteractive card space to initiate sorting.

Subscription QR import lives beside the remote subscription URL label. Actual camera capability determines whether it opens the scan dialog or the native image picker. The mobile dialog fills the viewport and includes an album action. The decoder loads on demand and processes images locally; imports update only the draft URL. Saving continues through the existing editor/API. Closing, successful decoding and unmount release all camera tracks.

The single-subscription editor follows `mockups/subscription-dialog/`: Reka RadioGroup selects the source; Collapsible retains quota controls while folded; Cancel/Save use UiButton. URL actions share the label row. Quota fields preserve the existing API values and validation while pairing reset and expiry controls.
