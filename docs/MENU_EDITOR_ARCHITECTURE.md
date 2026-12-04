# Menu Studio architecture

Menu Studio is a first-class part of the product, not a separate mockup tool. The application and editor must render the same layout definitions so a design that looks correct in the editor is the design users see in the app.

## Three separate layers

1. **Domain data** — games, teams, scores, schedules, favorite state, and navigation actions. This layer knows nothing about visual positioning.
2. **Layout documents** — portable JSON describing component hierarchy, layout properties, theme tokens, and data bindings.
3. **Renderer/editor** — the app renderer displays a layout; Menu Studio edits the same document and previews it with sample or live data.

## Non-negotiable rules

- A visual component never fetches scores or owns game state.
- Components receive values and actions through explicit bindings.
- Layout files contain no executable JavaScript.
- Stable component IDs are required so layers, selection, and undo/redo can target the same object.
- Layouts define semantic constraints and responsive behavior; they should not be fixed-position screenshots.
- Theme values use tokens so light/dark themes and user-created palettes can be switched independently of structure.
- Unknown component types should fail gracefully in preview rather than breaking the whole app.

## Planned Menu Studio workspace

- Center: responsive canvas with phone, tablet, and desktop presets.
- Left: component library and hierarchical layer tree; reorder, hide, lock, duplicate, group.
- Right: inspector for layout, typography, color, borders, spacing, and component-specific properties.
- Top: screen selector, undo/redo, preview data selector, theme switch, import/export.
- Binding editor: available fields from a typed preview context.

## Initial component vocabulary

screen, container, stack, grid, text, image, button, navigation, tabs, scoreboard-list, game-card, and team-score.

The first implementation should support only a small reliable subset. Add components when the renderer and editor can both understand them.

## Milestones

1. Typed layout document and token schema.
2. Runtime renderer for the supported component set.
3. Replace the hard-coded scoreboard menu with renderer-driven layout.
4. Visual editor with selection, layers, inspector, and responsive preview.
5. Data binding editor, undo/redo, import/export, and saved design presets.
