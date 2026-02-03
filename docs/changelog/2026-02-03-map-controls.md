# Map Controls Restructure - 2026-02-03

## Tasks Completed
- [x] Increased map container min-height from 440px to 600px for consistent sizing across platforms
- [x] Removed collapsible filters box that was positioned at top-left of map
- [x] Created fixed horizontal control bar at top of map
- [x] Moved all controls to single bar: Filters icon, Department dropdown, Residency dropdown, Stress range dropdown, Size dropdown, Color dropdown
- [x] Enhanced MultiSelect component with `compact` mode for horizontal layouts
- [x] Adjusted legend position to account for new control bar (moved from top-3 to top-[60px])
- [x] Removed unused `filtersOpen` state
- [x] Updated CardHeader to remove Size/Color controls (now in control bar)
- [x] Added response count to CardDescription
- [x] Made stress range interactive with dropdown/slider (Popover + Slider)
- [x] Moved zoom controls from top-right to bottom-left

## To-do
- [ ] Test on multiple browsers (Safari macOS, Firefox Linux/macOS) to verify consistent sizing
- [ ] Consider responsive behavior on mobile devices

## Decisions
1. **Fixed horizontal control bar**: Replaced the collapsible floating filter box with a fixed bar spanning the full width at the top of the map. This provides better visibility and easier access to all controls.

2. **Compact MultiSelect mode**: Added a `compact` prop to MultiSelect component that renders without the label and badges, suitable for horizontal toolbars.

3. **Map height**: Increased min-height to 600px to ensure consistent sizing across Linux/macOS/Windows. The issue was likely due to viewport height calculations varying across platforms.

4. **Stress range interactive**: Changed from static display to a clickable button that opens a Popover with a Slider, allowing users to adjust the stress range filter (1-10).

5. **Control order**: Followed the reference image layout: [Filter icon] [Dept] [Residency] [Stress] [Size] [Color]

6. **Zoom position**: Moved zoom controls to bottom-left to keep the control bar focused on filters only.

## Technical Notes
- MultiSelect now accepts `compact`, `placeholder` props
- Control bar uses `absolute left-0 top-0 right-0 z-[900]` positioning
- Control bar has `bg-background/95 backdrop-blur` for semi-transparent effect
- Legend z-index is 400, control bar is 900 (control bar on top)
- Stress filter uses Popover + Slider pattern for interactive range selection
- ZoomControl position changed from "topright" to "bottomleft"
