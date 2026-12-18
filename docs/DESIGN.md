# Design: «Литофания» — световой стол

World (18.12, replaced the metro look the user called unprofessional, type too big): a photographer's light table. Film is dark, the table is lit, the print glows. Dense, precise tool type at 12–14 px.

## Tokens
- Table ground `--bg #eceee9`, panels `--panel #fbfbf9`, fields `#fff` with border `#cdd1ca`, rules `--rule #d5d8d1` / `--rule2 #e5e7e2`
- Ink `--ink #17191b`, secondary `--mute #5a5f65`
- Film black `--film #1b1c1e` (header band, photo strip), stage `--stage #1e2023` (three.js clear colour 0x1e2023, grid 0x4a4d52/0x2c2e32)
- Edge-print amber `--edge #f0a23a`: only on dark (step progress, frame numbers, selected frame)
- China-marker red `--mark #c63b1d`: selection marks (crop box, chosen shape icon), focus, delete
- Type: Golos Text 400–650 for UI (body 14, labels 12.5, small 12, section heads 14/600, page h2 20); PT Mono 11 px only for edge-print numbers (01–04) and the step-tablet readout; tabular figures for every number
- Radii: panels 10, tiles 8, fields/buttons 6, film frames 3

## Components
- Header: full-bleed film band; wordmark 18/650; four-segment step progress with a 2 px top rule (next grey, done amber 50 %, now amber)
- Photo strip: film-black band with sprocket rows, frames numbered 01–04 in amber mono, selected frame amber border, red × delete
- Step tablet: 6 grey steps in a 1 px ink frame, wall thickness in mono
- Shape picker: 2-column tiles, 22 px outline icon beside name + one-line use; selected = ink border (2 px) + tinted fill + red icon. No colour per shape, no line stubs
- Download: ink-black 44 px button with weight and MB, sticky at panel bottom; fixed bottom bar under 1000 px
- Print steps: 5 columns, each with a 2 px ink top rule and mono step number; settings as hairline key/value tables

## Added 2026-12-18
- Viewer column is sticky (desktop top 12px; phones: sticky band 42vh at the top), so shape/size changes are always visible.
- 100 ₸ coin (Ø 24,5 мм, nickel-silver rim, brass centre) stands to the right of the model at true scale; the scale note sits under the view switch in PT Mono 11px.
- Size = preset chips (ink fill when chosen) + range slider; numbers for walls/hole/margins live in «Тонкая настройка».
- Colour slots: 2-column cards with a swatch dot; catalogue = 10-column grid of square swatches, chosen one gets a double ring. Brush bar and tree bar are dark overlays on the stage, same style as the view switch.
- Cart rows: round photo thumb ringed with the base filament colour, qty stepper, price, remove ×. Tips = left ink rule on a pale field; warnings use the china-marker red rule.
