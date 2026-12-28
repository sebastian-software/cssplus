# Living architecture decisions

Each record explains one choice in cssplus. Start with the current decision. The change notes explain what prompted a revision and Git retains the earlier versions.

| Record | Status | Subject |
| --- | --- | --- |
| [ADR-0001](0001-package-and-cascade.md) | accepted | One low-specificity reset for design systems |
| [ADR-0002](0002-component-boundaries.md) | accepted | Native light DOM, subtree opt-outs and independent shadow roots |
| [ADR-0003](0003-boxes-and-spacing.md) | accepted | Box sizing, spacing, borders and overlay positioning |
| [ADR-0004](0004-type-and-lists.md) | accepted | Typography, decoration and list markers |
| [ADR-0005](0005-media.md) | accepted | Media sizing, embedded content and native hiding |
| [ADR-0006](0006-tables.md) | accepted | Cell spacing, rounded frames and sticky headers |
| [ADR-0007](0007-wrapping.md) | accepted | Wrapping, intrinsic sizing and hyphenation |
| [ADR-0008](0008-forms.md) | accepted | Native editors, responsive sizing, file buttons, colors and resizing |
| [ADR-0009](0009-preformatted-text.md) | accepted | Local scrolling and two-space tab stops in preformatted blocks |
| [ADR-0010](0010-hidden.md) | accepted | Hidden content, application layout rules and native reveal |
| [ADR-0011](0011-line-height.md) | accepted | Unitless line height and inheritance across shadow boundaries |
| [ADR-0012](0012-mobile-text-sizing.md) | accepted | Mobile text adjustment and user zoom |
| [ADR-0013](0013-visible-focus.md) | accepted | Visible focus geometry, system color and contrast on custom surfaces |
| [ADR-0014](0014-shared-tokens.md) | accepted | Shared `--plus-` properties and local theme overrides |
| [ADR-0015](0015-reduced-motion.md) | accepted | Local motion enhancements and live preference changes |
| [ADR-0016](0016-color-scheme.md) | accepted | Author opt-in for document and component color schemes |
| [ADR-0017](0017-forced-colors.md) | accepted | System borders for native editors in forced colors |
| [ADR-0018](0018-selector-order.md) | accepted | Selector order, native element lists and matching costs |

## Updating a decision

Follow the [html+ convention](https://github.com/sebastian-software/htmlplus/tree/db864ad366b15ce4c1cbc4feafb5bf1d92338d32/docs/adr). Keep the number and filename stable. Revise the same record as evidence changes. Give an independent decision the next free number.

1. State the problem, current behavior, alternatives and consequences. Link the smallest reproducer or relevant browser tests. Distinguish observed results from recommendations.
2. Use `proposed` for an open question, `accepted` for an agreed direction, `rejected` for a declined proposal and `deprecated` for a retired decision. Acceptance tracks the design. The code and tests show what ships.
3. Keep the creation date, update the revision date and add a dated note about what changed and why. Update the index and affected examples, tests and CSS comments together.
4. Put the reason in the record. In [reset.css](../../reset.css), leave a short comment with the ADR number where a maintainer might question a rule or omission.

The [element guide](../element-defaults.md) explains how to override the reset. [Browser coverage](../browser-tests.md) and the [form comparison](../form-controls.md) record evidence and platform gaps.
